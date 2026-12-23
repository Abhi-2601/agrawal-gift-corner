-- Allow banners without a custom image. The storefront uses the bundled
-- festive banner artwork whenever image_url is NULL or the remote image fails.
ALTER TABLE public.banners
  ALTER COLUMN image_url DROP NOT NULL;
