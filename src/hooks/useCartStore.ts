import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Product } from '../lib/types';
import { getEffectivePrice } from '../lib/catalog';
import toast from 'react-hot-toast';

export interface CartItem {
  id: string;
  product: Product;
  quantity: number;
  customization?: string;
}

interface CartState {
  items: CartItem[];
  addItem: (product: Product, quantity: number, customization?: string) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  updateCustomization: (id: string, customization: string) => void;
  updateProduct: (id: string, product: Product) => void;
  replaceItems: (items: CartItem[]) => void;
  clearCart: () => void;
  getTotalItems: () => number;
  getSubtotal: () => number;
  getTotalSavings: () => number;
}

const safeStock = (stock: number) => Math.max(0, Math.floor(Number(stock) || 0));
const safeQuantity = (quantity: number) => Math.max(1, Math.floor(Number(quantity) || 1));

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (product, quantity, customization) => {
        const stock = safeStock(product.stock);
        const requested = safeQuantity(quantity);
        const note = customization?.trim() || undefined;

        if (note && note.length > 500) {
          toast.error('Personalization cannot exceed 500 characters.');
          return;
        }
        if (stock < 1) {
          toast.error('This product is currently out of stock.');
          return;
        }

        const existing = get().items.find(
          (item) => item.product.id === product.id && (item.customization || '') === (note || '')
        );
        const nextQuantity = Math.min(stock, (existing?.quantity || 0) + requested);

        if (existing && existing.quantity >= stock) {
          toast.error(`Only ${stock} available in stock.`);
          return;
        }

        set((state) => {
          const match = state.items.find((item) =>
            item.product.id === product.id && (item.customization || '') === (note || '')
          );
          if (match) {
            return {
              items: state.items.map((item) =>
                item.id === match.id
                  ? { ...item, product, quantity: nextQuantity }
                  : item
              ),
            };
          }
          return {
            items: [...state.items, {
              id: crypto.randomUUID(),
              product,
              quantity: Math.min(stock, requested),
              customization: note,
            }],
          };
        });

        if (requested + (existing?.quantity || 0) > stock) {
          toast.success(`Added to cart. Quantity adjusted to available stock (${stock}).`);
        } else {
          toast.success(existing ? 'Cart quantity updated.' : 'Added to your cart.');
        }
      },

      removeItem: (id) => {
        set((state) => ({ items: state.items.filter((item) => item.id !== id) }));
        toast.success('Item removed from cart.');
      },

      updateQuantity: (id, quantity) => {
        const requested = Math.floor(Number(quantity));
        if (!Number.isFinite(requested)) return;
        if (requested < 1) {
          get().removeItem(id);
          return;
        }

        const item = get().items.find((entry) => entry.id === id);
        if (!item) return;
        const stock = safeStock(item.product.stock);
        if (stock < 1) {
          toast.error('This product is out of stock. Remove it to continue.');
          return;
        }
        const next = Math.min(requested, stock);
        set((state) => ({
          items: state.items.map((entry) =>
            entry.id === id ? { ...entry, quantity: next } : entry
          ),
        }));
        if (requested > stock) toast.error(`Only ${stock} available in stock.`);
      },

      updateProduct: (id, product) => {
        set((state) => ({
          items: state.items.map((item) => item.id === id
            ? { ...item, product, quantity: Math.min(item.quantity, Math.max(1, safeStock(product.stock))) }
            : item
          ),
        }));
      },

      updateCustomization: (id, customization) => {
        const note = customization.trim();
        if (note.length > 500) {
          toast.error('Personalization cannot exceed 500 characters.');
          return;
        }
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id ? { ...item, customization: note || undefined } : item
          ),
        }));
      },

      replaceItems: (items) => set({ items }),

      clearCart: () => set({ items: [] }),

      getTotalItems: () => get().items.reduce((total, item) => total + safeQuantity(item.quantity), 0),

      getSubtotal: () => get().items.reduce(
        (total, item) => total + getEffectivePrice(item.product) * safeQuantity(item.quantity),
        0
      ),

      getTotalSavings: () => get().items.reduce((total, item) => {
        const original = Math.max(0, Number(item.product.price) || 0);
        return total + Math.max(0, original - getEffectivePrice(item.product)) * safeQuantity(item.quantity);
      }, 0),
    }),
    {
      name: 'agrawal-gift-corner-cart',
      storage: createJSONStorage(() => localStorage),
      version: 2,
      // Sanitize old persisted carts so stale or malformed quantities cannot bypass UI limits.
      merge: (persisted, current) => {
        const saved = persisted as Partial<CartState> | undefined;
        const items = Array.isArray(saved?.items)
          ? saved.items.flatMap((item) => {
              if (!item || !item.id || !item.product?.id) return [];
              const stock = safeStock(item.product.stock);
              return [{
                ...item,
                quantity: Math.min(stock > 0 ? stock : 1, safeQuantity(item.quantity)),
                customization: typeof item.customization === 'string'
                  ? item.customization.slice(0, 500)
                  : undefined,
              }];
            })
          : [];
        return { ...current, ...saved, items };
      },
    }
  )
);
