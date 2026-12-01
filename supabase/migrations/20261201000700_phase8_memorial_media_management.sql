-- EverRest Phase 8: media metadata for administrator-managed premium video/audio.
-- Reuses the existing memorial_media table and private memorial-premium bucket.

alter table public.memorial_media
  add column if not exists content_type text,
  add column if not exists file_size_bytes bigint;

-- Validate metadata when it is supplied. Legacy rows remain valid with NULL values.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.memorial_media'::regclass
      and conname = 'memorial_media_content_type_allowed'
  ) then
    alter table public.memorial_media
      add constraint memorial_media_content_type_allowed
      check (
        content_type is null or content_type in (
          'video/mp4', 'video/webm',
          'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/webm'
        )
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.memorial_media'::regclass
      and conname = 'memorial_media_file_size_valid'
  ) then
    alter table public.memorial_media
      add constraint memorial_media_file_size_valid
      check (file_size_bytes is null or file_size_bytes between 1 and 104857600);
  end if;
end $$;

create index if not exists memorial_media_kind_approval_idx
  on public.memorial_media (media_kind, approval_status, created_at desc);

-- The existing Phase 3 bucket and RLS policies already keep premium objects private
-- and restrict upload/read/update/delete to administrators for the related cemetery.
-- This migration deliberately does not create a second bucket or broader storage policy.

comment on column public.memorial_media.content_type is
  'Browser MIME type recorded at upload; premium storage remains private.';
comment on column public.memorial_media.file_size_bytes is
  'Uploaded object size in bytes; the memorial-premium bucket limits files to 100 MiB.';
comment on table public.memorial_media is
  'Approved video and voice-note labels are public-safe; storage paths remain private and premium playback is issued by the premium-media-access Edge Function.';
