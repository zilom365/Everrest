-- Query indexes for common administrator filters and sorts.
-- These complement the foreign-key indexes from the earlier phases.

create index if not exists deceased_records_admin_name_idx
  on public.deceased_records (public_name, id)
  include (plot_id, status, archived_at, created_at, updated_at);

create index if not exists plots_active_number_idx
  on public.plots (plot_number, id)
  include (row_id, status, capacity)
  where archived_at is null;

create index if not exists cemetery_memberships_admin_lookup_idx
  on public.cemetery_memberships (cemetery_id, user_id, role);

create index if not exists memorial_photos_record_profile_sort_idx
  on public.memorial_photos (deceased_record_id, is_profile desc, sort_order, created_at desc);

create index if not exists memory_journey_record_sort_idx
  on public.memory_journey (deceased_record_id, sort_order, created_at);

create index if not exists memorial_contributions_record_created_idx
  on public.memorial_contributions (deceased_record_id, created_at desc);

create index if not exists memorial_family_permissions_record_created_idx
  on public.memorial_family_permissions (deceased_record_id, created_at);

analyze public.deceased_records;
analyze public.plots;
analyze public.cemetery_memberships;
analyze public.memorial_photos;
analyze public.memory_journey;
analyze public.memorial_contributions;
analyze public.memorial_family_permissions;
