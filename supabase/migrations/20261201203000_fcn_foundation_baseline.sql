-- FCN Unimaid foundation baseline verification.
-- The foundational schema was bootstrapped and verified on 2026-12-01.
-- Full schema design is documented in docs/DATABASE_FOUNDATION.md.
-- This migration makes the baseline visible in Supabase migration history.
do $$
begin
  if to_regclass('public.profiles') is null
     or to_regclass('public.courses') is null
     or to_regclass('public.study_materials') is null
     or to_regclass('public.practice_quizzes') is null
     or to_regclass('public.quiz_attempts') is null
     or to_regclass('public.posts') is null
     or to_regclass('public.file_records') is null then
    raise exception 'FCN foundation schema is incomplete; baseline cannot be recorded';
  end if;
end $$;
