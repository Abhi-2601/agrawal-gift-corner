import { useEffect, useRef, useState } from 'react';
import type { ComponentType, FormEvent } from 'react';
import { ChevronDown, Gift, Heart, MapPin, ShieldCheck, Truck, X } from 'lucide-react';
import { useAuthStore } from '../../hooks/useAuth';
import { supabase } from '../../lib/supabase';
import {
  clearDeliveryPincode,
  DELIVERY_PINCODE_CHANGE_EVENT,
  getSavedDeliveryPincode,
  isValidDeliveryPincode,
  normalizeDeliveryPincode,
  saveDeliveryPincode,
} from '../../lib/deliveryPincode';

export interface AnnouncementBarProps {
  /** When provided, replaces the default highlight row with a single custom message. */
  message?: string;
  linkText?: string;
  linkHref?: string;
}

interface Highlight {
  /** Tailwind visibility classes: lower-priority items drop out on narrow screens. */
  show: string;
  icon: ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean }>;
  text: string;
}

const HIGHLIGHTS: Highlight[] = [
  { show: 'flex', icon: Gift, text: 'Free delivery on orders above ₹999' },
  { show: 'hidden sm:flex', icon: Truck, text: 'Handcrafted & carefully packed' },
  { show: 'hidden lg:flex', icon: ShieldCheck, text: '100% quality assured' },
  { show: 'hidden lg:flex', icon: Heart, text: 'Make every moment special' },
];

export default function AnnouncementBar({ message, linkText, linkHref }: AnnouncementBarProps) {
  const user = useAuthStore((state) => state.user);
  const [pincode, setPincode] = useState(() => getSavedDeliveryPincode());
  const [draftPincode, setDraftPincode] = useState(() => getSavedDeliveryPincode());
  const [pinOpen, setPinOpen] = useState(false);
  const [pinError, setPinError] = useState('');
  const pinPanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const syncPincode = () => {
      const saved = getSavedDeliveryPincode();
      setPincode(saved);
      setDraftPincode(saved);
    };
    window.addEventListener(DELIVERY_PINCODE_CHANGE_EVENT, syncPincode);
    window.addEventListener('storage', syncPincode);
    return () => {
      window.removeEventListener(DELIVERY_PINCODE_CHANGE_EVENT, syncPincode);
      window.removeEventListener('storage', syncPincode);
    };
  }, []);

  useEffect(() => {
    // Use the customer's saved default address when no PIN has been selected yet.
    // Guests can add their delivery PIN manually without sharing device location.
    if (!user || getSavedDeliveryPincode()) return;
    let active = true;
    void (async () => {
      try {
        const { data } = await supabase
          .from('addresses')
          .select('pincode')
          .eq('profile_id', user.id)
          .order('is_default', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!active || getSavedDeliveryPincode() || !data?.pincode) return;
        const savedPin = normalizeDeliveryPincode(String(data.pincode));
        if (isValidDeliveryPincode(savedPin)) saveDeliveryPincode(savedPin);
      } catch {
        // A missing or unavailable saved address must not block the storefront.
      }
    })();
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!pinOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!pinPanelRef.current?.contains(event.target as Node)) setPinOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPinOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [pinOpen]);

  const savePin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = normalizeDeliveryPincode(draftPincode);
    if (!isValidDeliveryPincode(next)) {
      setPinError('Enter a valid 6-digit PIN code.');
      return;
    }
    if (!saveDeliveryPincode(next)) {
      setPinError('Could not save this PIN on your device. Please try again.');
      return;
    }
    setPinError('');
    setPinOpen(false);
  };

  const clearPin = () => {
    clearDeliveryPincode();
    setPinError('');
    setDraftPincode('');
  };

  if (message) {
    return (
      <div className="bg-burgundy px-4 py-2.5 text-center text-[0.8125rem] font-medium text-white">
        <p className="text-white">
          {message}
          {linkText && linkHref && (
            <a href={linkHref} className="ml-2 font-semibold underline underline-offset-[3px] hover:text-[#f6dccb]">
              {linkText}
            </a>
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="relative z-[60] bg-burgundy text-white">
      <div className="mx-auto flex max-w-[1280px] items-center px-4 sm:px-6 lg:px-8">
        <ul
          aria-label="Store highlights"
          className="no-scrollbar flex min-w-0 flex-1 items-center gap-x-6 overflow-x-auto whitespace-nowrap py-2 text-[0.75rem] font-medium lg:justify-between lg:gap-x-5 lg:pr-5 lg:text-[0.72rem] xl:gap-x-8 xl:pr-8 xl:text-[0.78rem]"
        >
          {HIGHLIGHTS.map(({ icon: Icon, text, show }) => (
            <li key={text} className={`${show} shrink-0 items-center gap-2`}>
              <Icon size={15} className="text-[#f6dccb]" aria-hidden />
              <span>{text}</span>
            </li>
          ))}
        </ul>

        <div ref={pinPanelRef} className="relative ml-3 shrink-0 border-l border-white/25 sm:ml-4">
          <button
            type="button"
            aria-label={pincode ? `Delivery PIN code ${pincode}. Change delivery PIN code` : 'Set delivery PIN code'}
            aria-expanded={pinOpen}
            aria-controls="delivery-pincode-panel"
            onClick={() => {
              setDraftPincode(pincode);
              setPinError('');
              setPinOpen((open) => !open);
            }}
            className="flex min-h-10 items-center gap-1.5 py-2 pl-3 text-[0.75rem] font-medium hover:text-[#f6dccb] focus-visible:outline-white sm:pl-4"
          >
            <MapPin size={14} className="shrink-0 text-[#f6dccb]" aria-hidden />
            <span>{pincode || 'Add PIN'}</span>
            <ChevronDown size={12} className={`transition-transform ${pinOpen ? 'rotate-180' : ''}`} aria-hidden />
          </button>

          {pinOpen && (
            <div
              id="delivery-pincode-panel"
              className="absolute right-0 top-full z-[70] mt-2 w-[min(19rem,calc(100vw-2rem))] rounded-xl border border-subtle-border bg-white p-4 text-ink shadow-[0_16px_40px_rgba(57,38,51,0.2)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink">Delivery location</p>
                  <p className="mt-1 text-xs leading-relaxed text-secondary-text">Enter your 6-digit PIN code to show your delivery area here.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPinOpen(false)}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-secondary-text hover:bg-blush/60 hover:text-burgundy"
                  aria-label="Close PIN code panel"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={savePin} className="mt-3">
                <label htmlFor="delivery-pincode" className="label-base">Delivery PIN code</label>
                <input
                  id="delivery-pincode"
                  type="text"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  value={draftPincode}
                  onChange={(event) => {
                    setDraftPincode(normalizeDeliveryPincode(event.target.value));
                    setPinError('');
                  }}
                  placeholder="Enter 6-digit PIN"
                  className="input-base"
                />
                {pinError && <p role="alert" className="mt-2 text-xs text-red-700">{pinError}</p>}
                <div className="mt-3 flex gap-2">
                  <button type="submit" disabled={!isValidDeliveryPincode(draftPincode)} className="btn-primary min-h-10 flex-1 px-3 text-xs">
                    Save PIN
                  </button>
                  {pincode && (
                    <button type="button" onClick={clearPin} className="btn-secondary min-h-10 px-3 text-xs">
                      Clear
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
