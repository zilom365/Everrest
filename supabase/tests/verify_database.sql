-- Run after migrations and seed.sql in the Supabase SQL Editor.
do $$
declare
  v_table_name text;
  rls_enabled boolean;
  rls_tables text[] := array[
    'user_profiles', 'platform_admins', 'cemetery_memberships', 'cemeteries',
    'sections', 'rows', 'plots', 'deceased_records', 'deceased_private_details',
    'memorial_photos', 'memory_journey', 'qr_codes', 'memorial_messages', 'audit_logs'
  ];
begin
  foreach v_table_name in array rls_tables loop
    select c.relrowsecurity into rls_enabled
    from pg_class c
    where c.oid = to_regclass('public.' || quote_ident(v_table_name));

    if not coalesce(rls_enabled, false) then
      raise exception 'RLS is not enabled for public.%', v_table_name;
    end if;
  end loop;

  if has_table_privilege('anon', 'public.deceased_private_details', 'SELECT') then
    raise exception 'anon unexpectedly has table-level SELECT on deceased_private_details';
  end if;
  if has_table_privilege('anon', 'public.qr_codes', 'SELECT')
     or has_column_privilege('anon', 'public.qr_codes', 'token_hash', 'SELECT') then
    raise exception 'anon unexpectedly has access to QR token hashes';
  end if;
  if not has_column_privilege('anon', 'public.deceased_records', 'public_name', 'SELECT') then
    raise exception 'anon is missing the approved public memorial name column';
  end if;
  if has_column_privilege('anon', 'public.deceased_records', 'plot_id', 'SELECT') then
    raise exception 'anon can read the private plot foreign key instead of using the location-gated public view';
  end if;
  if not has_table_privilege('anon', 'public.public_memorials', 'SELECT') then
    raise exception 'anon is missing SELECT on the safe public memorial view';
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'public_memorials'
      and column_name in ('date_of_birth', 'date_of_death', 'legal_first_name', 'private_notes', 'token_hash')
  ) then
    raise exception 'A private field was added to public_memorials';
  end if;

  if (select count(*) from public.cemeteries) < 2 then
    raise exception 'Expected at least two fictional development cemeteries';
  end if;
  if (select count(*) from public.deceased_records) < 5 then
    raise exception 'Expected at least five fictional deceased records';
  end if;
  if exists (
    select 1 from public.deceased_records dr
    left join public.plots p on p.id = dr.plot_id
    where p.id is null
  ) then
    raise exception 'Found a deceased record without a plot';
  end if;
  if not exists (
    select 1 from public.deceased_records dr
    group by dr.plot_id
    having count(*) > 1
  ) then
    raise exception 'Expected the fictional shared plot to demonstrate one-to-many plot occupancy';
  end if;
  if (
    select count(*) from pg_constraint pc
    where pc.contype = 'f'
      and (pc.conrelid, pc.confrelid) in (
        ('public.sections'::regclass, 'public.cemeteries'::regclass),
        ('public.rows'::regclass, 'public.sections'::regclass),
        ('public.plots'::regclass, 'public.rows'::regclass),
        ('public.deceased_records'::regclass, 'public.plots'::regclass),
        ('public.deceased_private_details'::regclass, 'public.deceased_records'::regclass),
        ('public.memorial_photos'::regclass, 'public.deceased_records'::regclass),
        ('public.memory_journey'::regclass, 'public.deceased_records'::regclass),
        ('public.qr_codes'::regclass, 'public.deceased_records'::regclass),
        ('public.memorial_messages'::regclass, 'public.deceased_records'::regclass)
      )
  ) < 9 then
    raise exception 'One or more required foreign-key relationships are missing';
  end if;
end;
$$;

select 'RLS, public grants, relationship checks, and sample-data checks passed.' as verification_result;
