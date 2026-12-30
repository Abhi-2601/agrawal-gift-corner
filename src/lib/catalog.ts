import heroImage from '../assets/home/hero.webp';
import bannerFallback from '../assets/home/banner-festive.webp';
import catHampers from '../assets/home/cat-hampers.webp';
import catFlowers from '../assets/home/cat-flowers.webp';
import catPersonalized from '../assets/home/cat-personalized.webp';
import type { CatalogProduct, Product, ProductMedia, Category } from './types';

export const FALLBACK_PRODUCT_IMAGE = heroImage;
export const FALLBACK_CATEGORY_IMAGE = heroImage;
export const FALLBACK_BANNER_IMAGE = bannerFallback;

export function getCategoryImage(category: Partial<Category> | null | undefined): string {
  if (category?.image_url || category?.image) return category.image_url || category.image || FALLBACK_CATEGORY_IMAGE;
  const name = (category?.name || '').toLowerCase();
  if (name.includes('hamper')) return catHampers;
  if (name.includes('flower')) return catFlowers;
  if (name.includes('personal')) return catPersonalized;
  return FALLBACK_CATEGORY_IMAGE;
}

export function getPrimaryMedia(product: Partial<CatalogProduct> | null | undefined): ProductMedia | undefined {
  const media = product?.product_media;
  if (!media || media.length === 0) return undefined;
  return media.find((item) => item.is_primary) ?? media[0];
}

export function getProductImage(product: Partial<CatalogProduct> | null | undefined): string {
  return getPrimaryMedia(product)?.media_url || FALLBACK_PRODUCT_IMAGE;
}

export function getEffectivePrice(product: Pick<CatalogProduct, 'price'> & { sale_price?: number | null }): number {
  const price = Number(product.price) || 0;
  const salePrice = product.sale_price == null ? null : Number(product.sale_price);
  return salePrice != null && salePrice > 0 && salePrice < price ? salePrice : price;
}

export function getDiscountPercent(product: Pick<CatalogProduct, 'price' | 'sale_price'>): number {
  const price = Number(product.price) || 0;
  const salePrice = product.sale_price == null ? null : Number(product.sale_price);
  if (!salePrice || salePrice <= 0 || salePrice >= price || price <= 0) return 0;
  return Math.round((1 - salePrice / price) * 100);
}

export function toCartProduct(product: CatalogProduct): Product {
  return {
    id: product.id,
    name: product.name,
    slug: product.id,
    description: product.description ?? '',
    price: Number(product.price) || 0,
    sale_price: product.sale_price == null ? undefined : Number(product.sale_price),
    image: getProductImage(product),
    categoryId: product.category_id ?? '',
    tags: [],
    stock: Number(product.stock) || 0,
    size_value: product.size_value == null ? undefined : Number(product.size_value),
    size_unit: product.size_unit || undefined,
    shipping_fee: product.shipping_fee == null ? undefined : Number(product.shipping_fee),
    rating: 5,
    reviewCount: 0,
    isFeatured: Boolean(product.is_featured),
    isNew: false,
    createdAt: product.created_at ?? new Date().toISOString(),
    sku: product.sku ?? '',
  };
}

export function productCategoryName(product: CatalogProduct): string {
  return product.categories?.name || 'Handcrafted gift';
}

export function getCartShipping(items: Array<{ product: Pick<Product, 'shipping_fee' | 'size_value'>; quantity: number }>, defaultFee: number, threshold: number, subtotal: number): number {
  let custom = 0; let needsDefault = false;
  for (const item of items) { const fee = item.product.shipping_fee; if (fee == null) needsDefault = true; else custom += Math.max(0, Number(fee) || 0) * Math.max(0, Number(item.product.size_value) || 1) * Math.max(0, Number(item.quantity) || 0); }
  return custom + (needsDefault && subtotal < threshold ? Math.max(0, defaultFee) : 0);
}
