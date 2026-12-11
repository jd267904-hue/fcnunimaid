create unique index if not exists friendships_unique_undirected_idx
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

create or replace function private.protect_friendship_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.requester_id is distinct from old.requester_id
    or new.addressee_id is distinct from old.addressee_id
    or old.status <> 'pending'
    or new.status <> 'accepted'
    or (select auth.uid()) is distinct from old.addressee_id then
    raise exception 'Only the request recipient may accept a pending friend request';
  end if;
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function private.protect_friendship_update() from public, anon, authenticated;
drop trigger if exists friendships_protect_updates on public.friendships;
create trigger friendships_protect_updates
before update on public.friendships
for each row execute function private.protect_friendship_update();
