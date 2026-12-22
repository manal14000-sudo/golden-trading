-- الدعم والمقاومة لكل صفقة (نص حر مثل: 690 / 680)
alter table public.trades
  add column if not exists support_levels text,
  add column if not exists resistance_levels text;
