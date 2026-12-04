begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'scanguard-avatars',
  'scanguard-avatars',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users manage their own ScanGuard photo" on storage.objects;

create policy "Users manage their own ScanGuard photo"
on storage.objects
for all
to authenticated
using (
  bucket_id = 'scanguard-avatars'
  and name = (select auth.uid())::text || '/avatar'
)
with check (
  bucket_id = 'scanguard-avatars'
  and name = (select auth.uid())::text || '/avatar'
);

commit;
