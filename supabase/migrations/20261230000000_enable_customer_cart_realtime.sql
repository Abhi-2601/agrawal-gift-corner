-- Enable cross-browser cart updates through Supabase Realtime.
-- Keep this migration idempotent if the table was added to the publication manually.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'customer_carts'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_carts;
  END IF;
END
$$;
