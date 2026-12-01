-- Fictional development data only. This file contains no real personal information.
-- Apply after all files in supabase/migrations/ have succeeded.

insert into public.cemeteries (
  id, name, slug, description, city, region, country_code, latitude, longitude, status
) values
  ('10000000-0000-4000-8000-000000000001', 'Cedar Hollow Memorial Gardens', 'cedar-hollow', 'A fictional garden cemetery used for EverRest development.', 'Briar Glen', 'Northmere', 'US', 38.410000, -121.270000, 'published'),
  ('10000000-0000-4000-8000-000000000002', 'Willowmere Cemetery', 'willowmere', 'A fictional woodland cemetery used for EverRest development.', 'Willowmere', 'Northmere', 'US', 39.020000, -120.880000, 'published')
on conflict (id) do nothing;

insert into public.sections (id, cemetery_id, name, code, description, sort_order) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Garden North', 'GN', 'Fictional northern garden section.', 1),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Stillwater Grove', 'SG', 'Fictional grove beside a quiet reflecting garden.', 2),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'Willow Fields', 'WF', 'Fictional meadow section beneath willow trees.', 1)
on conflict (id) do nothing;

insert into public.rows (id, section_id, label, sort_order) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'GN-A', 1),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'GN-B', 2),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000002', 'SG-A', 1),
  ('30000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000003', 'WF-A', 1),
  ('30000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000003', 'WF-B', 2)
on conflict (id) do nothing;

insert into public.plots (id, row_id, plot_number, status, capacity, map_x, map_y) values
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'GN-A-001', 'occupied', 1, 0.140000, 0.220000),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'GN-A-002', 'occupied', 1, 0.260000, 0.220000),
  ('40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 'GN-A-003', 'available', 1, 0.380000, 0.220000),
  ('40000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000002', 'GN-B-001', 'reserved', 1, 0.160000, 0.460000),
  ('40000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000002', 'GN-B-002', 'unavailable', 1, 0.300000, 0.460000),
  ('40000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000003', 'SG-A-001', 'occupied', 2, 0.580000, 0.620000),
  ('40000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000004', 'WF-A-001', 'available', 1, 0.180000, 0.250000),
  ('40000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000005', 'WF-B-001', 'occupied', 1, 0.640000, 0.720000),
  ('40000000-0000-4000-8000-000000000009', '30000000-0000-4000-8000-000000000005', 'WF-B-002', 'reserved', 1, 0.790000, 0.720000)
on conflict (id) do nothing;

insert into public.deceased_records (
  id, plot_id, public_slug, public_name, birth_year, death_year, short_biography,
  status, show_location, published_at
) values
  ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'avery-lin', 'Avery Lin', 1948, 2021, 'A fictional teacher who loved wildflowers, handwritten letters, and long walks in the rain.', 'published', true, '2026-01-10T12:00:00Z'),
  ('50000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000002', 'rowan-vale', 'Rowan Vale', 1939, 2018, 'A fictional carpenter remembered for patient hands and generous advice.', 'published', true, '2026-01-10T12:00:00Z'),
  ('50000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000006', 'samira-bell', 'Samira Bell', 1954, 2020, 'A fictional cook whose kitchen always had room for one more chair.', 'published', true, '2026-01-10T12:00:00Z'),
  ('50000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000006', 'gabriel-finch', 'Gabriel Finch', 1950, 2017, 'A fictional musician who taught neighborhood children their first songs.', 'published', true, '2026-01-10T12:00:00Z'),
  ('50000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000008', 'casey-rowan', 'Casey Rowan', 1966, 2023, 'Fictional draft memorial for testing that unpublished records stay private.', 'draft', false, null)
on conflict (id) do nothing;

insert into public.deceased_private_details (
  deceased_record_id, legal_first_name, legal_last_name, date_of_birth, date_of_death, private_notes
) values
  ('50000000-0000-4000-8000-000000000001', 'Avery', 'Lin', '1948-04-12', '2021-09-03', 'Fictional development record; do not use as a real family contact.'),
  ('50000000-0000-4000-8000-000000000002', 'Rowan', 'Vale', '1939-11-20', '2018-06-18', 'Fictional development record; no real personal information.'),
  ('50000000-0000-4000-8000-000000000003', 'Samira', 'Bell', '1954-02-07', '2020-12-01', 'Fictional development record; no real personal information.'),
  ('50000000-0000-4000-8000-000000000004', 'Gabriel', 'Finch', '1950-08-15', '2017-03-26', 'Fictional development record; no real personal information.'),
  ('50000000-0000-4000-8000-000000000005', 'Casey', 'Rowan', '1966-05-09', '2023-10-11', 'Fictional unpublished record for privacy testing.')
on conflict (deceased_record_id) do nothing;

insert into public.memory_journey (id, deceased_record_id, title, description, occurred_on, is_public, sort_order) values
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', 'A classroom full of color', 'A fictional memory of Avery filling the classroom windowsill with seedlings each spring.', '1978-04-01', true, 1),
  ('60000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000003', 'The Sunday table', 'A fictional memory of Samira making space at the table for friends and neighbors.', '1985-06-16', true, 1),
  ('60000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000005', 'Private draft entry', 'This fictional entry is hidden until its memorial is reviewed and published.', '2001-05-12', false, 1)
on conflict (id) do nothing;
