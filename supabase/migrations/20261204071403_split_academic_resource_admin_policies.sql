drop policy if exists "admin material management" on public.study_materials;
create policy "admin material insert" on public.study_materials
  for insert to authenticated with check ((select private.is_admin()));
create policy "admin material update" on public.study_materials
  for update to authenticated using ((select private.is_admin()))
  with check ((select private.is_admin()));
create policy "admin material delete" on public.study_materials
  for delete to authenticated using ((select private.is_admin()));

drop policy if exists "admin file management" on public.file_records;
create policy "admin file insert" on public.file_records
  for insert to authenticated with check ((select private.is_admin()));
create policy "admin file update" on public.file_records
  for update to authenticated using ((select private.is_admin()))
  with check ((select private.is_admin()));
create policy "admin file delete" on public.file_records
  for delete to authenticated using ((select private.is_admin()));

drop policy if exists "admin course management" on public.courses;
create policy "admin course insert" on public.courses
  for insert to authenticated with check ((select private.is_admin()));
create policy "admin course update" on public.courses
  for update to authenticated using ((select private.is_admin()))
  with check ((select private.is_admin()));
create policy "admin course delete" on public.courses
  for delete to authenticated using ((select private.is_admin()));
