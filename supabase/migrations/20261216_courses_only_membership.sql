-- عضوية «دورات فقط» (membership_type = 'courses')
-- العضو يدخل المنصة ويرى الأكاديمية فقط، وقاعدة البيانات ترفض أن تعطيه
-- الصفقات والتنبيهات وباقي محتوى المنصة، حتى خارج الشاشات.
--
-- الطريقة: قاعدة منع واحدة (restrictive) على كل جدول، تُطبَّق فوق القواعد
-- الحالية بدون تعديلها. المدير وحساب الخادم (service_role) لا يتأثران.
--
-- التراجع (rollback):
--   do $$ declare t text; begin
--     foreach t in array array['trades','alerts','trade_notes','market_zones',
--       'trading_lights','watchlist_items','magazine_issues','elite_companies'] loop
--       execute format('drop policy if exists "courses members blocked" on public.%I', t);
--     end loop; end $$;
--   drop policy if exists "courses members blocked files" on storage.objects;
--   drop function if exists public.is_courses_only_member();
--   update public.profiles set membership_type = null where membership_type = 'courses';
--   alter table public.profiles drop constraint profiles_membership_type_check;
--   alter table public.profiles add constraint profiles_membership_type_check
--     check (membership_type is null or membership_type in ('silver','gold','diamond'));

begin;

alter table public.profiles
  drop constraint profiles_membership_type_check;

alter table public.profiles
  add constraint profiles_membership_type_check
  check (
    membership_type is null
    or membership_type in ('silver', 'gold', 'diamond', 'courses')
  );

create or replace function public.is_courses_only_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and membership_type = 'courses'
      and role <> 'admin'
  );
$$;

revoke all on function public.is_courses_only_member() from public;
grant execute on function public.is_courses_only_member() to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'trades',
    'alerts',
    'trade_notes',
    'market_zones',
    'trading_lights',
    'watchlist_items',
    'magazine_issues',
    'elite_companies'
  ] loop
    execute format(
      'create policy "courses members blocked" on public.%I
         as restrictive for select to authenticated
         using (not public.is_courses_only_member())',
      t
    );
  end loop;
end $$;

create policy "courses members blocked files"
  on storage.objects
  as restrictive
  for select
  to authenticated
  using (
    bucket_id not in ('trade-charts', 'magazine-files', 'trading-lights')
    or not public.is_courses_only_member()
  );

commit;
