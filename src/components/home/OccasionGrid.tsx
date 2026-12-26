import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { getCategoryImage } from '../../lib/catalog';
import type { Category } from '../../lib/types';
import { getCategories } from '../../services/productService';

export default function OccasionGrid() {
  const [categories, setCategories] = useState<Category[]>([]);
  useEffect(() => {
    let active = true;
    getCategories().then((rows) => {
      if (active) setCategories(rows.filter((row) => row.is_active !== false).slice(0, 8));
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  if (!categories.length) return null;

  return (
    <section className="container-page py-10 sm:py-12" aria-labelledby="categories-title">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Explore our collection</p>
          <h2 id="categories-title" className="mt-1">Shop by category</h2>
        </div>
        <Link to="/products" className="hidden items-center gap-1.5 text-sm font-semibold text-burgundy hover:underline sm:inline-flex">
          View all <ArrowRight size={15} />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {categories.map((category) => (
          <Link
            key={category.id}
            to={`/products?cat=${encodeURIComponent(category.name)}`}
            className="group relative isolate aspect-[4/3] overflow-hidden rounded-2xl border border-subtle-border bg-sand shadow-[0_1px_2px_rgba(43,26,23,0.03)]"
          >
            <img
              src={getCategoryImage(category)}
              alt={category.name}
              loading="lazy"
              decoding="async"
              onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = getCategoryImage({ name: '' }); }}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#2B1715]/85 to-transparent p-4 pt-12">
              <h3 className="font-playfair text-lg font-bold text-white">{category.name}</h3>
              {category.description && <p className="mt-1 line-clamp-1 text-xs text-white/80">{category.description}</p>}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
