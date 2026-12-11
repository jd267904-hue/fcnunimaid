alter table public.profiles
  add column if not exists account_status text not null default 'active';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_account_status_check'
  ) then
    alter table public.profiles
      add constraint profiles_account_status_check
      check (account_status in ('active','suspended'));
  end if;
end $$;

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
  ) then
    raise exception 'Only authorized administrators may change role, official level, registration number, or account status';
  end if;
  new.updated_at = now();
  return new;
end;
$function$;
