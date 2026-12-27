import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Banner } from '../../lib/types';

interface ResponsiveBannerCarouselProps {
  slides: Banner[];
  fallbackImage: string;
  fallbackMobileImage?: string;
  fallbackAlt: string;
  fallbackLink?: string;
  intervalSeconds?: number;
  label: string;
  priority?: boolean;
}

export default function ResponsiveBannerCarousel({
  slides,
  fallbackImage,
  fallbackMobileImage,
  fallbackAlt,
  fallbackLink = '/products',
  intervalSeconds = 5,
  label,
  priority = false,
}: ResponsiveBannerCarouselProps) {
  const [active, setActive] = useState(0);
  const [readySlides, setReadySlides] = useState<Banner[]>([]);

  useEffect(() => {
    if (slides.length === 0) {
      setReadySlides([]);
      return;
    }

    let cancelled = false;
    const isMobile = window.matchMedia('(max-width: 639px)').matches;
    const isStarterAsset = (url?: string | null) =>
      Boolean(url && /\/banners\/starter-(?:corporate-)?(?:desktop|mobile)\.svg$/i.test(url));

    const preparedSlides = slides.map((slide) => ({
      ...slide,
      image_url: !slide.image_url || isStarterAsset(slide.image_url) ? fallbackImage : slide.image_url,
      mobile_image_url: isStarterAsset(slide.mobile_image_url)
        ? (fallbackMobileImage || fallbackImage)
        : slide.mobile_image_url,
    }));

    const preload = async () => {
      await Promise.all(preparedSlides.map(async (slide) => {
        const source = (isMobile && slide.mobile_image_url) || slide.image_url;
        if (!source) return;
        const image = new Image();
        image.src = source;
        try {
          if (typeof image.decode === 'function') {
            await image.decode();
          } else {
            await new Promise<void>((resolve) => {
              image.onload = () => resolve();
              image.onerror = () => resolve();
            });
          }
        } catch {
          // Keep the current artwork visible if a remote banner cannot be decoded.
        }
      }));

      if (!cancelled) setReadySlides(preparedSlides);
    };

    setReadySlides([]);
    void preload();
    return () => {
      cancelled = true;
    };
  }, [slides, fallbackImage, fallbackMobileImage]);

  const fallbackSlide: Banner = {
    id: 'fallback-banner',
    title: fallbackAlt,
    image_url: fallbackImage,
    mobile_image_url: fallbackMobileImage || null,
    link_url: fallbackLink,
  };
  const visibleSlides: Banner[] = readySlides.length > 0 ? readySlides : [fallbackSlide];

  useEffect(() => {
    setActive(0);
  }, [slides.length]);

  useEffect(() => {
    if (visibleSlides.length < 2) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % visibleSlides.length);
    }, Math.min(30, Math.max(2, intervalSeconds)) * 1000);
    return () => window.clearInterval(timer);
  }, [visibleSlides.length, intervalSeconds]);

  const index = active % visibleSlides.length;
  const slide = visibleSlides[index];
  const desktopImage = slide.image_url || fallbackImage;
  const mobileImage = slide.mobile_image_url || '';
  const destination = slide.link_url || fallbackLink;
  const alt = slide.title || fallbackAlt;

  const image = (
    <picture className="absolute inset-0 block h-full w-full">
      {mobileImage && <source media="(max-width: 639px)" srcSet={mobileImage} />}
      <img
        key={desktopImage + mobileImage}
        src={desktopImage}
        alt={alt}
        width={1920}
        height={600}
        loading={priority && index === 0 ? 'eager' : 'lazy'}
        fetchPriority={priority && index === 0 ? 'high' : undefined}
        decoding="async"
        className="h-full w-full object-cover"
        onError={(event) => {
          event.currentTarget.onerror = null;
          event.currentTarget.src = mobileImage || fallbackImage;
        }}
      />
    </picture>
  );

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label}
      className="bg-[#F8EDE7] py-4 sm:py-6"
    >
      <div className="container-page">
        <div
          className={`relative isolate overflow-hidden rounded-xl bg-[#F2E6DF] shadow-[0_12px_36px_rgba(74,13,21,0.10)] sm:rounded-2xl ${mobileImage ? 'aspect-[4/5] sm:aspect-[16/5]' : 'aspect-[16/5]'}`}
        >
          {destination.startsWith('/') ? (
            <Link to={destination} aria-label={`Open ${alt}`} className="absolute inset-0 block focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-burgundy">
              {image}
            </Link>
          ) : destination ? (
            <a href={destination} target="_blank" rel="noopener noreferrer" aria-label={`Open ${alt}`} className="absolute inset-0 block focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-burgundy">
              {image}
            </a>
          ) : image}

          {visibleSlides.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setActive((current) => (current - 1 + visibleSlides.length) % visibleSlides.length)}
                aria-label="Previous banner"
                className="absolute left-2 top-1/2 z-10 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-md transition hover:bg-white sm:left-4 sm:h-11 sm:w-11"
              >
                <ChevronLeft size={20} aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => setActive((current) => (current + 1) % visibleSlides.length)}
                aria-label="Next banner"
                className="absolute right-2 top-1/2 z-10 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-md transition hover:bg-white sm:right-4 sm:h-11 sm:w-11"
              >
                <ChevronRight size={20} aria-hidden />
              </button>
              <div className="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/20 px-2 py-1.5 sm:bottom-4 sm:gap-2">
                {visibleSlides.map((item, itemIndex) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActive(itemIndex)}
                    aria-label={`Show banner ${itemIndex + 1}`}
                    aria-current={itemIndex === index ? 'true' : undefined}
                    className={`h-2 rounded-full transition-all ${itemIndex === index ? 'w-6 bg-white' : 'w-2 bg-white/65 hover:bg-white'}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
