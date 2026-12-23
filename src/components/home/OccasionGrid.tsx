import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Gift } from 'lucide-react';
import type { Category } from '../../lib/types';
import { getCategories } from '../../services/productService';

export default function OccasionGrid() {
  const [categories, setCategories] = useState<Category[]>([]);
  useEffect(() => {
    let active = true;
    getCategories().then((rows) => { if (active) setCategories(rows.filter((row) => !row.parent_id).slice(0, 6)); }).catch(() => {});
    return () => { active = false; };
  }, []);
  if (!categories.length) return null;
  return (
    <section className="container-page py-10 sm:py-12" aria-labelledby="occasion-title">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div><p className="eyebrow">Find the perfect gift</p><h2 id="occasion-title" className="mt-1">Shop by occasion</h2></div>
        <Link to="/products" className="hidden items-center gap-1.5 text-sm font-semibold text-burgundy hover:underline sm:inline-flex">View all gifts <ArrowRight size={15} /></Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {categories.map((category) => (
          <Link key={category.id} to={`/products?cat=${encodeURIComponent(category.name)}`} className="group flex min-h-[8.5rem] flex-col items-center justify-center rounded-2xl border border-subtle-border bg-white px-3 py-5 text-center shadow-[0_1px_2px_rgba(43,26,23,0.03)] transition-all duration-300 hover:-translate-y-0.5 hover:border-burgundy/20 hover:shadow-[0_10px_24px_rgba(57,38,51,0.08)]">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-[#FBEAEC] text-burgundy transition-colors group-hover:bg-burgundy group-hover:text-white"><Gift size={20} strokeWidth={1.7} /></span>
            <span className="mt-3 text-sm font-semibold text-ink group-hover:text-burgundy">{category.name}</span>
            <span className="mt-1 line-clamp-1 text-[0.68rem] text-secondary-text">{category.description || 'Thoughtful gifts for every moment'}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
