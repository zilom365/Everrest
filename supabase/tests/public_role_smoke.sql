-- Run after migrations and seed.sql in Supabase SQL Editor.
-- The public views should return the published fictional rows while acting as anon.
begin;
set local role anon;

select
  (select count(*) from public.public_cemeteries) as published_cemeteries,
  (select count(*) from public.public_memorials) as published_memorials,
  (select count(*) from public.public_sections) as public_sections,
  (select count(*) from public.public_rows) as public_rows,
  (select count(*) from public.public_plots) as public_plots;

rollback;
