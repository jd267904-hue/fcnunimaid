-- FCN Unimaid: Institutional Home, Units, Alumni, EXCO Portal, Permissions & Digital Archives
-- Safe, idempotent migration extending the baseline foundation.

-- 1. Extend member profiles for department, optional email, membership status, alumni, and EXCO office/permissions
alter table public.profiles
  add column if not exists department text not null default 'Nursing Science',
  add column if not exists email text,
  add column if not exists membership_status text not null default 'active_member',
  add column if not exists graduation_session text,
  add column if not exists workplace_or_specialty text,
  add column if not exists exco_office text,
  add column if not exists exco_username text,
  add column if not exists exco_approved boolean not null default false,
  add column if not exists exco_permissions text[] not null default '{}';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_membership_status_check'
  ) then
    alter table public.profiles
      add constraint profiles_membership_status_check
      check (membership_status in ('active_member', 'alumni', 'visitor', 'suspended'));
  end if;
end $$;

create unique index if not exists profiles_exco_username_unique_idx
  on public.profiles (lower(exco_username))
  where exco_username is not null and exco_username <> '';

-- Protect privileged EXCO columns from self-escalation
create or replace function private.protect_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if (select auth.uid()) = old.id and (
    new.role is distinct from old.role
    or new.current_level is distinct from old.current_level
    or new.registration_number is distinct from old.registration_number
    or new.account_status is distinct from old.account_status
    or new.exco_approved is distinct from old.exco_approved
    or new.exco_permissions is distinct from old.exco_permissions
    or new.exco_office is distinct from old.exco_office
    or new.exco_username is distinct from old.exco_username
    or new.membership_status is distinct from old.membership_status
  ) then
    raise exception 'Only authorized administrators may change role, official level, registration number, membership status, or EXCO privileges';
  end if;
  new.updated_at = now();
  return new;
end;
$function$;

-- 2. Academic sessions for permanent digital archiving
create table if not exists public.academic_sessions (
  id uuid primary key default gen_random_uuid(),
  session_label text unique not null,
  theme text,
  president_name text,
  is_current boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.academic_sessions enable row level security;
drop policy if exists "public read academic sessions" on public.academic_sessions;
create policy "public read academic sessions" on public.academic_sessions
  for select to anon, authenticated using (true);
drop policy if exists "admins manage academic sessions" on public.academic_sessions;
create policy "admins manage academic sessions" on public.academic_sessions
  for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')));

insert into public.academic_sessions (session_label, theme, is_current)
values
  ('2024/2025', 'Rooted in Christ, Serving Humanity', false),
  ('2025/2026', 'Stewards of Compassion & Excellence', false),
  ('2026/2027', 'Faith, Knowledge & Service Across Generations', true)
on conflict (session_label) do nothing;

-- 3. Institutional FCN info & Constitution library
create table if not exists public.fcn_institutional_info (
  slug text primary key,
  title text not null,
  section_type text not null default 'identity',
  content jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.fcn_institutional_info enable row level security;
drop policy if exists "public read institutional info" on public.fcn_institutional_info;
create policy "public read institutional info" on public.fcn_institutional_info
  for select to anon, authenticated using (true);
drop policy if exists "admins manage institutional info" on public.fcn_institutional_info;
create policy "admins manage institutional info" on public.fcn_institutional_info
  for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')));

-- 4. Leadership history (present and past administrations)
create table if not exists public.leadership_history (
  id uuid primary key default gen_random_uuid(),
  academic_session text not null,
  office_title text not null,
  full_name text not null,
  level_or_status text,
  bio text,
  is_current boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.leadership_history enable row level security;
drop policy if exists "public read leadership history" on public.leadership_history;
create policy "public read leadership history" on public.leadership_history
  for select to anon, authenticated using (true);
drop policy if exists "admins manage leadership history" on public.leadership_history;
create policy "admins manage leadership history" on public.leadership_history
  for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')));

-- 5. Units & Departments (Evangelism, Prayer, Holistic Voices, Academics, and admin-created units)
create table if not exists public.fcn_units (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  tagline text,
  description text not null,
  objectives jsonb not null default '[]'::jsonb,
  coordinator_name text,
  coordinator_id uuid references public.profiles(id) on delete set null,
  meeting_schedule text,
  status text not null default 'active' check (status in ('active', 'archived')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.fcn_units enable row level security;
drop policy if exists "public read active units" on public.fcn_units;
create policy "public read active units" on public.fcn_units
  for select to anon, authenticated using (status = 'active' or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')));
drop policy if exists "admins manage units" on public.fcn_units;
create policy "admins manage units" on public.fcn_units
  for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and 'manage_units' = any(p.exco_permissions)))))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and 'manage_units' = any(p.exco_permissions)))));

