-- Enforce a hard Storage cap as a backstop to the client-side WebP compressor.
-- New storefront uploads are compressed to WebP <= 1.5 MB before reaching Storage.
UPDATE storage.buckets
SET file_size_limit = 2097152,
    allowed_mime_types = ARRAY['image/webp']::text[]
WHERE id IN ('product-images', 'banners');
