alter table public.study_materials
  add column if not exists category text not null default 'lecture-notes';

alter table public.study_materials
  drop constraint if exists study_materials_category_check;

alter table public.study_materials
  add constraint study_materials_category_check
  check (category in (
    'lecture-notes','textbooks','past-questions','presentations',
    'videos','audio','practical-guides','other'
  ));

create index if not exists study_materials_category_status_idx
  on public.study_materials (category, status);

comment on column public.study_materials.category is
  'Controlled academic resource category used by the student resource browser and admin manager.';
