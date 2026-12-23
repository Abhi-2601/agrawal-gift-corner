-- Store one cart per customer account so carts sync across browsers and devices.
CREATE TABLE IF NOT EXISTS public.customer_carts (
    profile_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT customer_carts_items_is_array CHECK (jsonb_typeof(items) = 'array')
);

ALTER TABLE public.customer_carts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own customer cart" ON public.customer_carts;
CREATE POLICY "Users can manage own customer cart"
    ON public.customer_carts
    FOR ALL
    TO authenticated
    USING (auth.uid() = profile_id)
    WITH CHECK (auth.uid() = profile_id);

GRANT SELECT, INSERT, UPDATE ON TABLE public.customer_carts TO authenticated;
