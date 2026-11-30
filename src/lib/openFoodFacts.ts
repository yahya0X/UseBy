// Product lookup in Open Food Facts: a free, open food database.
// No account or key. Only the barcode number leaves the phone.

import type { Place } from './shelfLife';

export type Product = {
  barcode: string;
  name: string;
  brand?: string;
  quantity?: string;
  category?: string;
  place: Place;
  imageUrl?: string;
};

export type LookupResult =
  | { status: 'found'; product: Product }
  | { status: 'not_found' }
  | { status: 'error' };

const FIELDS = 'product_name,product_name_en,brands,quantity,categories_tags,image_front_small_url';

// Category tags -> friendly label and the usual storage place.
const CATEGORY_RULES: { test: RegExp; label: string; place: Place }[] = [
  { test: /frozen/, label: 'Frozen', place: 'freezer' },
  { test: /yogurt|yoghurt|dairies|dairy|milk|cheese|cream|butter/, label: 'Dairy', place: 'fridge' },
  { test: /meat|poultry|chicken|sausage|ham/, label: 'Meat', place: 'fridge' },
  { test: /fish|seafood/, label: 'Fish', place: 'fridge' },
  { test: /fresh-vegetables|salad|fresh-fruits/, label: 'Fresh produce', place: 'fridge' },
  { test: /breads?|bakery/, label: 'Bakery', place: 'pantry' },
  { test: /beverages|drinks|juices/, label: 'Drinks', place: 'pantry' },
  { test: /snacks|cereals|pastas|rices|canned|sauces|spreads/, label: 'Cupboard', place: 'pantry' },
];

function classify(tags: string[] | undefined): { label?: string; place: Place } {
  const joined = (tags ?? []).join(' ');
  const rule = CATEGORY_RULES.find(r => r.test.test(joined));
  return rule ? { label: rule.label, place: rule.place } : { place: 'fridge' };
}

export async function lookupBarcode(barcode: string, timeoutMs = 8000): Promise<LookupResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`,
      {
        signal: controller.signal,
        // Open Food Facts asks apps to identify themselves (ignored by browsers).
        headers: { 'User-Agent': 'UseBy/1.0 (personal project)' },
      },
    );
    if (res.status === 404) return { status: 'not_found' };
    if (!res.ok) return { status: 'error' };
    const data = await res.json();
    if (data?.status !== 1 || !data.product) return { status: 'not_found' };
    const p = data.product;
    const name: string = (p.product_name || p.product_name_en || '').trim();
    if (!name) return { status: 'not_found' };
    const { label, place } = classify(p.categories_tags);
    return {
      status: 'found',
      product: {
        barcode,
        name,
        brand: typeof p.brands === 'string' ? p.brands.split(',')[0].trim() || undefined : undefined,
        quantity: p.quantity || undefined,
        category: label,
        place,
        imageUrl: p.image_front_small_url || undefined,
      },
    };
  } catch {
    return { status: 'error' };
  } finally {
    clearTimeout(timer);
  }
}
