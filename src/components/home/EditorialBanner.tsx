import type { Banner } from '../../lib/types';
import ResponsiveBannerCarousel from './ResponsiveBannerCarousel';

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

/**
 * Image-first middle homepage banner. Copy fields remain in the database for
 * backwards compatibility, but the artwork itself is the complete banner.
 */
export default function EditorialBanner({
  title,
  image,
  to,
  banners = [],
  intervalSeconds = 5,
}: EditorialBannerProps) {
  return (
    <ResponsiveBannerCarousel
      slides={banners}
      fallbackImage="/banners/starter-corporate-desktop.svg"
      fallbackMobileImage="/banners/starter-corporate-mobile.svg"
      fallbackAlt={title}
      fallbackLink={to}
      intervalSeconds={intervalSeconds}
      label="More gift collections"
    />
  );
}
