import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Gift } from 'lucide-react';
import heroImage from '../../assets/home/hero.webp';
import { supabase } from '../../lib/supabase';
import { getActiveBanners } from '../../services/productService';
import type { Banner } from '../../lib/types';

const DEFAULT_HERO = {
  eyebrow: 'Premium gifting destination',
  title: 'Thoughtful gifts for every occasion',
  description: 'Discover curated hampers, fresh flowers, and personalized keepsakes — beautifully crafted to make your loved ones feel truly special.',
  image: '',
  ctaLabel: 'Shop now',
  ctaUrl: '/products',
};

export default function HomeHero() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [active, setActive] = useState(0);
  const [intervalSeconds, setIntervalSeconds] = useState(5);

  useEffect(() => {
    let mounted = true;
    void getActiveBanners().then((rows) => {
      if (mounted) setBanners(rows.filter((banner) => banner.position === 'home_top' && banner.image_url));
    }).catch((error) => console.error('Could not load homepage top banners:', error));
    void supabase.from('website_settings').select('value').eq('key', 'home_top_banner_interval').maybeSingle()
      .then(({ data }) => {
        if (!mounted || !data) return;
        const value = Number(data.value);
        if (Number.isFinite(value)) setIntervalSeconds(Math.min(30, Math.max(2, value)));
      });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    setActive(0);
  }, [banners.length]);

  useEffect(() => {
    if (banners.length < 2) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % banners.length), intervalSeconds * 1000);
    return () => window.clearInterval(timer);
  }, [banners.length, intervalSeconds]);

  const slide = banners[active];
  const title = slide?.title || DEFAULT_HERO.title;
  const description = slide?.description || slide?.subtitle || DEFAULT_HERO.description;
  const eyebrow = slide?.eyebrow || DEFAULT_HERO.eyebrow;
  const image = slide?.image_url || DEFAULT_HERO.image || heroImage;
  const ctaLabel = slide?.cta_label || DEFAULT_HERO.ctaLabel;
  const ctaUrl = slide?.link_url || DEFAULT_HERO.ctaUrl;

  return (
    <section className="bg-[#F8EDE7] py-7 sm:py-10">
      <div className="container-page">
        <div className="relative grid min-h-[360px] overflow-hidden rounded-[2rem] border border-white/60 bg-[#F1D6CA] shadow-[0_22px_60px_rgba(74,13,21,0.12)] lg:min-h-[440px] lg:grid-cols-2">
          <div className="relative z-10 flex flex-col justify-center p-7 sm:p-10 lg:p-14">
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-burgundy/10 bg-white/75 px-3.5 py-1.5 text-[0.7rem] font-semibold text-burgundy shadow-sm">
              <Gift size={14} /> {eyebrow}
            </span>
            <h1 className="mt-5 max-w-xl font-playfair text-3xl font-bold leading-tight text-[#231614] sm:text-4xl lg:text-5xl">{title}</h1>
            <p className="mt-4 max-w-[30rem] text-sm leading-relaxed text-ink/70 sm:text-base">{description}</p>
            <div className="mt-7">
              <Link to={ctaUrl} className="btn-primary px-6 py-3">{ctaLabel} <ArrowRight size={16} /></Link>
            </div>
          </div>
          <div className="relative min-h-[230px] lg:min-h-full">
            <img key={slide?.id || 'default-hero'} src={image} alt={title} className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = heroImage; }} />
            <div className="absolute inset-0 bg-gradient-to-t from-[#2B1715]/20 to-transparent lg:bg-gradient-to-r lg:from-[#F1D6CA]/20 lg:to-transparent" />
            {banners.length > 1 && (
              <>
                <div className="absolute inset-x-3 top-1/2 z-10 flex -translate-y-1/2 justify-between">
                  <button type="button" onClick={() => setActive((current) => (current - 1 + banners.length) % banners.length)} className="grid h-10 w-10 place-items-center rounded-full bg-white/90 text-ink shadow" aria-label="Previous top banner"><ChevronLeft size={19} /></button>
                  <button type="button" onClick={() => setActive((current) => (current + 1) % banners.length)} className="grid h-10 w-10 place-items-center rounded-full bg-white/90 text-ink shadow" aria-label="Next top banner"><ChevronRight size={19} /></button>
                </div>
                <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 gap-2">
                  {banners.map((banner, index) => <button key={banner.id} type="button" onClick={() => setActive(index)} aria-label={'Show top banner ' + (index + 1)} className={'h-2 rounded-full transition-all ' + (active === index ? 'w-7 bg-white' : 'w-2 bg-white/65')} />)}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
