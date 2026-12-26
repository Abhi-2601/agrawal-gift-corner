export const DELIVERY_PINCODE_STORAGE_KEY = 'agc-delivery-pincode';
export const DELIVERY_PINCODE_CHANGE_EVENT = 'agc:delivery-pincode-change';

export function normalizeDeliveryPincode(value: string): string {
  return value.replace(/\D/g, '').slice(0, 6);
}

export function isValidDeliveryPincode(value: string): boolean {
  return /^[1-9]\d{5}$/.test(value);
}

export function getSavedDeliveryPincode(): string {
  if (typeof window === 'undefined') return '';
  try {
    const value = window.localStorage.getItem(DELIVERY_PINCODE_STORAGE_KEY) || '';
    return isValidDeliveryPincode(value) ? value : '';
  } catch {
    return '';
  }
}

export function saveDeliveryPincode(value: string): boolean {
  const pincode = normalizeDeliveryPincode(value);
  if (!isValidDeliveryPincode(pincode) || typeof window === 'undefined') return false;

  try {
    window.localStorage.setItem(DELIVERY_PINCODE_STORAGE_KEY, pincode);
    window.dispatchEvent(new Event(DELIVERY_PINCODE_CHANGE_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function clearDeliveryPincode(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DELIVERY_PINCODE_STORAGE_KEY);
    window.dispatchEvent(new Event(DELIVERY_PINCODE_CHANGE_EVENT));
  } catch {
    // Delivery PIN is optional. Keep the UI usable if storage is unavailable.
  }
}
