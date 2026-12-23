-- Per-slide content and configurable autoplay intervals for homepage banners.
ALTER TABLE public.banners
  ADD COLUMN IF NOT EXISTS eyebrow text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS cta_label text;

INSERT INTO public.website_settings (key, value, description)
VALUES
  ('home_top_banner_interval', '5'::jsonb, 'Homepage top banner autoplay interval in seconds'),
  ('home_middle_banner_interval', '5'::jsonb, 'Homepage middle banner autoplay interval in seconds')
ON CONFLICT (key) DO NOTHING;
