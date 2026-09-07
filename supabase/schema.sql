-- التداول الذهبي - المرحلة الأولى
create extension if not exists "pgcrypto";

do $$ begin
  if not exists (select 1 from pg_type where typname='user_role') then
    create type public.user_role as enum ('student','trainer');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname='subscription_status') then
    create type public.subscription_status as enum ('active','expired','paused');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_type where typname='trade_status') then
    create type public.trade_status as enum ('watching','open','closed','stopped');
  end if;
end $$;

create table if not exists public.profiles(
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text,
 phone text,
 role public.user_role not null default 'student',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create table if not exists public.subscriptions(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 status public.subscription_status not null default 'active',
 starts_at timestamptz not null default now(),
 ends_at timestamptz,
 created_at timestamptz not null default now()
);

create table if not exists public.trades(
 id uuid primary key default gen_random_uuid(),
 created_by uuid not null references public.profiles(id),
 symbol text not null,
 instrument_type text not null check(instrument_type in('option','stock')),
 option_side text check(option_side in('call','put') or option_side is null),
 entry_price numeric,
 stop_loss numeric,
 notes text,
 status public.trade_status not null default 'watching',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create table if not exists public.alerts(
 id uuid primary key default gen_random_uuid(),
 trade_id uuid references public.trades(id) on delete cascade,
 created_by uuid not null references public.profiles(id),
 alert_type text not null,
 title text not null,
 body text,
 send_to_site boolean not null default true,
 send_to_telegram boolean not null default false,
 created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
begin
 insert into public.profiles(id,full_name,phone,role)
 values(
   new.id,
   coalesce(
     new.raw_user_meta_data->>'full_name',
     split_part(new.email,'@',1)
   ),
   new.raw_user_meta_data->>'phone',
   'student'
 )
 on conflict(id) do nothing;

 return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute procedure public.handle_new_user();

create or replace function public.is_trainer()
returns boolean
language sql
stable
security definer
set search_path=public
as $$
 select exists(
   select 1
   from public.profiles
   where id=auth.uid()
   and role='trainer'
 );
$$;

alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;
alter table public.trades enable row level security;
alter table public.alerts enable row level security;

drop policy if exists "profiles_select" on public.profiles;

create policy "profiles_select"
on public.profiles
for select
to authenticated
using(
  id=auth.uid()
  or public.is_trainer()
);

drop policy if exists "profiles_update" on public.profiles;

create policy "profiles_update"
on public.profiles
for update
to authenticated
using(
  id=auth.uid()
  or public.is_trainer()
)
with check(
  id=auth.uid()
  or public.is_trainer()
);

drop policy if exists "subscriptions_select" on public.subscriptions;

create policy "subscriptions_select"
on public.subscriptions
for select
to authenticated
using(
  user_id=auth.uid()
  or public.is_trainer()
);

drop policy if exists "subscriptions_trainer" on public.subscriptions;

create policy "subscriptions_trainer"
on public.subscriptions
for all
to authenticated
using(public.is_trainer())
with check(public.is_trainer());

drop policy if exists "trades_read" on public.trades;

create policy "trades_read"
on public.trades
for select
to authenticated
using(true);

drop policy if exists "trades_trainer" on public.trades;

create policy "trades_trainer"
on public.trades
for all
to authenticated
using(public.is_trainer())
with check(public.is_trainer());

drop policy if exists "alerts_read" on public.alerts;

create policy "alerts_read"
on public.alerts
for select
to authenticated
using(send_to_site=true);

drop policy if exists "alerts_trainer" on public.alerts;

create policy "alerts_trainer"
on public.alerts
for all
to authenticated
using(public.is_trainer())
with check(public.is_trainer());

-- بعد إنشاء حساب المدربة:
-- update public.profiles
-- set role='trainer', full_name='منال'
-- where id=(
--   select id
--   from auth.users
--   where email='YOUR_EMAIL'
-- );
