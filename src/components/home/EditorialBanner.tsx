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
  isLoading?: boolean;
}

/**
 * Image-first middle homepage banner. Copy fields remain in the database for
 * backwards compatibility, but the artwork itself is the complete banner.
 */
export default function EditorialBanner({
  title,
  to,
  banners = [],
  intervalSeconds = 5,
  isLoading = false,
}: EditorialBannerProps) {
  return (
    <ResponsiveBannerCarousel
      slides={banners}
      isLoading={isLoading}
      intervalSeconds={intervalSeconds}
      label="More gift collections"
    />
  );
}
