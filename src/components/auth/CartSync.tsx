import { useEffect } from 'react';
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
 * Keeps the signed-in customer's cart in Supabase and broadcasts changes
 * across browsers/devices through Supabase Realtime.
 */
export default function CartSync() {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const authLoading = useAuthStore((state) => state.isLoading);

  useEffect(() => {
    if (authLoading) return;

    if (!userId) {
      useCartStore.getState().replaceItems([]);
      return;
    }

    let active = true;
    let ready = false;
    let initialized = false;
    let applyingRemote = false;
    let pendingRemoteItems: CartItem[] | null = null;
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    let unsubscribeStore: (() => void) | undefined;

    const save = async () => {
      if (!active || !ready) return;
      const items = validItems(useCartStore.getState().items);
      const { error } = await supabase
        .from('customer_carts')
        .upsert(
          { profile_id: userId, items, updated_at: new Date().toISOString() },
          { onConflict: 'profile_id' }
        );
      if (error) console.error('Could not sync account cart:', error);
    };

    const applyRemoteItems = (items: CartItem[]) => {
      if (!active) return;
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = undefined;
      }
      applyingRemote = true;
      useCartStore.getState().replaceItems(items);
      applyingRemote = false;
    };

    const initialize = async () => {
      if (initialized || !active) return;
      initialized = true;

      const { data, error } = await supabase
        .from('customer_carts')
        .select('items')
        .eq('profile_id', userId)
        .maybeSingle();

      if (!active) return;
      if (error) {
        initialized = false;
        console.error('Could not load account cart:', error);
        return;
      }

      const localItems = validItems(useCartStore.getState().items);
      const remoteItems = validItems(data?.items);

      // A realtime event received during the initial read is newer than that
      // read. Otherwise, an existing server cart is authoritative: merging a
      // stale local snapshot here could resurrect items removed on another device.
      const nextItems = pendingRemoteItems ?? (data ? remoteItems : localItems);
      pendingRemoteItems = null;
      applyRemoteItems(nextItems);
      ready = true;

      unsubscribeStore = useCartStore.subscribe((state, previous) => {
        if (!ready || applyingRemote || state.items === previous.items) return;
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(() => { void save(); }, 350);
      });

      // Create the server row for first-time customers or persist their initial
      // local cart. Existing remote carts are re-saved only to normalize data.
      await save();
    };

    const channel = supabase
      .channel(`customer-cart-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'customer_carts',
          filter: `profile_id=eq.${userId}`,
        },
        (payload) => {
          const nextItems = payload.eventType === 'DELETE'
            ? []
            : validItems((payload.new as { items?: unknown } | null)?.items);

          if (!ready) {
            pendingRemoteItems = nextItems;
            return;
          }
          applyRemoteItems(nextItems);
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void initialize();
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('Realtime cart subscription failed:', status);
        }
      });

    return () => {
      active = false;
      ready = false;
      if (saveTimer) clearTimeout(saveTimer);
      unsubscribeStore?.();
      void supabase.removeChannel(channel);
    };
  }, [userId, authLoading]);

  return null;
}
