import { useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../hooks/useAuth';
import { useCartStore, type CartItem } from '../../hooks/useCartStore';

function validItems(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is CartItem =>
    !!item && typeof item.id === 'string' && !!item.product &&
    typeof item.product.id === 'string' && typeof item.product.name === 'string' &&
    Number.isFinite(Number(item.quantity)) && Number(item.quantity) > 0
  ).map((item) => ({
    ...item,
    quantity: Math.max(1, Math.floor(Number(item.quantity))),
    customization: typeof item.customization === 'string' ? item.customization.slice(0, 500) : undefined,
  }));
}

/**
 * Syncs account cart changes through Realtime, with a lightweight database
 * polling fallback in case a browser misses a Realtime event.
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
    let saving = false;
    let lastRemoteUpdatedAt = 0;
    let pendingRemote: { items: CartItem[]; updatedAt: number } | null = null;
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    let pollTimer: ReturnType<typeof setInterval> | undefined;
    let unsubscribeStore: (() => void) | undefined;

    const applyRemote = (items: CartItem[], updatedAt: number) => {
      if (!active || updatedAt < lastRemoteUpdatedAt) return;
      lastRemoteUpdatedAt = updatedAt;
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = undefined;
      }
      applyingRemote = true;
      useCartStore.getState().replaceItems(items);
      applyingRemote = false;
    };

    const save = async () => {
      if (!active || !ready) return;
      if (saving) {
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
          saveTimer = undefined;
          void save();
        }, 300);
        return;
      }
      saving = true;
      const updatedAt = Date.now();
      const items = validItems(useCartStore.getState().items);
      const { error } = await supabase.from('customer_carts').upsert(
        { profile_id: userId, items, updated_at: new Date(updatedAt).toISOString() },
        { onConflict: 'profile_id' }
      );
      saving = false;
      if (error) {
        console.error('Could not sync account cart:', error);
        return;
      }
      lastRemoteUpdatedAt = Math.max(lastRemoteUpdatedAt, updatedAt);
    };

    const pollRemote = async () => {
      if (!active || !ready || saving || saveTimer) return;
      const { data, error } = await supabase
        .from('customer_carts')
        .select('items, updated_at')
        .eq('profile_id', userId)
        .maybeSingle();
      if (!active || error || !data) {
        if (error) console.error('Could not refresh account cart:', error);
        return;
      }
      const updatedAt = Date.parse(data.updated_at || '') || 0;
      if (updatedAt > lastRemoteUpdatedAt) {
        applyRemote(validItems(data.items), updatedAt);
      }
    };

    const initialize = async () => {
      if (initialized || !active) return;
      initialized = true;
      const { data, error } = await supabase
        .from('customer_carts')
        .select('items, updated_at')
        .eq('profile_id', userId)
        .maybeSingle();

      if (!active) return;
      if (error) {
        initialized = false;
        console.error('Could not load account cart:', error);
        return;
      }

      const serverItems = validItems(data?.items);
      const serverUpdatedAt = Date.parse(data?.updated_at || '') || 0;
      const pending = pendingRemote;
      pendingRemote = null;
      if (pending && pending.updatedAt >= serverUpdatedAt) {
        applyRemote(pending.items, pending.updatedAt);
      } else if (data) {
        applyRemote(serverItems, serverUpdatedAt);
      } else {
        ready = true;
        await save();
      }
      ready = true;

      unsubscribeStore = useCartStore.subscribe((state, previous) => {
        if (!ready || applyingRemote || state.items === previous.items) return;
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
          saveTimer = undefined;
          void save();
        }, 300);
      });

      // Realtime is the fast path; polling recovers missed events or a
      // temporarily disconnected channel without requiring a page refresh.
      pollTimer = setInterval(() => { void pollRemote(); }, 2500);
    };

    const channel = supabase.channel(`customer-cart-${userId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'customer_carts',
        filter: `profile_id=eq.${userId}`,
      }, (payload) => {
        const row = payload.new as { items?: unknown; updated_at?: string } | null;
        const updatedAt = Date.parse(row?.updated_at || '') || Date.now();
        const items = payload.eventType === 'DELETE' ? [] : validItems(row?.items);
        if (!ready) {
          pendingRemote = { items, updatedAt };
          return;
        }
        applyRemote(items, updatedAt);
      })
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
      if (pollTimer) clearInterval(pollTimer);
      unsubscribeStore?.();
      void supabase.removeChannel(channel);
    };
  }, [userId, authLoading]);

  return null;
}
