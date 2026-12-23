import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { CreditCard, MessageCircle, Save, Settings, Truck } from 'lucide-react';
import toast from 'react-hot-toast';
import ImageUpload from '../../components/admin/ImageUpload';
import { AdminError, AdminLoading, AdminPageHeader } from '../../components/admin/AdminUI';
import { supabase } from '../../lib/supabase';

type SettingsMap = Record<string, any>;
const DEFAULTS = {
  shipping_fee: '50', shipping_threshold: '1000', whatsapp: '+91 75799 51781', delivery_note: '',
  brand_name: 'AGRAWAL', brand_subtitle: 'GIFT CORNER', brand_tagline: 'Make Every Moment Special',
  brand_logo_url: '', favicon_url: '', upi_id: '', payment_qr_url: '', payment_name: '',
  store_address: 'Mathura, Uttar Pradesh, India', store_email: 'agrawalgiftcorner@gmail.com', instagram_url: 'https://www.instagram.com/agrawal_gift_corner/',
};

export default function AdminSettingsPage() {
  const [form, setForm] = useState(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const { data, error: loadError } = await supabase.from('website_settings').select('*');
      if (loadError) throw loadError;
      const map: SettingsMap = {};
      (data || []).forEach((row) => { map[row.key] = row.value; });
      setForm(Object.fromEntries(Object.keys(DEFAULTS).map((key) => [key, String(map[key] ?? (DEFAULTS as any)[key])])) as typeof DEFAULTS);
    } catch (e: any) { setError(e?.message || 'Could not load settings.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const save = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true);
    try {
      const descriptions: Record<string, string> = {
        shipping_fee: 'Standard shipping fee in INR', shipping_threshold: 'Free shipping threshold in INR',
        whatsapp: 'Store customer service WhatsApp contact', delivery_note: 'Delivery note shown to customers',
        brand_name: 'Store logo wordmark main line', brand_subtitle: 'Store logo wordmark secondary line',
        brand_tagline: 'Store tagline', brand_logo_url: 'Store logo image URL', favicon_url: 'Browser favicon image URL',
        upi_id: 'UPI ID displayed to customers for manual payment', payment_qr_url: 'UPI QR code image URL',
        payment_name: 'UPI account display name',
        store_address: 'Store address shown in the footer', store_email: 'Customer support email shown in the footer', instagram_url: 'Store Instagram profile URL',
      };
      for (const key of Object.keys(DEFAULTS) as Array<keyof typeof DEFAULTS>) {
        const value = ['shipping_fee', 'shipping_threshold'].includes(key) ? Number(form[key]) || 0 : form[key].trim();
        const { error: upsertError } = await supabase.from('website_settings').upsert({
          key, value, description: descriptions[key], updated_at: new Date().toISOString(),
        }, { onConflict: 'key' });
        if (upsertError) throw upsertError;
      }
      toast.success('Store settings saved. Refresh the storefront to see updates.');
    } catch (e: any) { toast.error(e?.message || 'Could not save settings.'); }
    finally { setSaving(false); }
  };

  const update = (key: keyof typeof DEFAULTS, value: string) => setForm((current) => ({ ...current, [key]: value }));
  if (loading) return <div><AdminPageHeader title="Settings" description="Manage store identity, payment and delivery details." /><AdminLoading label="Loading settings…" /></div>;
  return (
    <div>
      <AdminPageHeader title="Settings" description="Manage store identity, payment and delivery details." />
      {error ? <AdminError message={error} onRetry={() => void load()} /> : (
        <form onSubmit={save} className="max-w-3xl space-y-4">
          <section className="admin-card p-5">
            <div className="flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-lg bg-[#FBEAEC] text-burgundy"><Settings size={17} /></span><div><h2 className="font-playfair text-lg font-bold text-ink">Brand identity</h2><p className="text-[0.68rem] text-secondary-text">Control the storefront logo, name, tagline and browser tab icon.</p></div></div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <ImageUpload value={form.brand_logo_url} onChange={(v) => update('brand_logo_url', v)} bucket="banners" label="Logo image (optional)" aspect="logo" />
              <ImageUpload value={form.favicon_url} onChange={(v) => update('favicon_url', v)} bucket="banners" label="Favicon (optional)" aspect="square" />
            </div>
            <p className="mt-2 text-[0.68rem] text-secondary-text">Recommended: logo 600 × 180 px (transparent PNG/WebP); favicon 64 × 64 px (square PNG/ICO). These are suggestions, not upload restrictions.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><label className="admin-label" htmlFor="brand-name">Brand name</label><input id="brand-name" value={form.brand_name} onChange={(e) => update('brand_name', e.target.value)} className="admin-input" /></div>
              <div><label className="admin-label" htmlFor="brand-subtitle">Secondary name</label><input id="brand-subtitle" value={form.brand_subtitle} onChange={(e) => update('brand_subtitle', e.target.value)} className="admin-input" /></div>
              <div className="sm:col-span-2"><label className="admin-label" htmlFor="brand-tagline">Tagline</label><input id="brand-tagline" value={form.brand_tagline} onChange={(e) => update('brand_tagline', e.target.value)} className="admin-input" /></div>
            </div>
          </section>

          <section className="admin-card p-5">
            <div className="flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-lg bg-[#FBEAEC] text-burgundy"><CreditCard size={17} /></span><div><h2 className="font-playfair text-lg font-bold text-ink">UPI payment details</h2><p className="text-[0.68rem] text-secondary-text">Details customers use for manual UPI payment.</p></div></div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><label className="admin-label" htmlFor="upi-id">UPI ID</label><input id="upi-id" value={form.upi_id} onChange={(e) => update('upi_id', e.target.value)} className="admin-input" placeholder="yourname@upi" /></div>
              <div><label className="admin-label" htmlFor="payment-name">Account / payee name</label><input id="payment-name" value={form.payment_name} onChange={(e) => update('payment_name', e.target.value)} className="admin-input" placeholder="Agrawal Gift Corner" /></div>
            </div>
            <div className="mt-4"><ImageUpload value={form.payment_qr_url} onChange={(v) => update('payment_qr_url', v)} bucket="banners" label="UPI QR code" aspect="square" /><p className="mt-2 text-[0.68rem] text-secondary-text">Recommended: 600 × 600 px square image. Upload the QR code issued by your payment app.</p></div>
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">These fields store and display payment instructions only. They do not verify payments or automatically mark orders as paid.</p>
          </section>

          <section className="admin-card p-5">
            <div className="flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-lg bg-[#FBEAEC] text-burgundy"><Truck size={17} /></span><div><h2 className="font-playfair text-lg font-bold text-ink">Shipping</h2><p className="text-[0.68rem] text-secondary-text">Used by cart and checkout totals.</p></div></div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="shipping-fee" className="admin-label">Standard shipping fee (₹)</label><input id="shipping-fee" type="number" min="0" value={form.shipping_fee} onChange={(e) => update('shipping_fee', e.target.value)} className="admin-input" /></div>
              <div><label htmlFor="shipping-threshold" className="admin-label">Free shipping above (₹)</label><input id="shipping-threshold" type="number" min="0" value={form.shipping_threshold} onChange={(e) => update('shipping_threshold', e.target.value)} className="admin-input" /></div>
            </div>
          </section>

          <section className="admin-card p-5">
            <div className="flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-lg bg-[#FBEAEC] text-burgundy"><MessageCircle size={17} /></span><div><h2 className="font-playfair text-lg font-bold text-ink">Contact & delivery note</h2><p className="text-[0.68rem] text-secondary-text">These details appear in the storefront footer and contact links.</p></div></div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="whatsapp" className="admin-label">WhatsApp number (with country code)</label><input id="whatsapp" value={form.whatsapp} onChange={(e) => update('whatsapp', e.target.value)} className="admin-input" placeholder="+91 98765 43210" /></div>
              <div><label htmlFor="store-email" className="admin-label">Customer support email</label><input id="store-email" type="email" value={form.store_email} onChange={(e) => update('store_email', e.target.value)} className="admin-input" /></div>
              <div className="sm:col-span-2"><label htmlFor="store-address" className="admin-label">Store address</label><textarea id="store-address" rows={2} value={form.store_address} onChange={(e) => update('store_address', e.target.value)} className="admin-input resize-y" /></div>
              <div className="sm:col-span-2"><label htmlFor="instagram-url" className="admin-label">Instagram profile URL</label><input id="instagram-url" type="url" value={form.instagram_url} onChange={(e) => update('instagram_url', e.target.value)} className="admin-input" placeholder="https://www.instagram.com/your_store/" /></div>
              <div className="sm:col-span-2"><label htmlFor="delivery-note" className="admin-label">Delivery note</label><textarea id="delivery-note" rows={4} value={form.delivery_note} onChange={(e) => update('delivery_note', e.target.value)} className="admin-input resize-y" /></div>
            </div>
          </section>
          <div className="flex justify-end"><button type="submit" disabled={saving} className="btn-primary"><Save size={15} /> {saving ? 'Saving…' : 'Save settings'}</button></div>
          <p className="text-[0.68rem] text-secondary-text">Settings are stored in Supabase website_settings. Public display components read the same settings.</p>
        </form>
      )}
    </div>
  );
}
