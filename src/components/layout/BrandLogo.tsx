import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';

function GiftBoxMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false" className={className}>
      <path d="M24 15c-1.2-5.2-8.6-8.2-11.4-4.8-2.2 2.7.2 6.4 4.6 6.4H24Zm0 0c1.2-5.2 8.6-8.2 11.4-4.8 2.2 2.7-.2 6.4-4.6 6.4H24Z" fill="#80111F" />
      <path d="M24 15c-.5 1.4-1.5 2.4-3 3m3-3c.5 1.4 1.5 2.4 3 3" stroke="#F6DCCB" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <rect x="6" y="16" width="36" height="9" rx="2" fill="#80111F" /><rect x="9" y="25" width="30" height="18" rx="2" fill="#80111F" />
      <rect x="21" y="16" width="6" height="27" fill="#F6DCCB" /><rect x="21" y="16" width="6" height="9" fill="#EBC3AB" />
    </svg>
  );
}

interface BrandLogoProps { className?: string }
export default function BrandLogo({ className = '' }: BrandLogoProps) {
  const [brand, setBrand] = useState({ name: 'AGRAWAL', subtitle: 'GIFT CORNER', tagline: 'Make Every Moment Special', logo: '' });
  useEffect(() => {
    let active = true;
    supabase.from('website_settings').select('key,value').in('key', ['brand_name','brand_subtitle','brand_tagline','brand_logo_url','favicon_url'])
      .then(({ data }) => {
        if (!active || !data) return;
        const values: Record<string, string> = {};
        data.forEach((row) => { values[row.key] = String(row.value ?? ''); });
        setBrand({
          name: values.brand_name || 'AGRAWAL',
          subtitle: values.brand_subtitle || 'GIFT CORNER',
          tagline: values.brand_tagline || 'Make Every Moment Special',
          logo: values.brand_logo_url || '',
        });
        if (values.favicon_url) {
          let link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
          if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
          link.href = values.favicon_url;
        }
        if (values.brand_name) document.title = values.brand_name + (values.brand_subtitle ? ' ' + values.brand_subtitle : '');
      });
    return () => { active = false; };
  }, []);
  return (
    <Link to="/" aria-label={brand.name + ' ' + brand.subtitle + ', home'} className={`group flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy sm:gap-3 ${className}`}>
      {brand.logo ? <img src={brand.logo} alt="" className="h-9 max-w-[150px] object-contain sm:h-11 lg:h-12" /> : <GiftBoxMark className="h-9 w-9 sm:h-11 sm:w-11 lg:h-12 lg:w-12" />}
      <span className="flex flex-col leading-none text-burgundy" aria-hidden="true">
        <span className="font-brand text-[1.15rem] font-semibold tracking-[0.12em] sm:text-[1.5rem] lg:text-[1.65rem]">{brand.name}</span>
        <span className="mt-1 flex items-center gap-1.5"><span className="h-px flex-1 bg-burgundy/70" /><span className="font-brand text-[0.55rem] font-medium tracking-[0.3em] sm:text-[0.65rem]">{brand.subtitle}</span><span className="h-px flex-1 bg-burgundy/70" /></span>
        <span className="mt-1 hidden text-[0.6rem] tracking-[0.04em] text-[#6b5a55] sm:block">{brand.tagline}</span>
      </span>
    </Link>
  );
}
