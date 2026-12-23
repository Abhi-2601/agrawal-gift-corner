-- Multiple banner ordering and optional product Instagram showcase link.
ALTER TABLE public.banners
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS instagram_url text;

CREATE INDEX IF NOT EXISTS banners_position_sort_idx
  ON public.banners(position, sort_order, created_at DESC);

-- Per-slide copy and owner-controlled autoplay timing for both homepage sliders.
ALTER TABLE public.banners
  ADD COLUMN IF NOT EXISTS eyebrow text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS cta_label text;

INSERT INTO public.website_settings (key, value, description)
VALUES
  ('home_top_banner_interval', '5'::jsonb, 'Homepage top banner autoplay interval in seconds'),
  ('home_middle_banner_interval', '5'::jsonb, 'Homepage middle banner autoplay interval in seconds')
ON CONFLICT (key) DO NOTHING;
