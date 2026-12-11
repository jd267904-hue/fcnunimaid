export const FCN_SUPABASE_SYNC_SQL = `-- FCN Unimaid Complete Institutional, Privacy & EXCO Sync Script (Safe & Idempotent)
-- Paste and run once in Supabase Dashboard -> SQL Editor if tables or columns are missing.

alter table public.profiles
  add column if not exists department text not null default 'Nursing Science',
  add column if not exists email text,
  add column if not exists membership_status text not null default 'active_member',
  add column if not exists graduation_session text,
  add column if not exists workplace_or_specialty text,
  add column if not exists exco_office text,
  add column if not exists exco_username text,
  add column if not exists exco_approved boolean not null default false,
  add column if not exists exco_permissions text[] not null default '{}',
  add column if not exists show_registration_number boolean not null default false;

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

drop policy if exists "admins update member profiles" on public.profiles;
create policy "admins update member profiles" on public.profiles
  for update to authenticated
  using (
    exists (
      select 1 from public.profiles actor
      where actor.id = (select auth.uid())
        and actor.role in ('admin', 'super_admin')
        and actor.account_status = 'active'
    )
  )
  with check (
    exists (
      select 1 from public.profiles actor
      where actor.id = (select auth.uid())
        and actor.role in ('admin', 'super_admin')
        and actor.account_status = 'active'
    )
  );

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
create policy "public read academic sessions" on public.academic_sessions for select to anon, authenticated using (true);
drop policy if exists "admins manage academic sessions" on public.academic_sessions;
create policy "admins manage academic sessions" on public.academic_sessions for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')));

insert into public.academic_sessions (session_label, theme, is_current)
values
  ('2024/2025', 'Rooted in Christ, Serving Humanity', false),
  ('2025/2026', 'Stewards of Compassion & Excellence', false),
  ('2026/2027', 'Faith, Knowledge & Service Across Generations', true)
on conflict (session_label) do nothing;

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
create policy "public read leadership history" on public.leadership_history for select to anon, authenticated using (true);
drop policy if exists "admins manage leadership history" on public.leadership_history;
create policy "admins manage leadership history" on public.leadership_history for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')));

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
create policy "public read active units" on public.fcn_units for select to anon, authenticated using (status = 'active' or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')));
drop policy if exists "admins manage units" on public.fcn_units;
create policy "admins manage units" on public.fcn_units for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and 'manage_units' = any(p.exco_permissions)))))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and 'manage_units' = any(p.exco_permissions)))));

insert into public.fcn_units (slug, name, tagline, description, objectives, meeting_schedule, sort_order)
values
  ('evangelism', 'Evangelism Unit', 'Reaching campuses, wards, and communities with the Gospel', 'Coordinates hospital outreaches, campus evangelism, medical-spiritual missions, and follow-up discipleship.', '["Organize hospital and campus evangelism outreaches","Follow up and disciple new believers","Coordinate mission and rural health outreach trips"]'::jsonb, 'Wednesdays · 4:00 PM', 1),
  ('prayer', 'Prayer Unit', 'Standing in the gap for nursing students, patients, and the nation', 'Leads fellowship intercession, weekly prayer meetings, fasting chains, and prayer support for students and clinical postings.', '["Coordinate weekly fellowship prayer meetings","Maintain intercessory chains during exams and clinicals","Support members through spiritual counsel and prayer"]'::jsonb, 'Fridays · 5:00 PM', 2),
  ('holistic-voices', 'Holistic Voices Unit', 'Worship, choral ministry, and creative spiritual expression', 'Ministers through praise, worship, hymns, and special ministrations during fellowship services, conferences, and sendforths.', '["Lead spirit-filled worship at fellowship gatherings","Train members in choral harmony and ministry","Coordinate special ministrations for retreats and sendforths"]'::jsonb, 'Saturdays · 4:00 PM', 3),
  ('academics', 'Academics Unit', 'Excellence in nursing scholarship, tutorials, and CBT preparation', 'Supports nursing students from 100 to 500 Level with tutorials, study materials, mentorship, and CBT revision.', '["Organize level-based tutorials and clinical prep","Curate lecture notes, past questions, and study guides","Mentor junior nursing students toward academic excellence"]'::jsonb, 'Tuesdays · 4:30 PM', 4)
on conflict (slug) do nothing;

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
alter table public.exco_reports enable row level security;
drop policy if exists "authorized exco read reports" on public.exco_reports;
create policy "authorized exco read reports" on public.exco_reports for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_status = 'active' and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true and (report_type <> 'financial_report' or 'manage_financial_documents' = any(p.exco_permissions) or 'view_reports' = any(p.exco_permissions))))));
drop policy if exists "authorized exco insert reports" on public.exco_reports;
create policy "authorized exco insert reports" on public.exco_reports for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_status = 'active' and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true and ('upload_reports' = any(p.exco_permissions) or 'manage_financial_documents' = any(p.exco_permissions))))));
drop policy if exists "authorized exco update reports" on public.exco_reports;
create policy "authorized exco update reports" on public.exco_reports for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_status = 'active' and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true and ('approve_submissions' = any(p.exco_permissions) or 'edit_reports' = any(p.exco_permissions) or submitted_by = (select auth.uid()))))));
drop policy if exists "authorized exco delete reports" on public.exco_reports;
create policy "authorized exco delete reports" on public.exco_reports for delete to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_status = 'active' and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true and ('edit_reports' = any(p.exco_permissions) or (submitted_by = (select auth.uid()) and approval_status in ('draft', 'submitted')))))));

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
alter table public.audit_logs enable row level security;
drop policy if exists "admins read audit logs" on public.audit_logs;
create policy "admins read audit logs" on public.audit_logs for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true))));
drop policy if exists "exco insert own audit logs" on public.audit_logs;
create policy "exco insert own audit logs" on public.audit_logs for insert to authenticated
  with check (actor_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive')));

create table if not exists public.unit_members (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.fcn_units(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  member_name text not null,
  unit_role text not null default 'member',
  joined_at timestamptz not null default now(),
  unique(unit_id, member_id)
);

alter table public.unit_members
  add column if not exists membership_status text not null default 'approved',
  add column if not exists request_note text,
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

alter table public.unit_members
  alter column membership_status set default 'pending';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.unit_members'::regclass
      and conname = 'unit_members_membership_status_check'
  ) then
    alter table public.unit_members
      add constraint unit_members_membership_status_check
      check (membership_status in ('pending', 'approved', 'rejected'));
  end if;
end $$;

create index if not exists unit_members_status_idx
  on public.unit_members (unit_id, membership_status, joined_at desc);

alter table public.unit_members enable row level security;
drop policy if exists "authenticated read unit members" on public.unit_members;
drop policy if exists "members join units or admins manage" on public.unit_members;
drop policy if exists "unit members read approved or own or admin" on public.unit_members;
drop policy if exists "unit members insert request or admin" on public.unit_members;
drop policy if exists "unit members admin update" on public.unit_members;
drop policy if exists "unit members delete own or admin" on public.unit_members;

create policy "unit members read approved or own or admin" on public.unit_members
  for select to authenticated
  using (
    membership_status = 'approved'
    or member_id = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'super_admin', 'executive'))
  );

create policy "unit members insert request or admin" on public.unit_members
  for insert to authenticated
  with check (
    (member_id = (select auth.uid()) and membership_status = 'pending' and unit_role = 'member')
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true)))
  );

create policy "unit members admin update" on public.unit_members
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true))))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true))));

create policy "unit members delete own or admin" on public.unit_members
  for delete to authenticated
  using (
    member_id = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true)))
  );

create table if not exists public.unit_updates (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.fcn_units(id) on delete cascade,
  kind text not null default 'announcement',
  title text not null,
  body text,
  media_url text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.unit_updates
  add column if not exists created_by_name text,
  add column if not exists media_type text;

do $$
declare
  c_name text;
begin
  select conname into c_name
  from pg_constraint
  where conrelid = 'public.unit_updates'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) ilike '%kind%';
  if c_name is not null then
    execute format('alter table public.unit_updates drop constraint %I', c_name);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.unit_updates'::regclass
      and conname = 'unit_updates_kind_check'
  ) then
    alter table public.unit_updates
      add constraint unit_updates_kind_check
      check (kind in ('announcement', 'activity', 'resource', 'media', 'post'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.unit_updates'::regclass
      and conname = 'unit_updates_media_type_check'
  ) then
    alter table public.unit_updates
      add constraint unit_updates_media_type_check
      check (media_type is null or media_type in ('image', 'video', 'link'));
  end if;
end $$;

create index if not exists unit_updates_unit_created_idx
  on public.unit_updates (unit_id, created_at desc);

alter table public.unit_updates enable row level security;
drop policy if exists "public read unit updates" on public.unit_updates;
drop policy if exists "exco manage unit updates" on public.unit_updates;
drop policy if exists "approved unit members and exco insert unit updates" on public.unit_updates;
drop policy if exists "author or exco update unit updates" on public.unit_updates;
drop policy if exists "author or exco delete unit updates" on public.unit_updates;

create policy "public read unit updates" on public.unit_updates
  for select to anon, authenticated using (true);

create policy "approved unit members and exco insert unit updates" on public.unit_updates
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (
      exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true)))
      or exists (select 1 from public.unit_members um where um.unit_id = unit_updates.unit_id and um.member_id = (select auth.uid()) and um.membership_status = 'approved')
    )
  );

create policy "author or exco update unit updates" on public.unit_updates
  for update to authenticated
  using (
    created_by = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true)))
  )
  with check (
    created_by = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true)))
  );

create policy "author or exco delete unit updates" on public.unit_updates
  for delete to authenticated
  using (
    created_by = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true)))
  );
`;
