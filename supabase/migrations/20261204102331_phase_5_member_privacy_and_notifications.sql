alter table public.profiles
  add column if not exists directory_visible boolean not null default true,
  add column if not exists show_phone_in_directory boolean not null default false,
  add column if not exists allow_whatsapp_contact boolean not null default false;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null check (event_type in ('post_comment','post_like','announcement','event')),
  title text not null,
  body text not null default '',
  href text not null default '/notifications',
  entity_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_recipient_created_idx on public.notifications(recipient_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications(recipient_id, created_at desc) where read_at is null;
alter table public.notifications enable row level security;
revoke all on table public.notifications from anon, authenticated;
grant select on table public.notifications to authenticated;
grant update(read_at) on table public.notifications to authenticated;
drop policy if exists "members read their notifications" on public.notifications;
create policy "members read their notifications" on public.notifications for select to authenticated using (recipient_id = (select auth.uid()));
drop policy if exists "members mark their notifications read" on public.notifications;
create policy "members mark their notifications read" on public.notifications for update to authenticated using (recipient_id = (select auth.uid())) with check (recipient_id = (select auth.uid()));

create or replace function public.search_member_directory(p_query text default null, p_level text default null)
returns table (id uuid, display_name text, current_level text, bio text, avatar_url text, phone text, allow_whatsapp_contact boolean)
language sql stable security definer set search_path = public, pg_temp
as $$
  select p.id, p.display_name, p.current_level::text, p.bio, p.avatar_url,
    case when p.show_phone_in_directory and p.allow_whatsapp_contact then p.phone else null end,
    (p.show_phone_in_directory and p.allow_whatsapp_contact)
  from public.profiles p
  where auth.uid() is not null and p.account_status = 'active' and p.directory_visible = true
    and (p_level is null or p.current_level::text = p_level)
    and (nullif(trim(p_query), '') is null or p.display_name ilike '%' || trim(p_query) || '%' or p.bio ilike '%' || trim(p_query) || '%')
  order by p.display_name limit 100;
$$;
revoke all on function public.search_member_directory(text, text) from public, anon;
grant execute on function public.search_member_directory(text, text) to authenticated;

create or replace function private.notify_member(p_recipient uuid,p_actor uuid,p_type text,p_title text,p_body text,p_href text,p_entity uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_recipient is null or p_recipient = p_actor then return; end if;
  insert into public.notifications(recipient_id,actor_id,event_type,title,body,href,entity_id)
  values(p_recipient,p_actor,p_type,left(p_title,140),left(coalesce(p_body,''),400),p_href,p_entity);
end; $$;
revoke all on function private.notify_member(uuid,uuid,text,text,text,text,uuid) from public,anon,authenticated;

create or replace function private.notify_post_comment() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare post_author uuid;
begin
  select author_id into post_author from public.posts where id = new.post_id;
  perform private.notify_member(post_author,new.author_id,'post_comment','New comment on your post',left(new.body,180),'/community#' || new.post_id::text,new.id);
  return new;
end; $$;
revoke all on function private.notify_post_comment() from public,anon,authenticated;
drop trigger if exists fcn_notify_post_comment on public.post_comments;
create trigger fcn_notify_post_comment after insert on public.post_comments for each row execute function private.notify_post_comment();

create or replace function private.notify_post_like() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare post_author uuid;
begin
  select author_id into post_author from public.posts where id = new.post_id;
  perform private.notify_member(post_author,new.user_id,'post_like','Someone liked your post','Your fellowship post received a new like.','/community#' || new.post_id::text,new.post_id);
  return new;
end; $$;
revoke all on function private.notify_post_like() from public,anon,authenticated;
drop trigger if exists fcn_notify_post_like on public.post_likes;
create trigger fcn_notify_post_like after insert on public.post_likes for each row execute function private.notify_post_like();

create or replace function private.notify_published_announcement() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    insert into public.notifications(recipient_id,actor_id,event_type,title,body,href,entity_id)
    select p.id,new.created_by,'announcement','New fellowship announcement',new.title,'/announcements',new.id
    from public.profiles p where p.account_status='active' and p.id is distinct from new.created_by;
  end if;
  return new;
end; $$;
revoke all on function private.notify_published_announcement() from public,anon,authenticated;
drop trigger if exists fcn_notify_published_announcement on public.announcements;
create trigger fcn_notify_published_announcement after insert or update of status on public.announcements for each row execute function private.notify_published_announcement();

create or replace function private.notify_published_event() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    insert into public.notifications(recipient_id,actor_id,event_type,title,body,href,entity_id)
    select p.id,new.created_by,'event','New fellowship event',new.title || ' · ' || to_char(new.starts_at at time zone 'Africa/Lagos','DD Mon YYYY, HH12:MI AM'),'/events',new.id
    from public.profiles p where p.account_status='active' and p.id is distinct from new.created_by;
  end if;
  return new;
end; $$;
revoke all on function private.notify_published_event() from public,anon,authenticated;
drop trigger if exists fcn_notify_published_event on public.fellowship_events;
create trigger fcn_notify_published_event after insert or update of status on public.fellowship_events for each row execute function private.notify_published_event();

comment on table public.notifications is 'Private in-app notifications for FCN Unimaid members.';
comment on column public.profiles.directory_visible is 'Whether this member appears in the member directory.';
comment on column public.profiles.show_phone_in_directory is 'Whether this member permits phone display in the member directory.';
comment on column public.profiles.allow_whatsapp_contact is 'Whether other members may start a WhatsApp conversation using the listed phone number.';