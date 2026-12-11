create or replace function public.get_member_profile(p_member_id uuid)
returns table(id uuid, display_name text, bio text, avatar_url text, cover_url text, current_level text, phone text, allow_whatsapp_contact boolean, allow_friend_requests boolean, created_at timestamptz, connection_status text, outgoing_request_id uuid, incoming_request_id uuid)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select p.id, p.display_name,
    case when p.show_bio or p.id = (select auth.uid()) then p.bio else null end,
    case when p.show_avatar or p.id = (select auth.uid()) then p.avatar_url else null end,
    p.cover_url,
    case when p.show_current_level or p.id = (select auth.uid()) then p.current_level::text else null end,
    case when p.show_phone_in_directory or p.id = (select auth.uid()) then p.phone else null end,
    (p.show_phone_in_directory and p.allow_whatsapp_contact),
    p.allow_friend_requests,
    p.created_at,
    coalesce((
      select case
        when f.status = 'accepted' then 'friends'
        when f.status = 'pending' and f.requester_id = (select auth.uid()) then 'pending_sent'
        when f.status = 'pending' and f.addressee_id = (select auth.uid()) then 'pending_received'
      end
      from public.friendships f
      where (f.requester_id = (select auth.uid()) and f.addressee_id = p.id)
         or (f.addressee_id = (select auth.uid()) and f.requester_id = p.id)
      limit 1
    ), 'none'),
    (select f.id from public.friendships f where f.requester_id = (select auth.uid()) and f.addressee_id = p.id and f.status = 'pending' limit 1),
    (select f.id from public.friendships f where f.addressee_id = (select auth.uid()) and f.requester_id = p.id and f.status = 'pending' limit 1)
  from public.profiles p
  where p.id = p_member_id and p.account_status = 'active' and auth.uid() is not null
    and (p.id = (select auth.uid()) or p.profile_visibility = 'public'
      or (p.profile_visibility = 'friends' and exists (
        select 1 from public.friendships f where f.status = 'accepted'
          and ((f.requester_id = (select auth.uid()) and f.addressee_id = p.id)
            or (f.addressee_id = (select auth.uid()) and f.requester_id = p.id))
      )))
  limit 1;
$$;
revoke all on function public.get_member_profile(uuid) from public, anon;
grant execute on function public.get_member_profile(uuid) to authenticated;
