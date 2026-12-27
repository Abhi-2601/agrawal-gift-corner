-- Use a dedicated mobile banner asset so each slide can fit its frame
-- without cropping important artwork on small screens.
ALTER TABLE public.banners
  ADD COLUMN IF NOT EXISTS mobile_image_url text;

-- Keep optional external photos/video links on each product.
-- The legacy instagram_url field remains for backwards compatibility.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS showcase_links text[] NOT NULL DEFAULT ARRAY[]::text[];

-- Preserve existing Instagram links in the new multi-link field.
UPDATE public.products
SET showcase_links = array_append(
  COALESCE(showcase_links, ARRAY[]::text[]),
  btrim(instagram_url)
)
WHERE instagram_url IS NOT NULL
  AND btrim(instagram_url) <> ''
  AND NOT (btrim(instagram_url) = ANY(COALESCE(showcase_links, ARRAY[]::text[])));
