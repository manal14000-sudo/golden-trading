-- نوع الشركة في قائمة المراقبة: أوبشن أو أسهم، ليظهر شريط النوع على البطاقة.
-- كل الشركات الحالية تصبح «أوبشن» تلقائيًا (القيمة الافتراضية).
--
-- التراجع (rollback):
--   alter table public.watchlist_items drop column if exists asset_type;

alter table public.watchlist_items
  add column if not exists asset_type text not null default 'option'
    check (asset_type in ('option', 'stock'));
