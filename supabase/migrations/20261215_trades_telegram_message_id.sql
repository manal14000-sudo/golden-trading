-- رقم رسالة الصفقة الأولى في قناة التليجرام،
-- حتى تصل التحديثات (مثل بطاقة الدعم والمقاومة) كرد عليها.
-- للتراجع:
--   alter table public.trades drop column if exists telegram_message_id;

alter table public.trades
  add column if not exists telegram_message_id bigint;

comment on column public.trades.telegram_message_id is
  'Telegram message_id of the original trade post, used to thread follow-up messages as replies.';
