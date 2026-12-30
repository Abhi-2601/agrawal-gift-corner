import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, Minus, Plus, ShieldCheck, ShoppingBag, Truck, X, Tag } from 'lucide-react';
import { useCartStore } from '../hooks/useCartStore';
import { useShippingSettings } from '../hooks/useShippingSettings';
import { getCartShipping, getEffectivePrice } from '../lib/catalog';
import { formatCurrency } from '../lib/utils';
import { supabase } from '../lib/supabase';
import { toCartProduct } from '../lib/catalog';
import type { CatalogProduct } from '../lib/types';

export default function CartPage() {
  const { items, updateQuantity, removeItem, clearCart, getSubtotal, getTotalItems, getTotalSavings } = useCartStore();
  const { fee, threshold, loading: shippingLoading } = useShippingSettings();
  const [confirmClear, setConfirmClear] = useState(false);
  const subtotal = getSubtotal();
  const savings = getTotalSavings();
  const shipping = getCartShipping(items, fee, threshold, subtotal);
  const total = subtotal + shipping;
  const remaining = Math.max(0, threshold - subtotal);
  const progress = threshold > 0 ? Math.min(100, subtotal / threshold * 100) : 100;
  const count = getTotalItems();
  const cartProductIds = items.map((item) => item.product.id).sort().join(',');
  const canCheckout = items.every((item) => Number(item.product.stock) >= item.quantity && Number(item.product.stock) > 0);
  useEffect(() => {
    let active = true;
    const ids = cartProductIds ? cartProductIds.split(',') : [];
    if (!ids.length) return () => { active = false; };
    supabase.from('products').select('*, product_media(*)').in('id', ids).then(({ data, error }) => {
      if (!active || error) return;
      const freshProducts = new Map((data || []).map((product) => [product.id, toCartProduct(product as unknown as CatalogProduct)]));
      useCartStore.getState().items.forEach((item) => {
        const freshProduct = freshProducts.get(item.product.id);
        useCartStore.getState().updateProduct(item.id, freshProduct || { ...item.product, stock: 0 });
      });
    });
    return () => { active = false; };
  }, [cartProductIds]);

  if (!items.length) return (
    <div className="bg-ivory"><div className="container-page py-16 sm:py-24">
      <div className="mx-auto max-w-xl rounded-2xl border border-subtle-border bg-white px-6 py-12 text-center shadow-sm sm:px-10">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-blush text-burgundy"><ShoppingBag size={34} /></span>
        <p className="eyebrow mt-6">Your next favourite gift is waiting</p>
        <h1 className="mt-2 font-playfair text-3xl font-bold text-ink">Your cart is empty</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-secondary-text">Explore thoughtful hampers, fresh bouquets and personalized keepsakes made to make every occasion special.</p>
        <Link to="/products" className="btn-primary mt-7">Start shopping <ArrowRight size={16} /></Link>
      </div>
    </div></div>
  );

  return <div className="min-h-screen bg-ivory pb-24 lg:pb-12">
    <div className="container-page py-6 sm:py-9">
      <nav className="flex items-center gap-2 text-xs font-medium text-secondary-text" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-burgundy">Home</Link><ChevronRight size={13} /><span className="text-ink">Shopping cart</span>
      </nav>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
        <div><p className="eyebrow">One step closer to something special</p><h1 className="mt-1 font-playfair text-3xl font-bold text-ink sm:text-4xl">Shopping cart</h1><p className="mt-2 text-sm text-secondary-text">{count} {count === 1 ? 'item' : 'items'} in your cart</p></div>
        <div className="hidden items-center gap-2 text-xs font-semibold text-emerald-700 sm:flex"><ShieldCheck size={17} /> Safe and secure checkout</div>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] xl:gap-8">
        <section aria-label="Cart items" className="min-w-0">
          <div className="mb-3 flex items-center justify-between rounded-xl border border-subtle-border bg-white px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink"><ShoppingBag size={17} className="text-burgundy" /> Cart items ({items.length})</div>
            {!confirmClear ? <button type="button" onClick={() => setConfirmClear(true)} className="text-xs font-semibold text-secondary-text hover:text-red-700">Clear cart</button> :
              <div className="flex items-center gap-2 text-xs"><span className="text-secondary-text">Remove all?</span><button type="button" onClick={() => { clearCart(); setConfirmClear(false); }} className="font-bold text-red-700">Yes</button><button type="button" onClick={() => setConfirmClear(false)} className="font-semibold text-ink">Cancel</button></div>}
          </div>

          {!canCheckout && <div role="alert" className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Some items are no longer available in the selected quantity. Update the quantity or remove unavailable items to continue.</div>}
          <div className="space-y-3">
            {items.map(item => {
              const price = getEffectivePrice(item.product);
              const original = Math.max(0, Number(item.product.price) || 0);
              const stock = Math.max(0, Math.floor(Number(item.product.stock) || 0));
              const lineSavings = Math.max(0, original - price) * item.quantity;
              return <article key={item.id} className="overflow-hidden rounded-xl border border-subtle-border bg-white shadow-[0_1px_2px_rgba(43,26,23,0.03)]">
                <div className="flex gap-3 p-3 sm:gap-5 sm:p-5">
                  <Link to={`/product/${item.product.id}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-sand sm:h-32 sm:w-32"><img src={item.product.image} alt={item.product.name} className="h-full w-full object-cover" /></Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0"><Link to={`/product/${item.product.id}`} className="line-clamp-2 font-semibold leading-snug text-ink hover:text-burgundy sm:text-base">{item.product.name}</Link>
                        {item.product.sku && <p className="mt-1 text-[0.68rem] text-secondary-text">SKU: {item.product.sku}</p>}{item.product.size_value != null && <p className="mt-1 text-[0.68rem] text-secondary-text">Size: {item.product.size_value} {item.product.size_unit || 'piece'}</p>}
                        <p className={`mt-1 text-[0.68rem] font-semibold ${stock ? 'text-emerald-700' : 'text-red-700'}`}>{stock ? (stock <= 5 ? `Only ${stock} left in stock` : 'In stock') : 'Currently unavailable'}</p>
                      </div>
                      <button type="button" onClick={() => removeItem(item.id)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-secondary-text hover:bg-red-50 hover:text-red-700" aria-label={`Remove ${item.product.name}`}><X size={17} /></button>
                    </div>
                    <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1"><span className="font-playfair text-lg font-bold text-burgundy">{formatCurrency(price)}</span>
                      {price < original && <><span className="text-xs text-secondary-text line-through">{formatCurrency(original)}</span><span className="text-[0.68rem] font-semibold text-emerald-700">Save {formatCurrency(original - price)}</span></>}
                    </div>
                    {item.customization && <div className="mt-2 rounded-lg bg-[#FBF6F2] px-3 py-2 text-xs leading-relaxed text-ink/75"><span className="font-semibold text-burgundy">Personalization: </span>{item.customization}</div>}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="inline-flex h-9 items-center rounded-lg border border-subtle-border">
                        <button type="button" onClick={() => updateQuantity(item.id, item.quantity - 1)} className="grid h-8 w-8 place-items-center text-ink hover:bg-blush/60" aria-label="Decrease quantity"><Minus size={13} /></button>
                        <span className="w-9 text-center text-sm font-semibold tabular-nums text-ink" aria-live="polite">{item.quantity}</span>
                        <button type="button" onClick={() => updateQuantity(item.id, item.quantity + 1)} disabled={item.quantity >= stock || stock === 0} className="grid h-8 w-8 place-items-center text-ink hover:bg-blush/60 disabled:cursor-not-allowed disabled:opacity-30" aria-label="Increase quantity"><Plus size={13} /></button>
                      </div>
                      <div className="text-right"><p className="text-[0.65rem] text-secondary-text">Item total</p><p className="font-semibold text-ink">{formatCurrency(price * item.quantity)}</p></div>
                    </div>
                    {lineSavings > 0 && <p className="mt-2 text-[0.68rem] font-medium text-emerald-700">You save {formatCurrency(lineSavings)} on this item</p>}
                  </div>
                </div>
              </article>;
            })}
          </div>
          <Link to="/products" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-burgundy hover:underline"><ArrowRight size={15} className="rotate-180" /> Continue shopping</Link>
          <div className="mt-6 grid gap-3 rounded-xl border border-subtle-border bg-white p-4 sm:grid-cols-2 sm:p-5">
            <div className="flex items-start gap-3"><Truck size={19} className="mt-0.5 shrink-0 text-burgundy" /><div><p className="text-sm font-semibold text-ink">Delivery updates</p><p className="mt-1 text-xs leading-relaxed text-secondary-text">Our team confirms your order and delivery details personally.</p></div></div>
            <div className="flex items-start gap-3"><ShieldCheck size={19} className="mt-0.5 shrink-0 text-burgundy" /><div><p className="text-sm font-semibold text-ink">Personalized with care</p><p className="mt-1 text-xs leading-relaxed text-secondary-text">We verify names, dates and custom notes before preparing your gift.</p></div></div>
          </div>
        </section>

        <aside className="h-fit rounded-xl border border-subtle-border bg-white p-4 shadow-[0_2px_10px_rgba(43,26,23,0.04)] sm:p-5 lg:sticky lg:top-28">
          <h2 className="font-playfair text-xl font-bold text-ink">Price details</h2>
          <div className="mt-4 rounded-lg bg-[#FBF6F2] p-3">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-ink"><span className="flex items-center gap-2"><Truck size={15} className="text-burgundy" /> Delivery offer</span>{remaining > 0 ? <span>{formatCurrency(remaining)} to go</span> : <span className="text-emerald-700">Unlocked</span>}</div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-burgundy/10"><div className="h-full rounded-full bg-burgundy transition-all duration-300" style={{ width: `${progress}%` }} /></div>
            <p className="mt-2 text-[0.68rem] text-secondary-text">{remaining > 0 ? `Add ${formatCurrency(remaining)} more to get free delivery.` : 'Your order qualifies for free delivery.'}</p>
          </div>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-3 text-secondary-text"><span>Price ({count} items)</span><span className="font-medium text-ink">{formatCurrency(subtotal + savings)}</span></div>
            {savings > 0 && <div className="flex justify-between gap-3 text-emerald-700"><span>Product discounts</span><span>−{formatCurrency(savings)}</span></div>}
            <div className="flex justify-between gap-3 text-secondary-text"><span>Delivery charge</span><span className="font-medium text-ink">{shippingLoading ? 'Calculating…' : shipping === 0 ? <span className="text-emerald-700">FREE</span> : formatCurrency(shipping)}</span></div>
            <div className="border-t border-dashed border-subtle-border pt-3"><div className="flex justify-between gap-3 text-base font-bold text-ink"><span>Total amount</span><span className="font-playfair text-xl text-burgundy">{formatCurrency(total)}</span></div>
              {savings > 0 && <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700"><Tag size={13} /> You save {formatCurrency(savings)} on this order</p>}
            </div>
          </div>
          {canCheckout ? <Link to="/checkout" className="btn-primary mt-5 hidden w-full py-3 lg:flex">Proceed to checkout <ArrowRight size={16} /></Link> : <button type="button" disabled className="btn-primary mt-5 hidden w-full py-3 lg:flex">Resolve stock issues to continue</button>}
          <p className="mt-3 hidden items-center justify-center gap-1.5 text-[0.68rem] text-secondary-text lg:flex"><ShieldCheck size={13} /> Safe and secure checkout</p>
          <p className="mt-4 border-t border-subtle-border pt-3 text-[0.68rem] leading-relaxed text-secondary-text">Final stock and prices are verified again when you place your order. Coupon codes can be applied at checkout.</p>
        </aside>
      </div>
    </div>
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-subtle-border bg-white/95 p-3 shadow-[0_-4px_16px_rgba(43,26,23,0.08)] backdrop-blur lg:hidden safe-bottom">
      <div className="container-page flex items-center justify-between gap-3"><div className="min-w-0"><p className="text-[0.65rem] text-secondary-text">Total amount</p><p className="font-playfair text-xl font-bold text-burgundy">{formatCurrency(total)}</p></div>{canCheckout ? <Link to="/checkout" className="btn-primary min-w-[58%] py-3">Continue <ArrowRight size={16} /></Link> : <button type="button" disabled className="btn-primary min-w-[58%] py-3">Update cart first</button>}</div>
    </div>
  </div>;
}
