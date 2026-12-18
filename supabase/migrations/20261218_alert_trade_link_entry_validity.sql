-- 1) ربط كل تنبيه برقم صفقته، حتى لا تختلط تنبيهات صفقتين على نفس الشركة.
-- 2) حفظ نتيجة إرسال التليجرام لكل تنبيه (أُرسل / فشل) مع سبب الفشل.
-- 3) وقت انتهاء صلاحية الدخول للصفقة (افتراضياً ساعة من الطرح).
--
-- التراجع (rollback):
--   drop index if exists public.alerts_trade_id_idx;
--   alter table public.alerts drop column if exists trade_id;
--   alter table public.alerts drop column if exists telegram_status;
--   alter table public.alerts drop column if exists telegram_error;
--   alter table public.trades drop column if exists entry_valid_until;

begin;

alter table public.alerts
  add column if not exists trade_id bigint
    references public.trades(id) on delete set null;

create index if not exists alerts_trade_id_idx
  on public.alerts (trade_id);

alter table public.alerts
  add column if not exists telegram_status text
    check (telegram_status is null or telegram_status in ('sent', 'failed'));

alter table public.alerts
  add column if not exists telegram_error text;

alter table public.trades
  add column if not exists entry_valid_until timestamptz;

-- التنبيهات القديمة التي تحمل رقم الصفقة داخل بياناتها
update public.alerts a
set trade_id = (a.tradingview_payload ->> 'trade_id')::bigint
where a.trade_id is null
  and a.tradingview_payload ? 'trade_id'
  and (a.tradingview_payload ->> 'trade_id') ~ '^[0-9]+$'
  and exists (
    select 1 from public.trades t
    where t.id = (a.tradingview_payload ->> 'trade_id')::bigint
  );

commit;
