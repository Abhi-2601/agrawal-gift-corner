export interface AnnouncementBarProps {
  message?: string;
  linkText?: string;
  linkHref?: string;
}

/**
 * The storefront announcement and delivery-PIN strip is intentionally disabled.
 * Keep this component as a no-op so existing imports remain backward-compatible.
 */
export default function AnnouncementBar(_props: AnnouncementBarProps) {
  return null;
}
