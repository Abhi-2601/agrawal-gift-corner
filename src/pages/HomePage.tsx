import { useCallback, useEffect, useState } from 'react';
import BenefitsStrip from '../components/home/BenefitsStrip';
import EditorialBanner from '../components/home/EditorialBanner';
import HomeHero from '../components/home/HomeHero';
import HomeProductSection from '../components/home/HomeProductSection';
import OccasionGrid from '../components/home/OccasionGrid';
import { getActiveBanners, getProducts } from '../services/productService';
import type { Banner, CatalogProduct } from '../lib/types';

export default function HomePage() {
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [bannersLoading, setBannersLoading] = useState(true);
  const [middleInterval, setMiddleInterval] = useState(5);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const catalog = await getProducts({ limit: 5 });
      setProducts(catalog);
    } catch (loadError: any) {
      setProducts([]);
      setError(loadError?.message || 'The collection is temporarily unavailable.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    void getActiveBanners()
      .then((rows) => {
        if (mounted) setBanners(rows.filter((item) => item.position === 'home_middle' && item.image_url));
      })
      .catch((loadError) => {
        console.error('Could not load homepage middle banners:', loadError);
        if (mounted) setBanners([]);
      })
      .finally(() => {
        if (mounted) setBannersLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    void load();
    let mounted = true;
    void import('../lib/supabase').then(({ supabase }) => supabase.from('website_settings').select('value').eq('key', 'home_middle_banner_interval').maybeSingle()).then(({ data }) => {
      if (!mounted || !data) return;
      const seconds = Number(data.value);
      if (Number.isFinite(seconds)) setMiddleInterval(Math.min(30, Math.max(2, seconds)));
    });
    return () => { mounted = false; };
  }, [load]);



  return (
    <div className="bg-ivory">
      <HomeHero />
      <BenefitsStrip />
      <OccasionGrid />
      <HomeProductSection products={products} loading={loading} error={error} onRetry={() => void load()} />
      <EditorialBanner
        banners={banners}
        isLoading={bannersLoading}
        intervalSeconds={middleInterval}
      />
    </div>
  );
}
