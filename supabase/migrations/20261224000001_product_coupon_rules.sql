-- Product-targeted coupon rules and server-side checkout validation.

ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS apply_to_all_products BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS public.coupon_products (coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE, product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (coupon_id, product_id));

ALTER TABLE public.coupon_products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage coupon products" ON public.coupon_products;

CREATE POLICY "Admins manage coupon products" ON public.coupon_products FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read active coupon products" ON public.coupon_products;

CREATE POLICY "Public can read active coupon products" ON public.coupon_products FOR SELECT USING (EXISTS (SELECT 1 FROM public.coupons c WHERE c.id = coupon_id AND c.is_active = TRUE));

GRANT SELECT ON public.coupon_products TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.coupon_products TO authenticated;

CREATE OR REPLACE FUNCTION process_checkout(
    p_profile_id UUID,
    p_customer_name TEXT,
    p_customer_phone TEXT,
    p_customer_email TEXT,
    p_shipping_address TEXT,
    p_shipping_city TEXT,
    p_shipping_state TEXT,
    p_shipping_pincode TEXT,
    p_subtotal NUMERIC,
    p_shipping_fee NUMERIC,
    p_discount NUMERIC,
    p_total_amount NUMERIC,
    p_items JSONB,
    p_coupon_code TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    new_order_id UUID;
    item RECORD;
    v_product_id UUID;
    v_qty INTEGER;
    v_notes TEXT;
    v_product_record RECORD;
    v_actual_item_price NUMERIC;
    v_computed_subtotal NUMERIC := 0;
    v_computed_shipping NUMERIC := 0;
    v_computed_total NUMERIC := 0;
    v_free_shipping_threshold NUMERIC := 1000;
    v_standard_shipping_fee NUMERIC := 50;
    v_setting_row RECORD;
    v_coupon RECORD;
    v_eligible_subtotal NUMERIC := 0;
    v_computed_discount NUMERIC := 0;
BEGIN
    -- 1. Security check: Caller must be authenticated and order for their own profile
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required to place an order';
    END IF;

    IF auth.uid() <> p_profile_id AND NOT public.is_admin() THEN
        RAISE EXCEPTION 'Unauthorized: profile ID does not match authenticated user';
    END IF;

    -- Validate required contact and address details
    IF p_customer_name IS NULL OR length(trim(p_customer_name)) = 0 THEN
        RAISE EXCEPTION 'Customer name is required';
    END IF;
    IF p_customer_phone IS NULL OR length(trim(p_customer_phone)) = 0 THEN
        RAISE EXCEPTION 'Customer phone number is required';
    END IF;
    IF p_shipping_address IS NULL OR length(trim(p_shipping_address)) = 0 THEN
        RAISE EXCEPTION 'Shipping address is required';
    END IF;
    IF p_shipping_city IS NULL OR length(trim(p_shipping_city)) = 0 THEN
        RAISE EXCEPTION 'Shipping city is required';
    END IF;
    IF p_shipping_state IS NULL OR length(trim(p_shipping_state)) = 0 THEN
        RAISE EXCEPTION 'Shipping state is required';
    END IF;
    IF p_shipping_pincode IS NULL OR length(trim(p_shipping_pincode)) = 0 THEN
        RAISE EXCEPTION 'Shipping pincode is required';
    END IF;

    IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'Cart is empty. Order must contain at least one item';
    END IF;

    -- 2. Fetch shipping rules from website_settings if configured
    SELECT * INTO v_setting_row FROM public.website_settings WHERE key = 'shipping_fee';
    IF FOUND AND v_setting_row.value IS NOT NULL THEN
        v_standard_shipping_fee := (v_setting_row.value #>> '{}')::NUMERIC;
    END IF;

    SELECT * INTO v_setting_row FROM public.website_settings WHERE key = 'shipping_threshold';
    IF FOUND AND v_setting_row.value IS NOT NULL THEN
        v_free_shipping_threshold := (v_setting_row.value #>> '{}')::NUMERIC;
    END IF;

    -- 3. Loop through JSON items: verify stock, row-lock products, and compute subtotal server-side
    FOR item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        v_product_id := (item.value->>'product_id')::UUID;
        v_qty := (item.value->>'quantity')::INTEGER;

        IF v_qty IS NULL OR v_qty <= 0 THEN
            RAISE EXCEPTION 'Invalid quantity % for product %', v_qty, v_product_id;
        END IF;

        -- Row lock to prevent concurrent overselling
        SELECT * INTO v_product_record
        FROM public.products
        WHERE id = v_product_id AND is_active = true
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Product % is not available or inactive', v_product_id;
        END IF;

        IF v_product_record.stock < v_qty THEN
            RAISE EXCEPTION 'Insufficient stock for % (Requested: %, Available: %)',
                v_product_record.name, v_qty, v_product_record.stock;
        END IF;

        IF v_product_record.sale_price IS NOT NULL AND v_product_record.sale_price > 0 THEN
            v_actual_item_price := v_product_record.sale_price;
        ELSE
            v_actual_item_price := v_product_record.price;
        END IF;

        v_computed_subtotal := v_computed_subtotal + (v_actual_item_price * v_qty);
    END LOOP;

    -- Validate coupon and compute discount on the server.
    IF NULLIF(trim(p_coupon_code), '') IS NOT NULL THEN
        SELECT * INTO v_coupon FROM public.coupons
        WHERE upper(code) = upper(trim(p_coupon_code)) AND is_active = TRUE
          AND (starts_at IS NULL OR starts_at <= NOW())
          AND (ends_at IS NULL OR ends_at >= NOW()) FOR SHARE;
        IF NOT FOUND THEN RAISE EXCEPTION 'Coupon is invalid, inactive, or expired'; END IF;
        IF v_computed_subtotal < COALESCE(v_coupon.min_order_value, 0) THEN
            RAISE EXCEPTION 'Minimum order value for this coupon is %', COALESCE(v_coupon.min_order_value, 0);
        END IF;
        IF COALESCE(v_coupon.apply_to_all_products, TRUE) THEN
            v_eligible_subtotal := v_computed_subtotal;
        ELSE
            SELECT COALESCE(SUM((CASE WHEN p.sale_price IS NOT NULL AND p.sale_price > 0 THEN p.sale_price ELSE p.price END) * (ci.value->>'quantity')::INTEGER), 0)
            INTO v_eligible_subtotal
            FROM jsonb_array_elements(p_items) AS ci(value)
            JOIN public.products p ON p.id = (ci.value->>'product_id')::UUID
            JOIN public.coupon_products cp ON cp.product_id = p.id AND cp.coupon_id = v_coupon.id;
        END IF;
        IF v_eligible_subtotal <= 0 THEN RAISE EXCEPTION 'This coupon does not apply to products in your cart'; END IF;
        IF v_coupon.discount_type = 'percentage' THEN
            v_computed_discount := v_eligible_subtotal * v_coupon.discount_value / 100;
        ELSE
            v_computed_discount := LEAST(v_coupon.discount_value, v_eligible_subtotal);
        END IF;
        IF v_coupon.max_discount_amount IS NOT NULL THEN
            v_computed_discount := LEAST(v_computed_discount, v_coupon.max_discount_amount);
        END IF;
        v_computed_discount := LEAST(v_computed_discount, v_eligible_subtotal);
    END IF;

    -- Compute shipping and total server-side
    IF v_computed_subtotal >= v_free_shipping_threshold THEN
        v_computed_shipping := 0;
    ELSE
        v_computed_shipping := v_standard_shipping_fee;
    END IF;

    v_computed_total := v_computed_subtotal + v_computed_shipping - v_computed_discount;

    -- 4. Create order snapshot with prepaid-only default states
    INSERT INTO public.orders (
        profile_id, customer_name, customer_phone, customer_email,
        shipping_address, shipping_city, shipping_state, shipping_pincode,
        status, payment_status,
        subtotal, shipping_fee, discount, total_amount
    )
    VALUES (
        p_profile_id, trim(p_customer_name), trim(p_customer_phone), trim(p_customer_email),
        trim(p_shipping_address), trim(p_shipping_city), trim(p_shipping_state), trim(p_shipping_pincode),
        'pending', 'unpaid',
        v_computed_subtotal, v_computed_shipping, v_computed_discount, v_computed_total
    ) RETURNING id INTO new_order_id;

    -- 5. Decrement stock and insert order items with customization notes
    FOR item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        v_product_id := (item.value->>'product_id')::UUID;
        v_qty := (item.value->>'quantity')::INTEGER;
        v_notes := NULLIF(trim(item.value->>'customization_notes'), '');

        -- Re-fetch locked row
        SELECT * INTO v_product_record
        FROM public.products
        WHERE id = v_product_id;

        IF v_product_record.sale_price IS NOT NULL AND v_product_record.sale_price > 0 THEN
            v_actual_item_price := v_product_record.sale_price;
        ELSE
            v_actual_item_price := v_product_record.price;
        END IF;

        -- Safely decrement stock
        UPDATE public.products
        SET stock = stock - v_qty
        WHERE id = v_product_id;

        -- Insert order item with historical price and customization notes preserved
        INSERT INTO public.order_items (
            order_id, product_id, product_name, product_sku,
            price_at_time, quantity, customization_notes
        ) VALUES (
            new_order_id, v_product_id, v_product_record.name, v_product_record.sku,
            v_actual_item_price, v_qty, v_notes
        );
    END LOOP;

    RETURN new_order_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.process_checkout(UUID,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,NUMERIC,NUMERIC,NUMERIC,NUMERIC,JSONB,TEXT) TO authenticated;