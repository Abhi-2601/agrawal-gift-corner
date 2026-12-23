-- Allow signed-in customers to read and manage only their own wishlist rows.
-- Table privileges and RLS are both required: RLS alone does not grant SQL privileges.

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.wishlists TO authenticated;

DROP POLICY IF EXISTS "Users can manage own wishlist" ON public.wishlists;

CREATE POLICY "Users can manage own wishlist"
    ON public.wishlists
    FOR ALL
    TO authenticated
    USING (auth.uid() = profile_id)
    WITH CHECK (auth.uid() = profile_id);
