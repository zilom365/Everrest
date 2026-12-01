-- Follow-up for projects that already applied the initial Phase 5 migration.
-- Plot navigation nodes have plot_id rather than row_id/section_id. Join their
-- parent row and section through the plot so active public plot nodes are kept.
-- Return saved published-cemetery walkway records; the map client uses an edge
-- only when both endpoint features are present.
create or replace view public.public_cemetery_map_features
with (security_invoker = false, security_barrier = true)
as
select f.id, f.cemetery_id, f.feature_type, f.label, f.section_id, f.row_id, f.plot_id,
  case when f.plot_id is null then f.position_x else p.map_x end as position_x,
  case when f.plot_id is null then f.position_y else p.map_y end as position_y,
  f.from_node_id, f.to_node_id
from public.cemetery_map_features f
join public.cemeteries c on c.id = f.cemetery_id
left join public.plots p on p.id = f.plot_id
left join public.rows r on r.id = coalesce(f.row_id, p.row_id)
left join public.sections s on s.id = coalesce(f.section_id, r.section_id)
where c.status = 'published'
  and (f.section_id is null or s.is_active)
  and (f.row_id is null or (r.is_active and s.is_active))
  and (f.plot_id is null or (p.archived_at is null and r.is_active and s.is_active));
