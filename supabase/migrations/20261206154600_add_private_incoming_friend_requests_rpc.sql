create or replace function public.get_incoming_friend_requests()
returns table(request_id uuid, member_id uuid, display_name text, avatar_url text, current_level text, created_at timestamptz)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select f.id, p.id, p.display_name,
    case when p.show_avatar then p.avatar_url else null end,
    case when p.show_current_level then p.current_level::text else null end,
    f.created_at
  from public.friendships f
  join public.profiles p on p.id = f.requester_id
  where f.addressee_id = (select auth.uid())
    and f.status = 'pending'
    and p.account_status = 'active'
  order by f.created_at desc
  limit 50;
$$;
revoke all on function public.get_incoming_friend_requests() from public, anon;
grant execute on function public.get_incoming_friend_requests() to authenticated;
