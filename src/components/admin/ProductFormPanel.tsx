import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ExternalLink, ImagePlus, Loader2, Plus, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../../lib/supabase';
import type { CatalogProduct, Category } from '../../lib/types';
import ImageUpload from './ImageUpload';

interface ProductFormPanelProps {
  open: boolean;
  product: CatalogProduct | null;
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
}

const EMPTY_FORM = {
  name: '',
  sku: '',
  price: '',
  sale_price: '',
  stock: '0',
  size_value: '',
  size_unit: 'piece',
  shipping_fee: '',
  category_id: '',
  description: '',
  is_active: true,
  is_featured: false,
};

export default function ProductFormPanel({ open, product, categories, onClose, onSaved }: ProductFormPanelProps) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [showcaseLinks, setShowcaseLinks] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [availableCoupons, setAvailableCoupons] = useState<Array<{id:string;code:string}>>([]);
  const [selectedCouponIds, setSelectedCouponIds] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setError('');
    void supabase.from('coupons').select('id,code').eq('is_active', true).eq('apply_to_all_products', false).order('code').then(({ data }) => setAvailableCoupons(data || []));
    if (product) {
      void supabase.from('coupon_products').select('coupon_id').eq('product_id', product.id).then(({ data }) => setSelectedCouponIds((data || []).map((row) => row.coupon_id)));
      setForm({
        name: product.name || '',
        sku: product.sku || '',
        price: String(product.price ?? ''),
        sale_price: product.sale_price == null ? '' : String(product.sale_price),
        stock: String(product.stock ?? 0),
        size_value: product.size_value == null ? '' : String(product.size_value),
        size_unit: product.size_unit || 'piece',
        shipping_fee: product.shipping_fee == null ? '' : String(product.shipping_fee),
        category_id: product.category_id || '',
        description: product.description || '',
        is_active: product.is_active !== false,
        is_featured: Boolean(product.is_featured),
      });
      setGalleryImages((product.product_media || []).slice().sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0)).map((media) => media.media_url).filter(Boolean));
      setShowcaseLinks(Array.from(new Set([...(product.showcase_links || []), product.instagram_url || ''].map((url) => url.trim()).filter(Boolean))));
    } else {
      setSelectedCouponIds([]);
      setForm(EMPTY_FORM);
      setGalleryImages([]);
      setShowcaseLinks([]);
    }
  }, [open, product]);

  if (!open) return null;

  const update = (key: keyof typeof EMPTY_FORM, value: string | boolean) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    const price = Number(form.price);
    const salePrice = form.sale_price.trim() === '' ? null : Number(form.sale_price);
    const stock = Number(form.stock);
    const sizeValue = form.size_value.trim() === '' ? null : Number(form.size_value);
    const shippingFee = form.shipping_fee.trim() === '' ? null : Number(form.shipping_fee);

    if (!form.name.trim()) {
      setError('Product name is required.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setError('Enter a valid price.');
      return;
    }
    if (salePrice != null && (!Number.isFinite(salePrice) || salePrice < 0 || salePrice >= price)) {
      setError('Sale price must be a positive number lower than the regular price.');
      return;
    }
    if (sizeValue !== null && (!Number.isFinite(sizeValue) || sizeValue <= 0)) { setError('Size must be greater than zero.'); return; }
    if (shippingFee !== null && (!Number.isFinite(shippingFee) || shippingFee < 0)) { setError('Shipping fee must be zero or greater.'); return; }
    if (!Number.isFinite(stock) || stock < 0) {
      setError('Stock must be zero or greater.');
      return;
    }
    const normalizedShowcaseLinks = Array.from(new Set(
      showcaseLinks.map((url) => url.trim()).filter(Boolean)
    ));
    if (normalizedShowcaseLinks.length > 10) {
      setError('Add up to 10 external photo or video links per product.');
      return;
    }
    for (const url of normalizedShowcaseLinks) {
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'https:') throw new Error();
      } catch {
        setError('Each showcase link must be a valid HTTPS URL.');
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim() || null,
        price,
        sale_price: salePrice,
        stock,
        size_value: sizeValue,
        size_unit: sizeValue === null ? null : form.size_unit,
        shipping_fee: shippingFee,
        category_id: form.category_id || null,
        description: form.description.trim() || null,
        instagram_url: normalizedShowcaseLinks.find((url) => {
          try { return new URL(url).hostname.toLowerCase().endsWith('instagram.com'); } catch { return false; }
        }) || null,
        showcase_links: normalizedShowcaseLinks,
        is_active: form.is_active,
        is_featured: form.is_featured,
      };

      let productId = product?.id;
      if (productId) {
        const { error: updateError } = await supabase.from('products').update(payload).eq('id', productId);
        if (updateError) throw updateError;
      } else {
        const { data, error: insertError } = await supabase.from('products').insert(payload).select('id').single();
        if (insertError) throw insertError;
        productId = data.id;
      }

      if (productId) {
        const { error: clearCouponError } = await supabase.from('coupon_products').delete().eq('product_id', productId);
        if (clearCouponError) throw clearCouponError;
        if (selectedCouponIds.length) {
          const { error: couponError } = await supabase.from('coupon_products').insert(selectedCouponIds.map((coupon_id) => ({ coupon_id, product_id: productId })));
          if (couponError) throw couponError;
        }
        const mediaRows = galleryImages.filter(Boolean).map((media_url, index) => ({
          product_id: productId,
          media_url,
          media_type: 'image',
          is_primary: index === 0,
          sort_order: index,
        }));
        if (mediaRows.length) {
          const { error: insertMediaError } = await supabase.from('product_media').insert(mediaRows);
          if (insertMediaError) throw insertMediaError;
        }
        const oldMediaIds = (product?.product_media || []).map((media) => media.id).filter(Boolean);
        if (oldMediaIds.length) {
          const { error: deleteMediaError } = await supabase.from('product_media').delete().in('id', oldMediaIds);
          if (deleteMediaError) throw deleteMediaError;
        }
      }

      toast.success(product ? 'Product updated' : 'Product created');
      onSaved();
      onClose();
    } catch (saveError: any) {
      setError(saveError?.message || 'Could not save the product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80]">
      <button
        type="button"
        aria-label="Close product form"
        className="absolute inset-0 bg-ink/40 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-[640px] flex-col bg-[#FBF8F5] shadow-2xl">
        <div className="flex items-center justify-between border-b border-subtle-border bg-white px-5 py-4">
          <div>
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-burgundy">Catalog</p>
            <h2 className="font-playfair text-xl font-bold text-ink">{product ? 'Edit product' : 'Add product'}</h2>
          </div>
          <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-lg text-ink/60 hover:bg-blush" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-800" role="alert">
                {error}
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <div><p className="admin-label mb-0">Product image gallery</p><p className="text-[0.65rem] text-secondary-text">Add up to 8 images. The first image is the main product photo.</p></div>
                <button type="button" disabled={galleryImages.length >= 8} onClick={() => setGalleryImages((items) => [...items, ''])} className="btn-secondary shrink-0 text-xs"><ImagePlus size={14} /> Add image</button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {galleryImages.map((url, index) => (
                  <div key={index} className="relative">
                    <ImageUpload value={url} onChange={(next) => setGalleryImages((items) => items.map((item, i) => i === index ? next : item))} bucket="product-images" label={index === 0 ? 'Main image' : `Gallery image ${index + 1}`} aspect="square" />
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                      {index > 0 && <button type="button" onClick={() => setGalleryImages((items) => { const next = [...items]; const [chosen] = next.splice(index, 1); next.unshift(chosen); return next; })} className="text-xs font-semibold text-burgundy hover:underline">Make main image</button>}
                      {galleryImages.length > 1 && <button type="button" onClick={() => setGalleryImages((items) => items.filter((_, i) => i !== index))} className="text-xs font-semibold text-red-700 hover:underline">Remove</button>}
                    </div>
                  </div>
                ))}
                {galleryImages.length === 0 && <div className="col-span-2 rounded-lg border border-dashed border-subtle-border p-4 text-xs text-secondary-text sm:col-span-3">No images yet. Add at least one product photo.</div>}
              </div>
            </div>
            {availableCoupons.length > 0 && <div><label htmlFor="product-coupons" className="admin-label">Coupons for this product</label><select id="product-coupons" multiple value={selectedCouponIds} onChange={(event) => setSelectedCouponIds(Array.from(event.target.selectedOptions, (option) => option.value))} className="admin-input min-h-24">{availableCoupons.map((coupon) => <option key={coupon.id} value={coupon.id}>{coupon.code}</option>)}</select><p className="mt-1 text-[0.65rem] text-secondary-text">Select product-specific coupons. Global coupons are managed from the Coupons section.</p></div>}

            <div>
              <label htmlFor="product-name" className="admin-label">Product name *</label>
              <input id="product-name" value={form.name} onChange={(event) => update('name', event.target.value)} className="admin-input" placeholder="e.g. Royal Anniversary Hamper" />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="product-sku" className="admin-label">SKU</label>
                <input id="product-sku" value={form.sku} onChange={(event) => update('sku', event.target.value)} className="admin-input" placeholder="Optional" />
              </div>
              <div>
                <label htmlFor="product-category" className="admin-label">Category</label>
                <select id="product-category" value={form.category_id} onChange={(event) => update('category_id', event.target.value)} className="admin-input">
                  <option value="">No category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="product-price" className="admin-label">Price (₹) *</label>
                <input id="product-price" type="number" min="0" step="0.01" value={form.price} onChange={(event) => update('price', event.target.value)} className="admin-input" placeholder="0" />
              </div>
              <div>
                <label htmlFor="product-sale" className="admin-label">Sale price (₹)</label>
                <input id="product-sale" type="number" min="0" step="0.01" value={form.sale_price} onChange={(event) => update('sale_price', event.target.value)} className="admin-input" placeholder="Optional" />
              </div>
              <div>
                <label htmlFor="product-stock" className="admin-label">Stock *</label>
                <input id="product-stock" type="number" min="0" step="1" value={form.stock} onChange={(event) => update('stock', event.target.value)} className="admin-input" placeholder="0" />
              </div>
            </div>

            <section className="rounded-xl border border-subtle-border bg-white p-4">
              <p className="admin-label">Product size & shipping (optional)</p>
              <p className="mb-3 text-[0.68rem] text-secondary-text">Size is the quantity of the selected unit in one product. Shipping fee is charged per selected unit.</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div><label htmlFor="product-size-value" className="admin-label">Size / quantity</label><input id="product-size-value" type="number" min="0.001" step="any" value={form.size_value} onChange={(event) => update('size_value', event.target.value)} className="admin-input" placeholder="Optional" /></div>
                <div><label htmlFor="product-size-unit" className="admin-label">Unit</label><select id="product-size-unit" value={form.size_unit} onChange={(event) => update('size_unit', event.target.value)} className="admin-input"><option value="piece">Piece</option><option value="kg">Kilogram (kg)</option><option value="g">Gram (g)</option><option value="litre">Litre</option><option value="ml">Millilitre (ml)</option><option value="dozen">Dozen</option><option value="box">Box</option><option value="pack">Pack</option></select></div>
                <div><label htmlFor="product-shipping-fee" className="admin-label">Shipping ₹ / unit</label><input id="product-shipping-fee" type="number" min="0" step="0.01" value={form.shipping_fee} onChange={(event) => update('shipping_fee', event.target.value)} className="admin-input" placeholder="Optional" /></div>
              </div>
            </section>

            <div>
              <label htmlFor="product-description" className="admin-label">Description</label>
              <textarea id="product-description" rows={5} value={form.description} onChange={(event) => update('description', event.target.value)} className="admin-input resize-y" placeholder="Describe the gift, contents, and personalization options." />
            </div>

            <section className="rounded-xl border border-subtle-border bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="admin-label mb-0">More photos & videos (optional)</p>
                  <p className="mt-1 text-[0.65rem] leading-relaxed text-secondary-text">Add Instagram posts/Reels or any public HTTPS link to extra product photos and videos. Customers can open each link from the product page.</p>
                </div>
                <button
                  type="button"
                  disabled={showcaseLinks.length >= 10}
                  onClick={() => setShowcaseLinks((current) => [...current, ''])}
                  className="btn-secondary shrink-0 px-3 py-2 text-xs"
                >
                  <Plus size={14} /> Add link
                </button>
              </div>
              {showcaseLinks.length > 0 ? (
                <div className="mt-3 space-y-2.5">
                  {showcaseLinks.map((url, index) => (
                    <div key={index} className="flex min-w-0 items-center gap-2">
                      <label htmlFor={`showcase-link-${index}`} className="sr-only">External media link {index + 1}</label>
                      <input
                        id={`showcase-link-${index}`}
                        type="url"
                        inputMode="url"
                        value={url}
                        onChange={(event) => setShowcaseLinks((current) => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))}
                        className="admin-input min-w-0 flex-1"
                        placeholder="https://www.instagram.com/reel/…"
                      />
                      <button
                        type="button"
                        onClick={() => setShowcaseLinks((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-subtle-border text-secondary-text hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                        aria-label={`Remove external media link ${index + 1}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 rounded-lg border border-dashed border-subtle-border p-3 text-xs text-secondary-text">No extra links added. This section is optional.</p>
              )}
              <p className="mt-2 flex items-center gap-1.5 text-[0.65rem] text-secondary-text"><ExternalLink size={12} /> Up to 10 links. They open safely in a new tab.</p>
            </section>

            <div className="grid gap-3 rounded-xl border border-subtle-border bg-white p-4 sm:grid-cols-2">
              <label className="flex items-center gap-2.5 text-sm font-medium text-ink">
                <input type="checkbox" checked={form.is_active} onChange={(event) => update('is_active', event.target.checked)} className="h-4 w-4 accent-burgundy" />
                Visible in storefront
              </label>
              <label className="flex items-center gap-2.5 text-sm font-medium text-ink">
                <input type="checkbox" checked={form.is_featured} onChange={(event) => update('is_featured', event.target.checked)} className="h-4 w-4 accent-burgundy" />
                Feature as bestseller
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-subtle-border bg-white px-5 py-4">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary min-w-[130px]">
              {saving && <Loader2 size={16} className="animate-spin" />}
              {saving ? 'Saving…' : product ? 'Save changes' : 'Create product'}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
