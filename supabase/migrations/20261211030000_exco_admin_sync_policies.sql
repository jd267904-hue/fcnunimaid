-- FCN Unimaid: Admin EXCO Assignment Policies & Report Delete Permissions
-- Safe, idempotent migration ensuring online admin/EXCO operations work seamlessly.

-- 1. Allow Central Admins (admin / super_admin) to update member profiles (levels, status, EXCO assignment)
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

-- 2. Allow Central Admins and authorized EXCO editors/submitters to delete draft or editable EXCO reports
drop policy if exists "authorized exco delete reports" on public.exco_reports;
create policy "authorized exco delete reports" on public.exco_reports
  for delete to authenticated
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
              'edit_reports' = any(p.exco_permissions)
              or (submitted_by = (select auth.uid()) and approval_status in ('draft', 'submitted'))
            )
          )
        )
    )
  );
