-- مواعيد تقويم السوق التي تضيفها المدربة وتعدّلها من أيقونة التقويم: نتائج الشركات والأخبار والمواعيد الأخرى.
create table if not exists public.market_calendar_events (
  id uuid primary key default gen_random_uuid(),
  event_date date not null,
  kind text not null default 'earnings' check (kind in ('earnings', 'news', 'fed', 'other')),
  title text not null,
  detail text,
  time_note text,
  expected boolean not null default false,
  stars smallint check (stars between 1 and 3),
  created_at timestamptz not null default now()
);

alter table public.market_calendar_events enable row level security;

drop policy if exists "market calendar read" on public.market_calendar_events;
create policy "market calendar read" on public.market_calendar_events
  for select to authenticated using (true);

drop policy if exists "market calendar admin write" on public.market_calendar_events;
create policy "market calendar admin write" on public.market_calendar_events
  for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

grant select, insert, update, delete on public.market_calendar_events to authenticated;
