-- Seed editable homepage starter banners only where a position has no active
-- image banner. These URLs point to SVG assets shipped with the storefront.
-- Admins can replace the desktop/mobile images from Admin > Banners at any time.

INSERT INTO public.banners (
  title, eyebrow, description, cta_label, link_url,
  image_url, mobile_image_url, position, sort_order, is_active
)
SELECT
  'Starter banner — Thoughtful gifting',
  NULL,
  NULL,
  NULL,
  '/products',
  '/banners/starter-desktop.svg',
  '/banners/starter-mobile.svg',
  'home_top',
  0,
  true
WHERE NOT EXISTS (
  SELECT 1
  FROM public.banners
  WHERE position = 'home_top'
    AND is_active = true
    AND image_url IS NOT NULL
);

INSERT INTO public.banners (
  title, eyebrow, description, cta_label, link_url,
  image_url, mobile_image_url, position, sort_order, is_active
)
SELECT
  'Starter banner — Corporate gifting',
  NULL,
  NULL,
  NULL,
  '/products?cat=Corporate',
  '/banners/starter-corporate-desktop.svg',
  '/banners/starter-corporate-mobile.svg',
  'home_middle',
  0,
  true
WHERE NOT EXISTS (
  SELECT 1
  FROM public.banners
  WHERE position = 'home_middle'
    AND is_active = true
    AND image_url IS NOT NULL
);
