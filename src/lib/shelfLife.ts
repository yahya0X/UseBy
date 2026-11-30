// Typical shelf lives and food rules used for smart defaults.
// General guidance only: always trust the printed date and your senses.

export type Place = 'fridge' | 'freezer' | 'pantry';

export const PLACES: { key: Place; label: string; icon: string; hint: string }[] = [
  { key: 'fridge', label: 'Fridge', icon: 'fridge-outline', hint: 'Dairy, meat, veg, leftovers' },
  { key: 'freezer', label: 'Freezer', icon: 'snowflake', hint: 'Move food here and its date extends automatically' },
  { key: 'pantry', label: 'Pantry', icon: 'package-variant-closed', hint: 'Bread, tins, cereal, snacks' },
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

/** Freezing is worth suggesting for food that freezes well. */
export function canFreeze(name: string, category?: string): boolean {
  if (category === 'Frozen') return false;
  return !has(name, 'egg|salad|lettuce|cucumber|yogurt|yoghurt|cream|mayonnaise|avocado|tomato|banana');
}
