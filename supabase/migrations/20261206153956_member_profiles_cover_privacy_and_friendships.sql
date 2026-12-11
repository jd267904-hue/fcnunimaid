alter table public.profiles
  add column if not exists cover_url text,
  add column if not exists profile_visibility text not null default 'public'
    check (profile_visibility in ('public','friends','private')),
  add column if not exists show_bio boolean not null default true,
  add column if not exists show_current_level boolean not null default true,
  add column if not exists show_avatar boolean not null default true,
  add column if not exists allow_friend_requests boolean not null default true;

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friendships_not_self check (requester_id <> addressee_id),
  constraint friendships_unique_pair unique (requester_id, addressee_id)
);
create index if not exists friendships_requester_idx on public.friendships(requester_id,status);
create index if not exists friendships_addressee_idx on public.friendships(addressee_id,status);
alter table public.friendships enable row level security;

drop policy if exists "Members can view their friendship edges" on public.friendships;
create policy "Members can view their friendship edges" on public.friendships
for select to authenticated
using ((select auth.uid()) = requester_id or (select auth.uid()) = addressee_id);

drop policy if exists "Members can send friend requests" on public.friendships;
create policy "Members can send friend requests" on public.friendships
for insert to authenticated
with check (
  (select auth.uid()) = requester_id
  and exists (
    select 1 from public.profiles p
    where p.id = addressee_id
      and p.account_status = 'active'
      and p.allow_friend_requests = true
      and p.id <> (select auth.uid())
  )
);

drop policy if exists "Recipients can accept friend requests" on public.friendships;
create policy "Recipients can accept friend requests" on public.friendships
for update to authenticated
using ((select auth.uid()) = addressee_id and status = 'pending')
with check ((select auth.uid()) = addressee_id and status = 'accepted');

drop policy if exists "Either member can remove friendship" on public.friendships;
create policy "Either member can remove friendship" on public.friendships
for delete to authenticated
using ((select auth.uid()) = requester_id or (select auth.uid()) = addressee_id);

grant select, insert, update, delete on public.friendships to authenticated;

create or replace function public.search_member_directory(p_query text default null, p_level text default null)
returns table(id uuid, display_name text, current_level text, bio text, avatar_url text, phone text, allow_whatsapp_contact boolean)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select p.id, p.display_name,
    case when p.show_current_level then p.current_level::text else null end,
    case when p.show_bio then p.bio else null end,
    case when p.show_avatar then p.avatar_url else null end,
    case when p.show_phone_in_directory then p.phone else null end,
    (p.show_phone_in_directory and p.allow_whatsapp_contact)
  from public.profiles p
  where auth.uid() is not null
    and p.account_status = 'active'
    and p.directory_visible = true
    and p.profile_visibility <> 'private'
    and (p_level is null or (p.show_current_level and p.current_level::text = p_level))
    and (nullif(trim(p_query), '') is null
      or p.display_name ilike '%' || trim(p_query) || '%'
      or (p.show_bio and p.bio ilike '%' || trim(p_query) || '%'))
  order by p.display_name
  limit 100;
$$;
revoke all on function public.search_member_directory(text,text) from public, anon;
grant execute on function public.search_member_directory(text,text) to authenticated;