insert into public.fcn_units (slug, name, tagline, description, objectives, meeting_schedule, sort_order)
values
  ('evangelism', 'Evangelism Unit', 'Reaching campuses, wards, and communities with the Gospel', 'Coordinates hospital outreaches, campus evangelism, medical-spiritual missions, and follow-up discipleship.', '["Organize hospital and campus evangelism outreaches","Follow up and disciple new believers","Coordinate mission and rural health outreach trips"]'::jsonb, 'Wednesdays · 4:00 PM', 1),
  ('prayer', 'Prayer Unit', 'Standing in the gap for nursing students, patients, and the nation', 'Leads fellowship intercession, weekly prayer meetings, fasting chains, and prayer support for students and clinical postings.', '["Coordinate weekly fellowship prayer meetings","Maintain intercessory chains during exams and clinicals","Support members through spiritual counsel and prayer"]'::jsonb, 'Fridays · 5:00 PM', 2),
  ('holistic-voices', 'Holistic Voices Unit', 'Worship, choral ministry, and creative spiritual expression', 'Ministers through praise, worship, hymns, and special ministrations during fellowship services, conferences, and sendforths.', '["Lead spirit-filled worship at fellowship gatherings","Train members in choral harmony and ministry","Coordinate special ministrations for retreats and sendforths"]'::jsonb, 'Saturdays · 4:00 PM', 3),
  ('academics', 'Academics Unit', 'Excellence in nursing scholarship, tutorials, and CBT preparation', 'Supports nursing students from 100 to 500 Level with tutorials, study materials, mentorship, and CBT revision.', '["Organize level-based tutorials and clinical prep","Curate lecture notes, past questions, and study guides","Mentor junior nursing students toward academic excellence"]'::jsonb, 'Tuesdays · 4:30 PM', 4)
on conflict (slug) do nothing;

create table if not exists public.unit_members (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.fcn_units(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  member_name text not null,
  unit_role text not null default 'member',
  joined_at timestamptz not null default now(),
  unique(unit_id, member_id)
);
alter table public.unit_members enable row level security;
drop policy if exists "authenticated read unit members" on public.unit_members;
create policy "authenticated read unit members" on public.unit_members
  for select to authenticated using (true);
drop policy if exists "members join units or admins manage" on public.unit_members;
create policy "members join units or admins manage" on public.unit_members
  for all to authenticated
  using (member_id = (select auth.uid()) or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')))
  with check (member_id = (select auth.uid()) or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')));

create table if not exists public.unit_updates (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.fcn_units(id) on delete cascade,
  kind text not null default 'announcement' check (kind in ('announcement', 'activity', 'resource', 'media')),
  title text not null,
  body text,
  media_url text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.unit_updates enable row level security;
drop policy if exists "public read unit updates" on public.unit_updates;
create policy "public read unit updates" on public.unit_updates
  for select to anon, authenticated using (true);
drop policy if exists "exco manage unit updates" on public.unit_updates;
create policy "exco manage unit updates" on public.unit_updates
  for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')));

-- 6. EXCO Reports & Permanent Session/Semester Digital Archives
create table if not exists public.exco_reports (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  academic_session text not null,
  semester text not null check (semester in ('First Semester', 'Second Semester', 'Full Session')),
  office_or_unit text not null,
  report_type text not null check (report_type in ('executive_report', 'unit_report', 'financial_report', 'meeting_minutes', 'official_document', 'handover_record')),
  summary text,
  file_url text,
  file_name text,
  mime_type text,
  file_size_bytes bigint,
  cloudinary_asset_id text,
  cloudinary_public_id text,
  cloudinary_resource_type text,
  cloudinary_delivery_type text,
  approval_status text not null default 'submitted' check (approval_status in ('draft', 'submitted', 'approved', 'archived')),
  submitted_by uuid references public.profiles(id) on delete set null,
  submitted_by_name text not null,
  approved_by uuid references public.profiles(id) on delete set null,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists exco_reports_session_semester_idx on public.exco_reports (academic_session, semester, report_type);
alter table public.exco_reports enable row level security;

drop policy if exists "authorized exco read reports" on public.exco_reports;
create policy "authorized exco read reports" on public.exco_reports
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.account_status = 'active'
        and (
          p.role in ('admin', 'super_admin')
          or (
            p.role = 'executive'
            and p.exco_approved = true
            and (
              report_type <> 'financial_report'
              or 'manage_financial_documents' = any(p.exco_permissions)
              or 'view_reports' = any(p.exco_permissions)
            )
          )
        )
    )
  );

drop policy if exists "authorized exco insert reports" on public.exco_reports;
create policy "authorized exco insert reports" on public.exco_reports
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.account_status = 'active'
        and (
          p.role in ('admin', 'super_admin')
          or (
            p.role = 'executive'
            and p.exco_approved = true
            and (
              'upload_reports' = any(p.exco_permissions)
              or 'manage_financial_documents' = any(p.exco_permissions)
            )
          )
        )
    )
  );

drop policy if exists "authorized exco update reports" on public.exco_reports;
create policy "authorized exco update reports" on public.exco_reports
  for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.account_status = 'active'
        and (
          p.role in ('admin', 'super_admin')
          or (
            p.role = 'executive'
            and p.exco_approved = true
            and (
              'approve_submissions' = any(p.exco_permissions)
              or 'edit_reports' = any(p.exco_permissions)
              or submitted_by = (select auth.uid())
            )
          )
        )
    )
  );

