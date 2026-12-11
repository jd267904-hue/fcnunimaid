-- FCN Unimaid: Profile Registration/ID Number Privacy & Rich Social Profile RPCs
-- Safe, idempotent migration.

-- 1. Add personal privacy setting to hide or show registration/ID number publicly (hidden by default)
alter table public.profiles
  add column if not exists show_registration_number boolean not null default false;

-- 2. Update get_member_profile to expose social profile details while strictly respecting privacy settings
drop function if exists public.get_member_profile(uuid);

create or replace function public.get_member_profile(p_member_id uuid)
returns table(
  id uuid,
  display_name text,
  bio text,
  avatar_url text,
  cover_url text,
  current_level text,
  department text,
  membership_status text,
  graduation_session text,
  workplace_or_specialty text,
  exco_office text,
  registration_number text,
  show_registration_number boolean,
  phone text,
  allow_whatsapp_contact boolean,
  allow_friend_requests boolean,
  created_at timestamptz,
  connection_status text,
  outgoing_request_id uuid,
  incoming_request_id uuid
)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select
    p.id,
    p.display_name,
    case when p.show_bio or p.id = (select auth.uid()) then p.bio else null end,
    case when p.show_avatar or p.id = (select auth.uid()) then p.avatar_url else null end,
    p.cover_url,
    case when p.show_current_level or p.id = (select auth.uid()) then p.current_level::text else null end,
    p.department,
    p.membership_status,
    p.graduation_session,
    p.workplace_or_specialty,
    case when p.exco_approved = true then p.exco_office else null end,
    case
      when p.id = (select auth.uid()) or p.show_registration_number = true then p.registration_number
      else null
    end,
    p.show_registration_number,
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
  where p.id = p_member_id
    and p.account_status = 'active'
    and auth.uid() is not null
    and (
      p.id = (select auth.uid())
      or p.profile_visibility = 'public'
      or (
        p.profile_visibility = 'friends'
        and exists (
          select 1 from public.friendships f
          where f.status = 'accepted'
            and ((f.requester_id = (select auth.uid()) and f.addressee_id = p.id)
              or (f.addressee_id = (select auth.uid()) and f.requester_id = p.id))
        )
      )
    )
  limit 1;
$$;

revoke all on function public.get_member_profile(uuid) from public, anon;
grant execute on function public.get_member_profile(uuid) to authenticated;

-- 3. Keep search_member_directory returning safe fields + department/alumni/exco_office without leaking hidden ID numbers
drop function if exists public.search_member_directory(text, text);

create or replace function public.search_member_directory(p_query text default null, p_level text default null)
returns table(
  id uuid,
  display_name text,
  current_level text,
  bio text,
  avatar_url text,
  phone text,
  allow_whatsapp_contact boolean,
  department text,
  membership_status text,
  exco_office text
)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select
    p.id,
    p.display_name,
    case when p.show_current_level and (p.profile_visibility = 'public' or exists (
      select 1 from public.friendships f where f.status = 'accepted'
        and ((f.requester_id = (select auth.uid()) and f.addressee_id = p.id)
          or (f.addressee_id = (select auth.uid()) and f.requester_id = p.id))
    )) then p.current_level::text else null end,
    case when p.show_bio and (p.profile_visibility = 'public' or exists (
      select 1 from public.friendships f where f.status = 'accepted'
        and ((f.requester_id = (select auth.uid()) and f.addressee_id = p.id)
          or (f.addressee_id = (select auth.uid()) and f.requester_id = p.id))
    )) then p.bio else null end,
    case when p.show_avatar and (p.profile_visibility = 'public' or exists (
      select 1 from public.friendships f where f.status = 'accepted'
        and ((f.requester_id = (select auth.uid()) and f.addressee_id = p.id)
          or (f.addressee_id = (select auth.uid()) and f.requester_id = p.id))
    )) then p.avatar_url else null end,
    case when p.show_phone_in_directory and (p.profile_visibility = 'public' or exists (
      select 1 from public.friendships f where f.status = 'accepted'
        and ((f.requester_id = (select auth.uid()) and f.addressee_id = p.id)
          or (f.addressee_id = (select auth.uid()) and f.requester_id = p.id))
    )) then p.phone else null end,
    (p.show_phone_in_directory and p.allow_whatsapp_contact and (p.profile_visibility = 'public' or exists (
      select 1 from public.friendships f where f.status = 'accepted'
        and ((f.requester_id = (select auth.uid()) and f.addressee_id = p.id)
          or (f.addressee_id = (select auth.uid()) and f.requester_id = p.id))
    ))),
    p.department,
    p.membership_status,
    case when p.exco_approved = true then p.exco_office else null end
  from public.profiles p
  where auth.uid() is not null
    and p.account_status = 'active'
    and p.directory_visible = true
    and p.profile_visibility <> 'private'
    and (p_level is null or (p.show_current_level and p.current_level::text = p_level))
    and (
      nullif(trim(p_query), '') is null
      or p.display_name ilike '%' || trim(p_query) || '%'
      or (p.show_bio and p.profile_visibility = 'public' and p.bio ilike '%' || trim(p_query) || '%')
    )
  order by p.display_name
  limit 100;
$$;

revoke all on function public.search_member_directory(text, text) from public, anon;
grant execute on function public.search_member_directory(text, text) to authenticated;
