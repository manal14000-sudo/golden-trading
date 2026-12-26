-- تنبيهات المدربة: طلبات التسجيل في الدورات، وطلبات العضوية، والحسابات الجديدة.

-- طلبات التسجيل في دورات الأكاديمية (من بطاقة الدورة المقفلة)
create table if not exists public.academy_course_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  package text check (package in ('basic', 'gold', 'free')),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  decided_at timestamptz
);

-- طلب واحد قيد المراجعة لكل عضو في كل دورة
create unique index if not exists academy_course_requests_one_pending
  on public.academy_course_requests (user_id, course_id)
  where status = 'pending';

create index if not exists academy_course_requests_status_idx
  on public.academy_course_requests (status, created_at desc);

alter table public.academy_course_requests enable row level security;

drop policy if exists "course requests: own or admin read" on public.academy_course_requests;
create policy "course requests: own or admin read"
  on public.academy_course_requests for select
  using (user_id = auth.uid() or public.is_current_user_admin());

drop policy if exists "course requests: admin write" on public.academy_course_requests;
create policy "course requests: admin write"
  on public.academy_course_requests for all
  using (public.is_current_user_admin())
  with check (public.is_current_user_admin());

-- صندوق تنبيهات المدربة (الجرس في الشريط العلوي)
create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  kind text not null
    check (kind in ('course_request', 'membership_request', 'new_signup')),
  title text not null,
  body text,
  link text,
  user_id uuid references auth.users(id) on delete set null,
  course_request_id uuid references public.academy_course_requests(id) on delete set null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists admin_notifications_created_idx
  on public.admin_notifications (created_at desc);

create index if not exists admin_notifications_unread_idx
  on public.admin_notifications (created_at desc)
  where read_at is null;

alter table public.admin_notifications enable row level security;

drop policy if exists "admin notifications: admin all" on public.admin_notifications;
create policy "admin notifications: admin all"
  on public.admin_notifications for all
  using (public.is_current_user_admin())
  with check (public.is_current_user_admin());

-- تحديث الجرس فورًا عند وصول تنبيه جديد
do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'admin_notifications'
  ) then
    alter publication supabase_realtime add table public.admin_notifications;
  end if;
end $$;

-- صلاحيات الجدولين (الحماية الفعلية من سياسات RLS أعلاه)
grant select, insert, update, delete on public.academy_course_requests to authenticated, service_role;
grant select, insert, update, delete on public.admin_notifications to authenticated, service_role;
