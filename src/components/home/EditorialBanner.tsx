import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { FALLBACK_BANNER_IMAGE } from '../../lib/catalog';
import type { Banner } from '../../lib/types';

interface EditorialBannerProps {
  title: string;
  description: string;
  image: string;
  to: string;
  cta?: string;
  eyebrow?: string;
  banners?: Banner[];
  intervalSeconds?: number;
}

export default function EditorialBanner({ title, description, image, to, cta = 'Explore collection', eyebrow = 'The festive edit', banners = [], intervalSeconds = 5 }: EditorialBannerProps) {
  const [active, setActive] = useState(0);

  useEffect(() => { setActive(0); }, [banners.length]);
  useEffect(() => {
    if (banners.length < 2) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % banners.length), intervalSeconds * 1000);
    return () => window.clearInterval(timer);
  }, [banners.length, intervalSeconds]);

  const slide = banners[active];
  const currentTitle = slide?.title || title;
  const currentDescription = slide?.description || slide?.subtitle || description;
  const currentImage = slide?.image_url || image;
  const currentLink = slide?.link_url || to;
  const currentEyebrow = slide?.eyebrow || eyebrow;
  const currentCta = slide?.cta_label || cta;

  return (
    <section className="container-page py-10 sm:py-12">
      <div className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#4A0D15] text-white shadow-[0_18px_44px_rgba(74,13,21,0.18)]">
        <div className="grid items-stretch lg:grid-cols-[1.05fr_0.95fr]">
          <div className="relative z-10 flex flex-col items-start justify-center p-7 sm:p-10 lg:p-12">
            <p className="inline-flex items-center gap-2 text-[0.68rem] font-bold uppercase tracking-[0.2em] text-[#F6DCCB]"><Sparkles size={14} /> {currentEyebrow}</p>
            <h2 className="mt-3 max-w-lg font-playfair text-3xl font-bold leading-tight text-white sm:text-4xl">{currentTitle}</h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/75">{currentDescription}</p>
            <Link to={currentLink} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#F6DCCB] px-5 py-3 text-sm font-semibold text-[#4A0D15] transition-colors hover:bg-white">{currentCta} <ArrowRight size={16} /></Link>
          </div>
          <div className="relative min-h-[240px] sm:min-h-[300px] lg:min-h-[320px]">
            <img key={slide?.id || 'middle-banner'} src={currentImage || FALLBACK_BANNER_IMAGE} alt={currentTitle} loading="lazy" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = FALLBACK_BANNER_IMAGE; }} className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#4A0D15]/40 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#4A0D15]/30 lg:to-transparent" />
            {banners.length > 1 && (
              <>
                <div className="absolute inset-x-3 top-1/2 z-10 flex -translate-y-1/2 justify-between">
                  <button type="button" onClick={() => setActive((current) => (current - 1 + banners.length) % banners.length)} className="grid h-9 w-9 place-items-center rounded-full bg-white/90 text-ink shadow" aria-label="Previous middle banner"><ChevronLeft size={18} /></button>
                  <button type="button" onClick={() => setActive((current) => (current + 1) % banners.length)} className="grid h-9 w-9 place-items-center rounded-full bg-white/90 text-ink shadow" aria-label="Next middle banner"><ChevronRight size={18} /></button>
                </div>
                <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-1.5">
                  {banners.map((item, index) => <button key={item.id} type="button" onClick={() => setActive(index)} aria-label={'Show middle banner ' + (index + 1)} className={'h-2 rounded-full transition-all ' + (active === index ? 'w-6 bg-white' : 'w-2 bg-white/60')} />)}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
