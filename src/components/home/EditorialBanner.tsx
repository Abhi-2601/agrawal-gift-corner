import type { Banner } from '../../lib/types';
import ResponsiveBannerCarousel from './ResponsiveBannerCarousel';

interface EditorialBannerProps {
  banners?: Banner[];
  intervalSeconds?: number;
  isLoading?: boolean;
}

/** The middle banner only displays artwork configured in Admin > Banners. */
export default function EditorialBanner({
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
