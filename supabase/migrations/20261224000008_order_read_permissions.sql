-- Allow authenticated customers to read their own orders and order items.
-- Existing RLS policies continue to restrict rows to the owner or an admin.

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON TABLE public.orders, public.order_items TO authenticated;
