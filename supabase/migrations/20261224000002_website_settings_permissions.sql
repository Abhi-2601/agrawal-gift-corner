-- Allow storefront visitors to read public website settings and authenticated admins
-- to manage them. Row-level security remains the authorization boundary for writes.
GRANT SELECT ON TABLE public.website_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.website_settings TO authenticated;
