-- Allow authenticated admins to update order status and payment status.
-- The existing "Admins can manage orders" RLS policy restricts which rows admins may update.
GRANT UPDATE ON TABLE public.orders TO authenticated;
