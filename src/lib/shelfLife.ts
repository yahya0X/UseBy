// Typical shelf lives and food rules used for smart defaults.
// General guidance only: always trust the printed date and your senses.

export type Place = 'fridge' | 'freezer' | 'pantry';
export type DateKind = 'best_before' | 'use_by';

export const PLACES: { key: Place; label: string; icon: string; hint: string }[] = [
  { key: 'fridge', label: 'Fridge', icon: 'fridge-outline', hint: 'Dairy, meat, veg, leftovers' },
  { key: 'freezer', label: 'Freezer', icon: 'snowflake', hint: 'Move food here and its date extends automatically' },
  { key: 'pantry', label: 'Pantry', icon: 'package-variant-closed', hint: 'Bread, tins, cereal, snacks' },
];

export const DATE_KINDS: { key: DateKind; label: string; hint: string }[] = [
  { key: 'best_before', label: 'Best before', hint: 'About quality. Often still fine after; check it first.' },
  { key: 'use_by', label: 'Use by', hint: 'About safety. Don’t eat it after this date.' },
];

export type CommonFood = { name: string; days: number; place: Place };

export const COMMON_FOODS: CommonFood[] = [
  { name: 'Chicken', days: 2, place: 'fridge' },
  { name: 'Mince', days: 2, place: 'fridge' },
  { name: 'Fish', days: 1, place: 'fridge' },
  { name: 'Leftovers', days: 3, place: 'fridge' },
  { name: 'Spinach', days: 4, place: 'fridge' },
  { name: 'Salad', days: 4, place: 'fridge' },
  { name: 'Berries', days: 3, place: 'fridge' },
  { name: 'Milk', days: 5, place: 'fridge' },
  { name: 'Yogurt', days: 10, place: 'fridge' },
  { name: 'Cheese', days: 14, place: 'fridge' },
  { name: 'Eggs', days: 21, place: 'fridge' },
  { name: 'Bread', days: 5, place: 'pantry' },
  { name: 'Bananas', days: 6, place: 'pantry' },
  { name: 'Avocados', days: 4, place: 'pantry' },
  { name: 'Tomatoes', days: 7, place: 'pantry' },
  { name: 'Peas', days: 240, place: 'freezer' },
];

/** Freezing pauses the clock: frozen food gets a long date by default. */
export const FREEZER_DAYS = 90;

const has = (text: string, words: string) => new RegExp(`\\b(${words})s?\\b`, 'i').test(text);

// Long-life or sweet things whose names contain "milk", "cream" etc.
const LONG_LIFE = 'chocolate|biscuit|cookie|cereal|powder|crisps|chips|candy|sweets|cracker';
// Food where "opened" has no meaning: whole loose fruit and veg, eggs, bread, cooked leftovers.
// Anything that comes in a bag or pack (peas, spinach, salad, frozen food) can be opened.
const NOT_OPENABLE =
  'banana|avocado|tomato|apple|orange|lemon|lime|pear|potato|onion|egg|bread|leftover|leftovers|grape|cucumber|pepper|carrot';

/** Whether "Already opened" makes sense for this food. */
export function canBeOpened(name: string, _category?: string): boolean {
  return !has(name, NOT_OPENABLE);
}

/** Days a product usually keeps once opened. Category first, then whole words in the name. */
export function openedDaysFor(name: string, category?: string): number {
  switch (category) {
    case 'Dairy':
      return has(name, 'cheese') ? 10 : 5;
    case 'Meat':
      return 2;
    case 'Fish':
      return 1;
    case 'Drinks':
      return has(name, 'juice|smoothie|milk') ? 5 : 30;
    case 'Bakery':
      return 4;
    case 'Cupboard':
      return has(name, 'sauce|pesto|salsa|soup|hummus') ? 5 : 30;
  }
  if (has(name, LONG_LIFE)) return 30;
  if (has(name, 'cheese')) return 10;
  if (has(name, 'yogurt|yoghurt|milk|cream|juice|soup|sauce|hummus|pesto')) return 5;
  if (has(name, 'ham|bacon|salami|chicken|turkey|beef|pork|mince|sausage')) return 2;
  if (has(name, 'fish|salmon|tuna|prawn|shrimp')) return 1;
  return 4;
}

/** Meat, fish and leftovers carry safety dates; most other food carries quality dates. */
export function defaultDateKind(name: string, category?: string): DateKind {
  if (category === 'Meat' || category === 'Fish') return 'use_by';
  if (has(name, 'chicken|turkey|beef|pork|mince|sausage|fish|salmon|prawn|shrimp|leftover|leftovers')) return 'use_by';
  return 'best_before';
}

/** Once thawed, food should be eaten soon: meat and fish faster. */
export function thawDaysFor(name: string, category?: string): number {
  return defaultDateKind(name, category) === 'use_by' ? 1 : 2;
}

/** Freezing is worth suggesting for food that freezes well. */
export function canFreeze(name: string, category?: string): boolean {
  if (category === 'Frozen') return false;
  return !has(name, 'egg|salad|lettuce|cucumber|yogurt|yoghurt|cream|mayonnaise|avocado|tomato|banana');
}
