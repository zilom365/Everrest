-- EverRest: read-only diagnostic for "video/audio will not open".
-- Paste into Supabase Dashboard -> SQL Editor and run. It changes nothing.
-- Send (or compare) each result set with the expected values in the comments.

-- 1) Bucket must exist, be private, and allow these types. Expect: public = false.
select id, public, file_size_limit, allowed_mime_types
from storage.buckets where id = 'memorial-premium';

-- 2) Every media row, and whether its file really exists in storage. Expect file_exists = true.
select m.id, m.media_kind, m.approval_status, m.content_type, m.file_size_bytes,
       m.storage_path,
       exists (select 1 from storage.objects o
               where o.bucket_id = 'memorial-premium' and o.name = m.storage_path) as file_exists
from public.memorial_media m
order by m.created_at desc;

-- 3) Is the memorial itself published? Premium playback is refused otherwise.
select dr.id, dr.public_name, dr.status, dr.archived_at
from public.deceased_records dr
where dr.id in (select deceased_record_id from public.memorial_media);

-- 4) Subscriptions: the account used for the demo needs status = active AND still_valid = true.
select us.user_id, au.email, sp.name as plan, sp.is_premium, us.status,
       us.starts_at, us.expires_at, (us.expires_at > now() and us.starts_at <= now()) as still_valid
from public.user_subscriptions us
join public.subscription_plans sp on sp.id = us.plan_id
left join auth.users au on au.id = us.user_id
order by us.created_at desc;

-- 5) Phase 9 grants the Edge Function needs. If this returns FEWER rows than expected
--    (memorial_media 5, deceased_records 6, plots 3, rows 4, sections 4, cemeteries 2,
--    user_subscriptions 5, subscription_plans 3), the Phase 9 migration was NOT applied.
select table_name, count(*) as granted_columns
from information_schema.column_privileges
where grantee = 'service_role' and table_schema = 'public' and privilege_type = 'SELECT'
  and table_name in ('memorial_media','deceased_records','plots','rows','sections','cemeteries',
                     'user_subscriptions','subscription_plans')
group by table_name order by table_name;
