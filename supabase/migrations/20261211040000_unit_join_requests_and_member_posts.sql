-- FCN Unimaid: Unit Join Request Approvals & Approved Member Unit Posting (Text, Image, Video)
-- Safe, idempotent migration extending unit_members and unit_updates.

-- 1. Extend unit_members for request -> admin approval workflow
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

-- New join requests always default to 'pending'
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
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'super_admin', 'executive')
    )
  );

create policy "unit members insert request or admin" on public.unit_members
  for insert to authenticated
  with check (
    (
      member_id = (select auth.uid())
      and membership_status = 'pending'
      and unit_role = 'member'
    )
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true))
    )
  );

create policy "unit members admin update" on public.unit_members
  for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true))
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true))
    )
  );

create policy "unit members delete own or admin" on public.unit_members
  for delete to authenticated
  using (
    member_id = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true))
    )
  );

-- 2. Extend unit_updates for approved unit member posts (written, image, video)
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
      exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid())
          and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true))
      )
      or exists (
        select 1 from public.unit_members um
        where um.unit_id = unit_updates.unit_id
          and um.member_id = (select auth.uid())
          and um.membership_status = 'approved'
      )
    )
  );

create policy "author or exco update unit updates" on public.unit_updates
  for update to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true))
    )
  )
  with check (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true))
    )
  );

create policy "author or exco delete unit updates" on public.unit_updates
  for delete to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and (p.role in ('admin', 'super_admin') or (p.role = 'executive' and p.exco_approved = true))
    )
  );
