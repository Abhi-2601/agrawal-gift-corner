import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Image, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import ImageUpload from '../../components/admin/ImageUpload';
import { AdminEmpty, AdminError, AdminLoading, AdminPageHeader, StatusBadge } from '../../components/admin/AdminUI';
import { FALLBACK_BANNER_IMAGE } from '../../lib/catalog';
import { supabase } from '../../lib/supabase';
import { formatDate } from '../../lib/utils';
import { getAdminBanners } from '../../services/productService';
import type { Banner } from '../../lib/types';

const EMPTY_FORM = {
  title: '',
  link_url: '',
  image_url: '',
  position: 'home_top',
  sort_order: '0',
  start_date: '',
  end_date: '',
  is_active: true,
};

function toLocalInput(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

export default function AdminBannersPage() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [hero, setHero] = useState({ eyebrow: 'Premium gifting destination', title: 'Thoughtful gifts for', highlight: 'every occasion', description: 'Discover curated hampers, fresh flowers, and personalized keepsakes — beautifully crafted to make your loved ones feel truly special.', image_url: '', cta_label: 'Shop now', cta_url: '/products' });
  const [heroSaving, setHeroSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bannerRows, settingsResult] = await Promise.all([getAdminBanners(), supabase.from('website_settings').select('key,value').in('key', ['hero_eyebrow','hero_title','hero_highlight','hero_description','hero_image_url','hero_cta_label','hero_cta_url'])]);
      if (settingsResult.error) throw settingsResult.error;
      setBanners(bannerRows);
      const values: Record<string, string> = {};
      (settingsResult.data || []).forEach((row) => { values[row.key] = String(row.value ?? ''); });
      setHero({ eyebrow: values.hero_eyebrow || 'Premium gifting destination', title: values.hero_title || 'Thoughtful gifts for', highlight: values.hero_highlight || 'every occasion', description: values.hero_description || 'Discover curated hampers, fresh flowers, and personalized keepsakes — beautifully crafted to make your loved ones feel truly special.', image_url: values.hero_image_url || '', cta_label: values.hero_cta_label || 'Shop now', cta_url: values.hero_cta_url || '/products' });
    } catch (loadError: any) {
      setError(loadError?.message || 'Could not load banners.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.title.trim()) {
      toast.error('Add a banner title before saving.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        link_url: form.link_url.trim() || null,
        image_url: form.image_url || null,
        position: form.position,
        sort_order: Number(form.sort_order) || 0,
        start_date: form.start_date ? new Date(form.start_date).toISOString() : null,
        end_date: form.end_date ? new Date(form.end_date).toISOString() : null,
        is_active: form.is_active,
      };
      if (editingId) {
        const { error: updateError } = await supabase.from('banners').update(payload).eq('id', editingId);
        if (updateError) throw updateError;
        toast.success('Banner updated');
      } else {
        const { error: insertError } = await supabase.from('banners').insert(payload);
        if (insertError) throw insertError;
        toast.success('Banner created');
      }
      resetForm();
      await load();
    } catch (saveError: any) {
      toast.error(saveError?.message || 'Could not save banner.');
    } finally {
      setSaving(false);
    }
  };

  const edit = (banner: Banner) => {
    setEditingId(banner.id);
    setForm({
      title: banner.title || '',
      link_url: banner.link_url || '',
      image_url: banner.image_url || '',
      position: banner.position || 'home_top',
      sort_order: String(banner.sort_order ?? 0),
      start_date: toLocalInput(banner.start_date),
      end_date: toLocalInput(banner.end_date),
      is_active: banner.is_active !== false,
    });
  };

  const toggle = async (banner: Banner) => {
    const { error: updateError } = await supabase.from('banners').update({ is_active: banner.is_active === false }).eq('id', banner.id);
    if (updateError) {
      toast.error(updateError.message);
      return;
    }
    setBanners((current) => current.map((item) => item.id === banner.id ? { ...item, is_active: banner.is_active === false } : item));
  };

  const remove = async (banner: Banner) => {
    if (!window.confirm(`Delete “${banner.title || 'this banner'}”?`)) return;
    const { error: deleteError } = await supabase.from('banners').delete().eq('id', banner.id);
    if (deleteError) {
      toast.error(deleteError.message);
      return;
    }
    setBanners((current) => current.filter((item) => item.id !== banner.id));
    toast.success('Banner deleted');
  };

  return (
    <div>
      <AdminPageHeader title="Banners" description="Manage the promotional banners shown on the storefront." actions={<button type="button" onClick={() => void load()} className="btn-secondary text-xs"><RefreshCw size={14} /> Refresh</button>} />
      {error ? <AdminError message={error} onRetry={() => void load()} /> : loading ? <AdminLoading label="Loading banners…" /> : (
        <>
        <form onSubmit={async (event) => {
          event.preventDefault(); setHeroSaving(true);
          try {
            const entries: Array<[string, string]> = [
              ['hero_eyebrow', hero.eyebrow], ['hero_title', hero.title], ['hero_highlight', hero.highlight],
              ['hero_description', hero.description], ['hero_image_url', hero.image_url],
              ['hero_cta_label', hero.cta_label], ['hero_cta_url', hero.cta_url],
            ];
            for (const [key, value] of entries) {
              const { error: saveError } = await supabase.from('website_settings').upsert({ key, value, description: 'Homepage hero content', updated_at: new Date().toISOString() }, { onConflict: 'key' });
              if (saveError) throw saveError;
            }
            toast.success('Homepage hero updated');
          } catch (e: any) { toast.error(e?.message || 'Could not save homepage hero.'); }
          finally { setHeroSaving(false); }
        }} className="admin-card mb-4 p-5">
          <div className="mb-4"><h2 className="font-playfair text-lg font-bold text-ink">Homepage top hero</h2><p className="text-[0.68rem] text-secondary-text">Controls the large top section with the signature collection image.</p></div>
          <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
            <ImageUpload value={hero.image_url} onChange={(v) => setHero((x) => ({ ...x, image_url: v }))} bucket="banners" label="Hero image" aspect="wide" />
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="admin-label">Eyebrow text</label><input value={hero.eyebrow} onChange={(e) => setHero((x) => ({ ...x, eyebrow: e.target.value }))} className="admin-input" /></div>
              <div><label className="admin-label">Main heading</label><input value={hero.title} onChange={(e) => setHero((x) => ({ ...x, title: e.target.value }))} className="admin-input" /></div>
              <div><label className="admin-label">Highlighted heading</label><input value={hero.highlight} onChange={(e) => setHero((x) => ({ ...x, highlight: e.target.value }))} className="admin-input" /></div>
              <div><label className="admin-label">Button text</label><input value={hero.cta_label} onChange={(e) => setHero((x) => ({ ...x, cta_label: e.target.value }))} className="admin-input" /></div>
              <div className="sm:col-span-2"><label className="admin-label">Description</label><textarea rows={2} value={hero.description} onChange={(e) => setHero((x) => ({ ...x, description: e.target.value }))} className="admin-input resize-y" /></div>
              <div className="sm:col-span-2"><label className="admin-label">Button link</label><input value={hero.cta_url} onChange={(e) => setHero((x) => ({ ...x, cta_url: e.target.value }))} className="admin-input" placeholder="/products" /></div>
            </div>
          </div>
          <div className="mt-4 flex justify-end"><button type="submit" disabled={heroSaving} className="btn-primary text-xs"><Plus size={14} /> {heroSaving ? 'Saving…' : 'Save homepage hero'}</button></div>
        </form>
        <div className="grid gap-4 xl:grid-cols-[360px_1fr]">
          <form onSubmit={save} className="admin-card h-fit p-5">
            <h2 className="font-playfair text-lg font-bold text-ink">{editingId ? 'Edit banner' : 'New banner'}</h2>
            <div className="mt-4 space-y-4">
              <ImageUpload value={form.image_url} onChange={(url) => setForm((current) => ({ ...current, image_url: url }))} bucket="banners" label="Banner image (optional)" aspect="banner" />
              <div>
                <label htmlFor="banner-title" className="admin-label">Title *</label>
                <input id="banner-title" required value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} className="admin-input" placeholder="e.g. The festive edit" />
              </div>
              <div>
                <label htmlFor="banner-link" className="admin-label">Link URL</label>
                <input id="banner-link" value={form.link_url} onChange={(event) => setForm((current) => ({ ...current, link_url: event.target.value }))} className="admin-input" placeholder="/products?cat=Festive" />
              </div>
              <div>
                <label htmlFor="banner-position" className="admin-label">Position</label>
                <select id="banner-position" value={form.position} onChange={(event) => setForm((current) => ({ ...current, position: event.target.value }))} className="admin-input">
                  <option value="home_top">Homepage top</option>
                  <option value="home_middle">Homepage middle</option>
                </select>
              </div>
              <div>
                <label htmlFor="banner-order" className="admin-label">Display order</label>
                <input id="banner-order" type="number" min="0" step="1" value={form.sort_order} onChange={(event) => setForm((current) => ({ ...current, sort_order: event.target.value }))} className="admin-input" />
                <p className="mt-1 text-[0.65rem] text-secondary-text">Lower numbers appear first in the slider.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><label htmlFor="banner-start" className="admin-label">Starts</label><input id="banner-start" type="datetime-local" value={form.start_date} onChange={(event) => setForm((current) => ({ ...current, start_date: event.target.value }))} className="admin-input" /></div>
                <div><label htmlFor="banner-end" className="admin-label">Ends</label><input id="banner-end" type="datetime-local" value={form.end_date} onChange={(event) => setForm((current) => ({ ...current, end_date: event.target.value }))} className="admin-input" /></div>
              </div>
              <label className="flex items-center gap-2.5 text-sm font-medium text-ink"><input type="checkbox" checked={form.is_active} onChange={(event) => setForm((current) => ({ ...current, is_active: event.target.checked }))} className="h-4 w-4 accent-burgundy" /> Active</label>
              <div className="flex gap-2">
                <button type="submit" disabled={saving} className="btn-primary flex-1 text-xs"><Plus size={14} /> {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create banner'}</button>
                {editingId && <button type="button" onClick={resetForm} className="btn-secondary text-xs">Cancel</button>}
              </div>
            </div>
          </form>
          <div>
            {banners.length === 0 ? <AdminEmpty icon={Image} title="No banners yet" description="Create a promotional banner to feature on the homepage." /> : (
              <div className="grid gap-4 sm:grid-cols-2">
                {banners.map((banner) => (
                  <article key={banner.id} className="admin-card overflow-hidden">
                    <div className="aspect-[16/7] bg-sand">
                      <img src={banner.image_url || FALLBACK_BANNER_IMAGE} alt={banner.title || ''} className="h-full w-full object-cover" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = FALLBACK_BANNER_IMAGE; }} />
                    </div>
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2"><div><h3 className="font-playfair text-lg font-bold text-ink">{banner.title || 'Untitled banner'}</h3><p className="mt-0.5 text-[0.68rem] text-secondary-text">{banner.position?.replace(/_/g, ' ')}</p></div><StatusBadge status={banner.is_active === false ? 'hidden' : 'active'} /></div>
                      <p className="mt-2 line-clamp-1 text-xs text-secondary-text">{banner.link_url || 'No link'}</p>
                      <div className="mt-2 flex flex-wrap gap-2 text-[0.65rem] text-secondary-text">{banner.start_date && <span>From {formatDate(banner.start_date)}</span>}{banner.end_date && <span>To {formatDate(banner.end_date)}</span>}</div>
                      <div className="mt-3 flex gap-1.5">
                        <button type="button" onClick={() => edit(banner)} className="btn-secondary flex-1 py-2 text-[0.68rem]"><Pencil size={13} /> Edit</button>
                        <button type="button" onClick={() => void toggle(banner)} className="btn-secondary px-3 py-2 text-[0.68rem]">{banner.is_active === false ? 'Show' : 'Hide'}</button>
                        <button type="button" onClick={() => void remove(banner)} className="grid h-8 w-8 place-items-center rounded-lg border border-subtle-border text-ink/60 hover:border-red-200 hover:bg-red-50 hover:text-red-700" aria-label="Delete banner"><Trash2 size={14} /></button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
        </>
      )}
    </div>
  );
}
