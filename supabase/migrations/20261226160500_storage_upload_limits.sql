-- Only photos, up to 10 MB. SVG stays out because it can carry scripts.
update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/gif']
where id in ('avatars', 'event-images');

update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg']
where id = 'kyc-documents';
