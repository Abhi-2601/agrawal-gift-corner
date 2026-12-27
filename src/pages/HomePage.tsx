import { useCallback, useEffect, useState } from 'react';
import BenefitsStrip from '../components/home/BenefitsStrip';
import EditorialBanner from '../components/home/EditorialBanner';
import HomeHero from '../components/home/HomeHero';
import HomeProductSection from '../components/home/HomeProductSection';
import OccasionGrid from '../components/home/OccasionGrid';
import festiveBanner from '../assets/home/banner-festive.webp';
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

  const editorial = banners[0]
    ? {
        title: banners[0].title || 'The festive edit',
        description: 'Celebrate every occasion with our exclusive gifting range, thoughtfully curated and beautifully wrapped.',
        image: banners[0].image_url || festiveBanner,
        to: banners[0].link_url || '/products',
      }
    : {
        title: 'The festive edit',
        description: 'Celebrate every occasion with our exclusive gifting range, thoughtfully curated and beautifully wrapped.',
        image: festiveBanner,
        to: '/products',
      };

  return (
    <div className="bg-ivory">
      <HomeHero />
      <BenefitsStrip />
      <OccasionGrid />
      <HomeProductSection products={products} loading={loading} error={error} onRetry={() => void load()} />
      <EditorialBanner
        title={editorial.title}
        description={editorial.description}
        image={editorial.image}
        to={editorial.to}
        cta="Shop festive gifts"
        banners={banners}
        isLoading={bannersLoading}
        intervalSeconds={middleInterval}
      />
    </div>
  );
}
