-- Optional product size and per-unit shipping configuration.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS size_value NUMERIC,
  ADD COLUMN IF NOT EXISTS size_unit TEXT,
  ADD COLUMN IF NOT EXISTS shipping_fee NUMERIC;

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_size_value_positive,
  ADD CONSTRAINT products_size_value_positive CHECK (size_value IS NULL OR size_value > 0),
  DROP CONSTRAINT IF EXISTS products_shipping_fee_nonnegative,
  ADD CONSTRAINT products_shipping_fee_nonnegative CHECK (shipping_fee IS NULL OR shipping_fee >= 0);

-- Harden checkout stock validation for multiple customization lines of the same product.
-- A product may appear more than once in the cart when its personalization differs.
CREATE OR REPLACE FUNCTION public.process_checkout(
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
    v_product_shipping NUMERIC := 0;
    v_has_default_shipping BOOLEAN := FALSE;
    v_computed_total NUMERIC := 0;
    v_free_shipping_threshold NUMERIC := 1000;
    v_standard_shipping_fee NUMERIC := 50;
    v_setting_row RECORD;
    v_coupon RECORD;
    v_eligible_subtotal NUMERIC := 0;
    v_computed_discount NUMERIC := 0;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required to place an order';
    END IF;
    IF auth.uid() <> p_profile_id AND NOT public.is_admin() THEN
        RAISE EXCEPTION 'Unauthorized: profile ID does not match authenticated user';
    END IF;

    IF p_customer_name IS NULL OR length(trim(p_customer_name)) = 0
       OR p_customer_phone IS NULL OR length(trim(p_customer_phone)) = 0
       OR p_shipping_address IS NULL OR length(trim(p_shipping_address)) = 0
       OR p_shipping_city IS NULL OR length(trim(p_shipping_city)) = 0
       OR p_shipping_state IS NULL OR length(trim(p_shipping_state)) = 0
       OR p_shipping_pincode IS NULL OR length(trim(p_shipping_pincode)) = 0 THEN
        RAISE EXCEPTION 'Please provide all required customer and delivery details';
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'Cart is empty. Order must contain at least one item';
    END IF;

    -- Validate each line before aggregating quantities by product.
    FOR item IN SELECT value FROM jsonb_array_elements(p_items) AS line(value)
    LOOP
        IF item.value->>'product_id' IS NULL
           OR item.value->>'quantity' IS NULL
           OR (item.value->>'quantity') !~ '^[0-9]+$'
           OR (item.value->>'quantity')::INTEGER < 1 THEN
            RAISE EXCEPTION 'Cart contains an invalid product or quantity';
        END IF;
        IF COALESCE(length(item.value->>'customization_notes'), 0) > 500 THEN
            RAISE EXCEPTION 'Personalization notes cannot exceed 500 characters';
        END IF;
    END LOOP;

    SELECT * INTO v_setting_row FROM public.website_settings WHERE key = 'shipping_fee';
    IF FOUND AND v_setting_row.value IS NOT NULL THEN
        v_standard_shipping_fee := (v_setting_row.value #>> '{}')::NUMERIC;
    END IF;
    SELECT * INTO v_setting_row FROM public.website_settings WHERE key = 'shipping_threshold';
    IF FOUND AND v_setting_row.value IS NOT NULL THEN
        v_free_shipping_threshold := (v_setting_row.value #>> '{}')::NUMERIC;
    END IF;

    -- Lock each distinct product once and validate the combined quantity across all cart lines.
    FOR item IN
        SELECT (value->>'product_id')::UUID AS product_id,
               SUM((value->>'quantity')::INTEGER)::INTEGER AS total_quantity
        FROM jsonb_array_elements(p_items) AS line(value)
        GROUP BY (value->>'product_id')::UUID
        ORDER BY (value->>'product_id')::UUID
    LOOP
        v_product_id := item.product_id;
        v_qty := item.total_quantity;

        SELECT * INTO v_product_record
        FROM public.products
        WHERE id = v_product_id AND is_active = TRUE
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Product % is not available or inactive', v_product_id;
        END IF;
        IF v_product_record.stock < v_qty THEN
            RAISE EXCEPTION 'Insufficient stock for % (Requested: %, Available: %)',
                v_product_record.name, v_qty, v_product_record.stock;
        END IF;
    END LOOP;

    -- Compute current prices from the database; only a genuine lower sale price is valid.
    SELECT COALESCE(SUM(
        (CASE WHEN p.sale_price IS NOT NULL AND p.sale_price > 0 AND p.sale_price < p.price
              THEN p.sale_price ELSE p.price END) * (line.value->>'quantity')::INTEGER
    ), 0)
    INTO v_computed_subtotal
    FROM jsonb_array_elements(p_items) AS line(value)
    JOIN public.products p ON p.id = (line.value->>'product_id')::UUID
    WHERE p.is_active = TRUE;

    IF NULLIF(trim(p_coupon_code), '') IS NOT NULL THEN
        SELECT * INTO v_coupon FROM public.coupons
        WHERE upper(code) = upper(trim(p_coupon_code)) AND is_active = TRUE
          AND (starts_at IS NULL OR starts_at <= NOW())
          AND (ends_at IS NULL OR ends_at >= NOW())
        FOR SHARE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Coupon is invalid, inactive, or expired';
        END IF;
        IF v_computed_subtotal < COALESCE(v_coupon.min_order_value, 0) THEN
            RAISE EXCEPTION 'Minimum order value for this coupon is %', COALESCE(v_coupon.min_order_value, 0);
        END IF;

        IF COALESCE(v_coupon.apply_to_all_products, TRUE) THEN
            v_eligible_subtotal := v_computed_subtotal;
        ELSE
            SELECT COALESCE(SUM(
                (CASE WHEN p.sale_price IS NOT NULL AND p.sale_price > 0 AND p.sale_price < p.price
                      THEN p.sale_price ELSE p.price END) * (line.value->>'quantity')::INTEGER
            ), 0)
            INTO v_eligible_subtotal
            FROM jsonb_array_elements(p_items) AS line(value)
            JOIN public.products p ON p.id = (line.value->>'product_id')::UUID
            JOIN public.coupon_products cp ON cp.product_id = p.id AND cp.coupon_id = v_coupon.id;
        END IF;

        IF v_eligible_subtotal <= 0 THEN
            RAISE EXCEPTION 'This coupon does not apply to products in your cart';
        END IF;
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

    -- Product shipping is configured as a fee per product unit (piece/kg/g/etc.).
    -- Products without a custom fee continue to use the existing order-level shipping rule.
    SELECT COALESCE(SUM(
        CASE WHEN p.shipping_fee IS NOT NULL
             THEN p.shipping_fee * COALESCE(p.size_value, 1) * (line.value->>'quantity')::INTEGER
             ELSE 0 END
    ), 0),
    COALESCE(BOOL_OR(p.shipping_fee IS NULL), FALSE)
    INTO v_product_shipping, v_has_default_shipping
    FROM jsonb_array_elements(p_items) AS line(value)
    JOIN public.products p ON p.id = (line.value->>'product_id')::UUID
    WHERE p.is_active = TRUE;

    v_computed_shipping := v_product_shipping +
        CASE WHEN v_has_default_shipping AND v_computed_subtotal < v_free_shipping_threshold
             THEN v_standard_shipping_fee ELSE 0 END;
    v_computed_total := v_computed_subtotal + v_computed_shipping - v_computed_discount;

    INSERT INTO public.orders (
        profile_id, customer_name, customer_phone, customer_email,
        shipping_address, shipping_city, shipping_state, shipping_pincode,
        status, payment_status, subtotal, shipping_fee, discount, total_amount
    ) VALUES (
        p_profile_id, trim(p_customer_name), trim(p_customer_phone), NULLIF(trim(p_customer_email), ''),
        trim(p_shipping_address), trim(p_shipping_city), trim(p_shipping_state), trim(p_shipping_pincode),
        'pending', 'unpaid', v_computed_subtotal, v_computed_shipping, v_computed_discount, v_computed_total
    ) RETURNING id INTO new_order_id;

    -- Keep separate customized lines in order_items, but decrement each product's stock per line.
    -- The aggregate stock check above guarantees the combined decrements cannot oversell.
    FOR item IN SELECT value FROM jsonb_array_elements(p_items) AS line(value)
    LOOP
        v_product_id := (item.value->>'product_id')::UUID;
        v_qty := (item.value->>'quantity')::INTEGER;
        v_notes := NULLIF(trim(item.value->>'customization_notes'), '');

        SELECT * INTO v_product_record FROM public.products WHERE id = v_product_id;
        v_actual_item_price := CASE
            WHEN v_product_record.sale_price IS NOT NULL
                 AND v_product_record.sale_price > 0
                 AND v_product_record.sale_price < v_product_record.price
            THEN v_product_record.sale_price
            ELSE v_product_record.price
        END;

        UPDATE public.products SET stock = stock - v_qty WHERE id = v_product_id;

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
