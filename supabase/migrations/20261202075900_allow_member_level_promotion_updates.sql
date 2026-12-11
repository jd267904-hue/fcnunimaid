create or replace function private.protect_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  -- Members may update their own current_level after promotion. Sensitive
  -- identity, role and account controls remain administrator-only.
  if (select auth.uid()) = old.id and (
    new.role is distinct from old.role
    or new.registration_number is distinct from old.registration_number
    or new.account_status is distinct from old.account_status
  ) then
    raise exception 'Only authorized administrators may change role, registration number, or account status';
  end if;
  new.updated_at = now();
  return new;
end;
$function$;

comment on function private.protect_profile_privileges() is
'Allows members to update their own academic current_level while protecting role, registration number, and account status from self-editing.';
