import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

export default function ScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const previousPathname = useRef(pathname);

  useLayoutEffect(() => {
    // Ignore query-string/filter changes on the same page.
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;

    // New pages should start at the top without a visible smooth-scroll animation.
    // For browser Back/Forward, preserve the browser's native scroll restoration.
    if (navigationType === 'POP') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, navigationType]);

  return null;
}
