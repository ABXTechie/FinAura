// Chart colour roles. Categorical slots follow the validated dataviz reference palette
// (checked against the dark surface): colour follows the category, never its rank.
export const CATEGORY_COLORS = {
  Rent: '#338ced',
  Food: '#e76624',
  Groceries: '#00a888',
  Shopping: '#d28e05',
  Subscriptions: '#e24d8b',
  Transport: '#0aac23',
  Travel: '#9887ef',
  Family: '#eb6263',
};
export const OTHER_COLOR = '#6b7570';

// Goal identity colours (same validated palette, assigned by goal type)
export const GOAL_COLORS = { emergency_fund: '#338ced', travel: '#9887ef', purchase: '#d28e05', education: '#00a888', home: '#0aac23', vehicle: '#e76624', wedding: '#e24d8b', other: '#6b7570' };
export const goalColor = (type) => GOAL_COLORS[type] || OTHER_COLOR;
export const categoryColor = (c) => CATEGORY_COLORS[c] || OTHER_COLOR;

/** Folds categories without a fixed colour slot into a single "Other" row. */
export function foldCategories(rows) {
  const keep = [];
  let other = null;
  for (const r of rows) {
    if (CATEGORY_COLORS[r.category]) keep.push(r);
    else {
      other = other || { category: 'Other', amount: 0, count: 0, share: 0, members: [] };
      other.amount += r.amount;
      other.count += r.count;
      other.share += r.share;
      other.members.push(r.category);
    }
  }
  return other ? [...keep, other] : keep;
}
