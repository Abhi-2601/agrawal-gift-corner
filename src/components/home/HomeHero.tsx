import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { getActiveBanners } from '../../services/productService';
import type { Banner } from '../../lib/types';
import ResponsiveBannerCarousel from './ResponsiveBannerCarousel';

export default function HomeHero() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [bannersLoading, setBannersLoading] = useState(true);
  const [intervalSeconds, setIntervalSeconds] = useState(5);

  useEffect(() => {
    let mounted = true;
    void getActiveBanners()
      .then((rows) => {
        if (mounted) setBanners(rows.filter((banner) => banner.position === 'home_top' && banner.image_url));
      })
      .catch((error) => {
        console.error('Could not load homepage top banners:', error);
        if (mounted) setBanners([]);
      })
      .finally(() => {
        if (mounted) setBannersLoading(false);
      });

    void supabase
      .from('website_settings')
      .select('value')
      .eq('key', 'home_top_banner_interval')
      .maybeSingle()
      .then(({ data }) => {
        if (!mounted || !data) return;
        const value = Number(data.value);
        if (Number.isFinite(value)) setIntervalSeconds(Math.min(30, Math.max(2, value)));
      });

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <ResponsiveBannerCarousel
      slides={banners}
      isLoading={bannersLoading}
      intervalSeconds={intervalSeconds}
      label="Featured gift collections"
      priority
    />
  );
}
