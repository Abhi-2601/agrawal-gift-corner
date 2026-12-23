-- Seed six editable starter categories and one clearly-labelled demo product per category.
-- Idempotent: existing categories/products with these slugs/SKUs are not overwritten.
-- Demo products have zero stock so they can be previewed but cannot be purchased accidentally.

INSERT INTO public.categories
  (name, slug, description, image_url, is_active, show_in_navigation, sort_order)
VALUES
  ('Gifts', 'gifts', 'Thoughtful gifts for every special moment.', 'https://images.unsplash.com/photo-1513201099705-a9746e1e201f?w=1200&q=85', TRUE, TRUE, 1),
  ('Gift Hampers', 'gift-hampers', 'Curated gift hampers for memorable celebrations.', 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=1200&q=85', TRUE, TRUE, 2),
  ('Flowers', 'flowers', 'Fresh flowers and beautiful floral arrangements.', 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=1200&q=85', TRUE, TRUE, 3),
  ('Chocolates', 'chocolates', 'Chocolate boxes and sweet treats to share.', 'https://images.unsplash.com/photo-1549007994-cb92caebd54b?w=1200&q=85', TRUE, TRUE, 4),
  ('Personalized Gifts', 'personalized-gifts', 'Personalized keepsakes made extra special.', 'https://images.unsplash.com/photo-1513883049090-d0b7439799bf?w=1200&q=85', TRUE, TRUE, 5),
  ('Gift Combos', 'gift-combos', 'Ready-to-gift combinations for every occasion.', 'https://images.unsplash.com/photo-1607082349566-187342175e2f?w=1200&q=85', TRUE, TRUE, 6)
ON CONFLICT (slug) DO NOTHING;

WITH demo_products (sku, category_slug, name, description, price, image_url) AS (
  VALUES
    ('DEMO-GIFT-001', 'gifts', 'Sample Gift Box', 'Demo listing for the Gifts category. Replace the name, image, description and price before accepting orders.', 499.00, 'https://images.unsplash.com/photo-1513201099705-a9746e1e201f?w=1200&q=85'),
    ('DEMO-HAMPER-001', 'gift-hampers', 'Sample Celebration Hamper', 'Demo listing for the Gift Hampers category. Replace the name, image, description and price before accepting orders.', 1299.00, 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=1200&q=85'),
    ('DEMO-FLOWER-001', 'flowers', 'Sample Flower Bouquet', 'Demo listing for the Flowers category. Replace the name, image, description and price before accepting orders.', 699.00, 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=1200&q=85'),
    ('DEMO-CHOC-001', 'chocolates', 'Sample Chocolate Box', 'Demo listing for the Chocolates category. Replace the name, image, description and price before accepting orders.', 399.00, 'https://images.unsplash.com/photo-1549007994-cb92caebd54b?w=1200&q=85'),
    ('DEMO-PERSONAL-001', 'personalized-gifts', 'Sample Personalized Keepsake', 'Demo listing for the Personalized Gifts category. Replace the name, image, description and price before accepting orders.', 599.00, 'https://images.unsplash.com/photo-1513883049090-d0b7439799bf?w=1200&q=85'),
    ('DEMO-COMBO-001', 'gift-combos', 'Sample Gift Combo', 'Demo listing for the Gift Combos category. Replace the name, image, description and price before accepting orders.', 899.00, 'https://images.unsplash.com/photo-1607082349566-187342175e2f?w=1200&q=85')
),
inserted_products AS (
  INSERT INTO public.products
    (name, description, sku, category_id, price, sale_price, stock, is_featured, is_active)
  SELECT
    d.name, d.description, d.sku, c.id, d.price, NULL, 0, FALSE, TRUE
  FROM demo_products d
  JOIN public.categories c ON c.slug = d.category_slug
  ON CONFLICT (sku) DO NOTHING
  RETURNING id, sku
)
INSERT INTO public.product_media
  (product_id, media_url, media_type, is_primary, sort_order)
SELECT p.id, d.image_url, 'image', TRUE, 0
FROM public.products p
JOIN demo_products d ON d.sku = p.sku
WHERE NOT EXISTS (
  SELECT 1 FROM public.product_media pm
  WHERE pm.product_id = p.id AND pm.is_primary = TRUE
);
