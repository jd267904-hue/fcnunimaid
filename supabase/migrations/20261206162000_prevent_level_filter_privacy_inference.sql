create or replace function public.search_member_directory(p_query text default null, p_level text default null)
returns table(id uuid, display_name text, current_level text, bio text, avatar_url text, phone text, allow_whatsapp_contact boolean)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select p.id, p.display_name,
    case when p.show_current_level and (p.profile_visibility='public' or exists (
      select 1 from public.friendships f where f.status='accepted'
        and ((f.requester_id=(select auth.uid()) and f.addressee_id=p.id)
          or (f.addressee_id=(select auth.uid()) and f.requester_id=p.id))
    )) then p.current_level::text else null end,
    case when p.show_bio and (p.profile_visibility='public' or exists (
      select 1 from public.friendships f where f.status='accepted'
        and ((f.requester_id=(select auth.uid()) and f.addressee_id=p.id)
          or (f.addressee_id=(select auth.uid()) and f.requester_id=p.id))
    )) then p.bio else null end,
    case when p.show_avatar and (p.profile_visibility='public' or exists (
      select 1 from public.friendships f where f.status='accepted'
        and ((f.requester_id=(select auth.uid()) and f.addressee_id=p.id)
          or (f.addressee_id=(select auth.uid()) and f.requester_id=p.id))
    )) then p.avatar_url else null end,
    case when p.show_phone_in_directory and (p.profile_visibility='public' or exists (
      select 1 from public.friendships f where f.status='accepted'
        and ((f.requester_id=(select auth.uid()) and f.addressee_id=p.id)
          or (f.addressee_id=(select auth.uid()) and f.requester_id=p.id))
    )) then p.phone else null end,
    (p.show_phone_in_directory and p.allow_whatsapp_contact and (p.profile_visibility='public' or exists (
      select 1 from public.friendships f where f.status='accepted'
        and ((f.requester_id=(select auth.uid()) and f.addressee_id=p.id)
          or (f.addressee_id=(select auth.uid()) and f.requester_id=p.id))
    )))
  from public.profiles p
  where auth.uid() is not null and p.account_status='active'
    and p.directory_visible=true and p.profile_visibility<>'private'
    and (
      p_level is null
      or (p.show_current_level and p.current_level::text=p_level and
        (p.profile_visibility='public' or exists (
          select 1 from public.friendships f where f.status='accepted'
            and ((f.requester_id=(select auth.uid()) and f.addressee_id=p.id)
              or (f.addressee_id=(select auth.uid()) and f.requester_id=p.id))
        )))
    )
    and (nullif(trim(p_query),'') is null or p.display_name ilike '%'||trim(p_query)||'%'
      or (p.show_bio and p.profile_visibility='public' and p.bio ilike '%'||trim(p_query)||'%'))
  order by p.display_name limit 100;
$$;
revoke all on function public.search_member_directory(text,text) from public, anon;
grant execute on function public.search_member_directory(text,text) to authenticated;
