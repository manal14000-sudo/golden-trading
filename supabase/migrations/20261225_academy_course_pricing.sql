-- أسعار الدورات وتفاصيلها في أكاديمية التدريب
alter table public.academy_courses
  add column if not exists price_basic integer,
  add column if not exists price_basic_before integer,
  add column if not exists price_gold integer,
  add column if not exists price_gold_before integer,
  add column if not exists is_free boolean not null default false,
  add column if not exists course_details jsonb not null default '{}'::jsonb;
