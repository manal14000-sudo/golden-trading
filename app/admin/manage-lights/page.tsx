-- =========================================================
-- Golden Trading
-- Unread badge activity for Trading Lights
-- =========================================================

-- Remove older versions safely.
drop trigger if exists
  trg_record_lights_section_activity
on public.trading_lights;

drop trigger if exists
  trg_cleanup_lights_section_activity
on public.trading_lights;

drop function if exists
  public.record_lights_section_activity();

drop function if exists
  public.cleanup_lights_section_activity();


-- ---------------------------------------------------------
-- 1) Record unread light activity when:
--    - a light is created directly as published
--    - a draft/archived light becomes published
--    - a published light gets a meaningful content update
-- ---------------------------------------------------------
create or replace function
  public.record_lights_section_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if
    (
      tg_op = 'INSERT'
      and new.status = 'published'
    )
    or
    (
      tg_op = 'UPDATE'
      and new.status = 'published'
      and old.status is distinct from 'published'
    )
    or
    (
      tg_op = 'UPDATE'
      and new.status = 'published'
      and old.status = 'published'
      and (
        old.light_type is distinct from new.light_type
        or old.title is distinct from new.title
        or old.body is distinct from new.body
        or old.image_path is distinct from new.image_path
      )
    )
  then
    insert into public.section_activity (
      section_key,
      audience,
      source_id,
      created_by,
      created_at
    )
    values (
      'lights',
      'all',
      new.id::text,
      auth.uid(),
      coalesce(new.published_at, now())
    );
  end if;

  return new;
end;
$$;


create trigger
  trg_record_lights_section_activity
after insert or update of
  status,
  light_type,
  title,
  body,
  image_path
on public.trading_lights
for each row
execute function
  public.record_lights_section_activity();


-- ---------------------------------------------------------
-- 2) If a published light is moved back to draft/archived
--    or deleted, remove its unread activity.
-- ---------------------------------------------------------
create or replace function
  public.cleanup_lights_section_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.section_activity
    where section_key = 'lights'
      and source_id = old.id::text;

    return old;
  end if;

  if
    tg_op = 'UPDATE'
    and old.status = 'published'
    and new.status is distinct from 'published'
  then
    delete from public.section_activity
    where section_key = 'lights'
      and source_id = new.id::text;
  end if;

  return new;
end;
$$;


create trigger
  trg_cleanup_lights_section_activity
after update of status or delete
on public.trading_lights
for each row
execute function
  public.cleanup_lights_section_activity();


-- ---------------------------------------------------------
-- 3) Verification
-- ---------------------------------------------------------
select
  trigger_name,
  event_manipulation,
  action_timing
from information_schema.triggers
where event_object_schema = 'public'
  and event_object_table = 'trading_lights'
  and trigger_name in (
    'trg_record_lights_section_activity',
    'trg_cleanup_lights_section_activity'
  )
order by
  trigger_name,
  event_manipulation;
