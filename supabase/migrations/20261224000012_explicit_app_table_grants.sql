-- Make table privileges explicit for the storefront and admin UI.
-- RLS policies remain the row-level security boundary for all writes.

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Public catalog reads.
GRANT SELECT ON TABLE
  public.categories,
  public.products,
  public.product_media,
  public.banners,
  public.website_settings,
  public.reviews,
  public.coupons,
  public.coupon_products
TO anon, authenticated;

-- Customer-owned records; RLS limits each user to their own rows.
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
-- Public review cards need author names/avatars only; do not expose phone numbers or other profile fields.
GRANT SELECT (id, full_name, avatar_url) ON TABLE public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.addresses TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.wishlists TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.customer_carts TO authenticated;
GRANT SELECT ON TABLE public.orders, public.order_items TO authenticated;

-- Admin CRUD; existing is_admin() RLS policies restrict access to allowlisted admins.
GRANT INSERT, UPDATE, DELETE ON TABLE
  public.categories,
  public.products,
  public.product_media,
  public.banners,
  public.website_settings,
  public.reviews,
  public.coupons,
  public.coupon_products,
  public.orders,
  public.order_items
TO authenticated;

-- Order status/payment updates are also covered by the order table grant above.
GRANT INSERT ON TABLE public.newsletter_subscriptions TO anon, authenticated;
GRANT SELECT ON TABLE public.newsletter_subscriptions TO authenticated;
