import { useEffect, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../hooks/useAuth';
import { useCartStore, type CartItem } from '../../hooks/useCartStore';

function validItems(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is CartItem =>
    !!item &&
    typeof item.id === 'string' &&
    !!item.product &&
    typeof item.product.id === 'string' &&
    typeof item.product.name === 'string' &&
    Number.isFinite(Number(item.quantity)) &&
    Number(item.quantity) > 0
  ).map((item) => ({
    ...item,
    quantity: Math.max(1, Math.floor(Number(item.quantity))),
    customization: typeof item.customization === 'string'
      ? item.customization.slice(0, 500)
      : undefined,
  }));
}

function mergeCartItems(remoteItems: CartItem[], localItems: CartItem[]): CartItem[] {
  const merged = [...remoteItems];
  for (const local of localItems) {
    // The same persisted line ID means this is the same cart line, not a second add.
    if (merged.some((item) => item.id === local.id)) continue;
    const matchIndex = merged.findIndex((item) =>
      item.product.id === local.product.id &&
      (item.customization || '') === (local.customization || '')
    );
    if (matchIndex === -1) {
      merged.push(local);
      continue;
    }
    const existing = merged[matchIndex];
    const stock = Math.max(0, Math.floor(Number(existing.product.stock) || 0));
    merged[matchIndex] = {
      ...existing,
      quantity: Math.min(
        stock > 0 ? stock : Math.max(existing.quantity, local.quantity),
        existing.quantity + local.quantity
      ),
    };
  }
  return merged;
}

/**
 * Keeps the signed-in customer's cart in Supabase so it follows their account
 * across browsers and devices. Product snapshots are refreshed by CartPage.
 */
export default function CartSync() {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const authLoading = useAuthStore((state) => state.isLoading);
  const previousUserId = useRef<string | null>(null);

  useEffect(() => {
    if (authLoading) return;

    if (!userId) {
      previousUserId.current = null;
      useCartStore.getState().replaceItems([]);
      return;
    }

    // Do not carry one signed-in account's local cart into another account.
    if (previousUserId.current && previousUserId.current !== userId) {
      useCartStore.getState().replaceItems([]);
    }
    previousUserId.current = userId;

    let active = true;
    let ready = false;
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    let unsubscribe: (() => void) | undefined;

    const initialize = async () => {
      const { data, error } = await supabase
        .from('customer_carts')
        .select('items')
        .eq('profile_id', userId)
        .maybeSingle();

      if (!active) return;
      if (error) {
        console.error('Could not load account cart:', error);
        return;
      }

      const localItems = validItems(useCartStore.getState().items);
      const remoteItems = validItems(data?.items);
      const nextItems = data
        ? mergeCartItems(remoteItems, localItems)
        : localItems;

      useCartStore.getState().replaceItems(nextItems);
      ready = true;

      const save = async () => {
        const items = validItems(useCartStore.getState().items);
        const { error: saveError } = await supabase
          .from('customer_carts')
          .upsert(
            { profile_id: userId, items, updated_at: new Date().toISOString() },
            { onConflict: 'profile_id' }
          );
        if (saveError) console.error('Could not sync account cart:', saveError);
      };

      unsubscribe = useCartStore.subscribe((state, previous) => {
        if (!ready || state.items === previous.items) return;
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(() => { void save(); }, 450);
      });

      // Persist a merged local/remote cart immediately after initialization.
      await save();
    };

    void initialize();

    return () => {
      active = false;
      ready = false;
      if (saveTimer) clearTimeout(saveTimer);
      unsubscribe?.();
    };
  }, [userId, authLoading]);

  return null;
}
