-- Multiple banner ordering and optional product Instagram showcase link.
ALTER TABLE public.banners
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS instagram_url text;

CREATE INDEX IF NOT EXISTS banners_position_sort_idx
  ON public.banners(position, sort_order, created_at DESC);
