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

-- Public reviewer display data is exposed through a safe view. The base
-- profiles table remains private to the profile owner and allowlisted admins.
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.is_admin());

REVOKE ALL ON TABLE public.profiles FROM anon, authenticated;
GRANT SELECT (id, full_name, phone, avatar_url, created_at, updated_at)
  ON TABLE public.profiles TO authenticated;
GRANT INSERT (id, full_name, phone, avatar_url, updated_at)
  ON TABLE public.profiles TO authenticated;
GRANT UPDATE (full_name, phone, avatar_url, updated_at)
  ON TABLE public.profiles TO authenticated;

CREATE OR REPLACE VIEW public.public_profile_display
WITH (security_barrier = true)
AS
  SELECT id, full_name, avatar_url
  FROM public.profiles;

GRANT SELECT ON public.public_profile_display TO anon, authenticated;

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

GRANT INSERT ON TABLE public.newsletter_subscriptions TO anon, authenticated;
GRANT SELECT ON TABLE public.newsletter_subscriptions TO authenticated;
