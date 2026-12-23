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
-- Profiles contain private contact data. Split anonymous and authenticated access:
-- anonymous visitors can only read public display fields; customers can read/update
-- their own complete profile; admins retain access through the admin policy.
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Public display profiles are viewable by everyone"
  ON public.profiles FOR SELECT TO anon USING (true);
CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.is_admin());

REVOKE ALL ON TABLE public.profiles FROM anon, authenticated;
GRANT SELECT (id, full_name, avatar_url) ON TABLE public.profiles TO anon;
GRANT SELECT (id, full_name, phone, avatar_url, created_at, updated_at)
  ON TABLE public.profiles TO authenticated;
GRANT INSERT (id, full_name, phone, avatar_url, updated_at)
  ON TABLE public.profiles TO authenticated;
GRANT UPDATE (full_name, phone, avatar_url, updated_at)
  ON TABLE public.profiles TO authenticated;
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