-- 7. Activity Audit Log
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text not null,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);
alter table public.audit_logs enable row level security;

drop policy if exists "admins read audit logs" on public.audit_logs;
create policy "admins read audit logs" on public.audit_logs
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true))
    )
  );

drop policy if exists "exco insert own audit logs" on public.audit_logs;
create policy "exco insert own audit logs" on public.audit_logs
  for insert to authenticated
  with check (
    actor_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'super_admin', 'executive')
    )
  );

-- 8. Gallery academic session & category support
alter table public.gallery_albums
  add column if not exists academic_session text default '2025/2026',
  add column if not exists category text default 'event';

-- 9. Open Public Access (Access Level A) for published announcements, events, and gallery
drop policy if exists "public read published announcements" on public.announcements;
create policy "public read published announcements" on public.announcements
  for select to anon using (status = 'published');

drop policy if exists "public read published events" on public.fellowship_events;
create policy "public read published events" on public.fellowship_events
  for select to anon using (status = 'published');

drop policy if exists "public read published gallery albums" on public.gallery_albums;
create policy "public read published gallery albums" on public.gallery_albums
  for select to anon using (status = 'published');

drop policy if exists "public read published gallery items" on public.gallery_items;
create policy "public read published gallery items" on public.gallery_items
  for select to anon using (
    exists (select 1 from public.gallery_albums a where a.id = album_id and a.status = 'published')
  );

-- 10. Alumni Directory RPC (safe public/member view of alumni who opted in)
create or replace function public.get_alumni_directory(p_query text default null)
returns table(
  id uuid,
  display_name text,
  graduation_session text,
  workplace_or_specialty text,
  bio text,
  avatar_url text,
  phone text,
  allow_whatsapp_contact boolean
)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select
    p.id,
    p.display_name,
    p.graduation_session,
    p.workplace_or_specialty,
    case when p.show_bio then p.bio else null end,
    case when p.show_avatar then p.avatar_url else null end,
    case when p.show_phone_in_directory and p.allow_whatsapp_contact then p.phone else null end,
    (p.show_phone_in_directory and p.allow_whatsapp_contact)
  from public.profiles p
  where p.membership_status = 'alumni'
    and p.account_status = 'active'
    and p.directory_visible = true
    and (
      nullif(trim(p_query), '') is null
      or p.display_name ilike '%' || trim(p_query) || '%'
      or coalesce(p.workplace_or_specialty, '') ilike '%' || trim(p_query) || '%'
      or coalesce(p.graduation_session, '') ilike '%' || trim(p_query) || '%'
    )
  order by p.graduation_session desc nulls last, p.display_name
  limit 100;
$$;
revoke all on function public.get_alumni_directory(text) from public;
grant execute on function public.get_alumni_directory(text) to anon, authenticated;
