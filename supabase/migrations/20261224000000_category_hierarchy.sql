-- Hierarchical catalog categories for storefront navigation.
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS parent_id uuid NULL REFERENCES public.categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS show_in_navigation boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS categories_parent_sort_idx
  ON public.categories(parent_id, sort_order, name);
