create or replace function public.get_post_author_profiles(p_author_ids uuid[])
returns table(id uuid, display_name text, avatar_url text)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select p.id, p.display_name,
    case when p.show_avatar then p.avatar_url else null end
  from public.profiles p
  where auth.uid() is not null
    and p.id = any(coalesce(p_author_ids, array[]::uuid[]))
    and (
      exists (select 1 from public.posts post where post.author_id = p.id)
      or exists (
        select 1 from public.post_comments comment
        join public.posts post on post.id = comment.post_id
        where comment.author_id = p.id
      )
    );
$$;
revoke all on function public.get_post_author_profiles(uuid[]) from public, anon;
grant execute on function public.get_post_author_profiles(uuid[]) to authenticated;
