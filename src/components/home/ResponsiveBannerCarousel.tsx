import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Banner } from '../../lib/types';

interface ResponsiveBannerCarouselProps {
  slides: Banner[];
  isLoading?: boolean;
  intervalSeconds?: number;
  label: string;
  priority?: boolean;
}

const isStarterBannerAsset = (url?: string | null) =>
  Boolean(url && /\/banners\/starter-(?:corporate-)?(?:desktop|mobile)\.svg(?:[?#].*)?$/i.test(url));

function preloadAndDecode(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    const image = new Image();
    let settled = false;

    const finish = (loaded: boolean) => {
      if (settled) return;
      settled = true;
      resolve(loaded);
    };

    image.onload = async () => {
      try {
        if (typeof image.decode === 'function') await image.decode();
      } catch {
        // The browser has loaded the image; allow it to render even if decode()
        // is not supported consistently by this device.
      }
      finish(true);
    };
    image.onerror = () => finish(false);
    image.src = src;

    if (image.complete) finish(image.naturalWidth > 0);
  });
}

export default function ResponsiveBannerCarousel({
  slides,
  isLoading = false,
  intervalSeconds = 5,
  label,
  priority = false,
}: ResponsiveBannerCarouselProps) {
  const [readySlides, setReadySlides] = useState<Banner[]>([]);
  const [active, setActive] = useState(0);

  // Seeded starter artwork is intentionally not a carousel slide. It used to
  // be replaced with a local bundled hero, which caused the teddy/banner flash.
  const configuredSlides = useMemo(
    () => slides
      .filter((slide) => slide.image_url && !isStarterBannerAsset(slide.image_url))
      .map((slide) => ({
        ...slide,
        mobile_image_url: isStarterBannerAsset(slide.mobile_image_url)
          ? null
          : slide.mobile_image_url,
      })),
    [slides],
  );

  useEffect(() => {
    let cancelled = false;
    setReadySlides([]);
    setActive(0);

    if (isLoading || configuredSlides.length === 0) return;

    const isMobile = window.matchMedia('(max-width: 639px)').matches;
    const sourceFor = (slide: Banner) =>
      (isMobile && slide.mobile_image_url) || slide.image_url || '';

    const prepare = async () => {
      // Find the first real banner that can be displayed. Do not show a local
      // placeholder or a different banner while this image is downloading.
      let firstIndex = -1;
      for (let i = 0; i < configuredSlides.length; i += 1) {
        const source = sourceFor(configuredSlides[i]);
        if (source && await preloadAndDecode(source)) {
          firstIndex = i;
          break;
        }
      }

      if (cancelled || firstIndex < 0) return;

      const firstSlide = configuredSlides[firstIndex];
      setReadySlides([firstSlide]);

      // Preload the remaining real slides after the first is already visible.
      const remaining = configuredSlides.filter((_, index) => index !== firstIndex);
      const loadedRemaining = await Promise.all(
        remaining.map(async (slide) => {
          const source = sourceFor(slide);
          return source && await preloadAndDecode(source) ? slide : null;
        }),
      );

      if (!cancelled) {
        setReadySlides([firstSlide, ...loadedRemaining.filter((slide): slide is Banner => slide !== null)]);
      }
    };

    void prepare();
    return () => {
      cancelled = true;
    };
  }, [configuredSlides, isLoading]);

  useEffect(() => {
    if (readySlides.length < 2) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % readySlides.length);
    }, Math.min(30, Math.max(2, intervalSeconds)) * 1000);
    return () => window.clearInterval(timer);
  }, [readySlides.length, intervalSeconds]);

  const slide = readySlides.length > 0 ? readySlides[active % readySlides.length] : null;
  const desktopImage = slide?.image_url || '';
  const mobileImage = slide?.mobile_image_url || '';
  const destination = slide?.link_url || '';
  const alt = slide?.title || 'Featured gifts from Agrawal Gift Corner';

  const image = slide ? (
    <picture className="absolute inset-0 block h-full w-full">
      {mobileImage && <source media="(max-width: 639px)" srcSet={mobileImage} />}
      <img
        key={slide.id + desktopImage + mobileImage}
        src={desktopImage}
        alt={alt}
        width={1920}
        height={600}
        loading={priority && active === 0 ? 'eager' : 'lazy'}
        fetchPriority={priority && active === 0 ? 'high' : undefined}
        decoding="async"
        className="h-full w-full object-cover"
        onError={(event) => {
          // Never swap to a hardcoded local image if a configured banner fails.
          event.currentTarget.style.visibility = 'hidden';
        }}
      />
    </picture>
  ) : null;

  const frame = (
    <div
      className="relative isolate aspect-[4/5] overflow-hidden rounded-xl bg-[linear-gradient(135deg,#f7e9e4_0%,#f2e6df_48%,#ead6ca_100%)] shadow-[0_12px_36px_rgba(74,13,21,0.10)] sm:aspect-[16/5] sm:rounded-2xl"
      aria-busy={isLoading || (configuredSlides.length > 0 && readySlides.length === 0)}
    >
      {slide && image && (
        <>
          {destination.startsWith('/') ? (
            <Link to={destination} aria-label={`Open ${alt}`} className="absolute inset-0 block focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-burgundy">
              {image}
            </Link>
          ) : destination ? (
            <a href={destination} target="_blank" rel="noopener noreferrer" aria-label={`Open ${alt}`} className="absolute inset-0 block focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-burgundy">
              {image}
            </a>
          ) : image}
        </>
      )}

      {readySlides.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => setActive((current) => (current - 1 + readySlides.length) % readySlides.length)}
            aria-label="Previous banner"
            className="absolute left-2 top-1/2 z-10 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-md transition hover:bg-white sm:left-4 sm:h-11 sm:w-11"
          >
            <ChevronLeft size={20} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setActive((current) => (current + 1) % readySlides.length)}
            aria-label="Next banner"
            className="absolute right-2 top-1/2 z-10 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-md transition hover:bg-white sm:right-4 sm:h-11 sm:w-11"
          >
            <ChevronRight size={20} aria-hidden />
          </button>
          <div className="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/20 px-2 py-1.5 sm:bottom-4 sm:gap-2">
            {readySlides.map((item, itemIndex) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActive(itemIndex)}
                aria-label={`Show banner ${itemIndex + 1}`}
                aria-current={itemIndex === active ? 'true' : undefined}
                className={`h-2 rounded-full transition-all ${itemIndex === active ? 'w-6 bg-white' : 'w-2 bg-white/65 hover:bg-white'}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );

  // Keep a fixed responsive frame while the real banner is fetched and decoded.
  // If no customer banner is configured, do not invent or inject one.
  return (
    <section aria-roledescription="carousel" aria-label={label} className="bg-[#F8EDE7] py-4 sm:py-6">
      <div className="container-page">{frame}</div>
    </section>
  );
}
