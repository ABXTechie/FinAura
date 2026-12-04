// Category catalogue and merchant-based categorisation suggestions.

export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Business', 'Other income'];
export const EXPENSE_CATEGORIES = [
  'Food',
  'Groceries',
  'Shopping',
  'Transport',
  'Entertainment',
  'Rent',
  'Utilities',
  'Subscriptions',
  'Healthcare',
  'Education',
  'Travel',
  'EMI',
  'Family',
  'Savings',
  'Other',
];
export const ALL_CATEGORIES = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];

const RULES = [
  ['Salary', 'income', ['salary', 'payroll', 'stipend', 'wages']],
  ['Freelance', 'income', ['freelance', 'upwork', 'fiverr', 'client payment', 'consulting', 'invoice']],
  ['Business', 'income', ['business', 'sales revenue', 'shop income']],
  ['Other income', 'income', ['refund', 'cashback', 'interest', 'dividend', 'gift received']],
  ['Food', 'expense', ['swiggy', 'zomato', 'restaurant', 'cafe', 'coffee', 'starbucks', 'dominos', 'pizza', 'mcdonald', 'kfc', 'chai', 'dinner', 'lunch', 'breakfast', 'eatery', 'biryani']],
  ['Groceries', 'expense', ['bigbasket', 'blinkit', 'zepto', 'instamart', 'dmart', 'grocery', 'groceries', 'supermarket', 'kirana', 'jiomart', 'vegetables']],
  ['Shopping', 'expense', ['amazon', 'flipkart', 'myntra', 'ajio', 'nykaa', 'meesho', 'mall', 'decathlon', 'ikea', 'croma', 'shopping', 'clothes']],
  ['Transport', 'expense', ['uber', 'ola', 'rapido', 'metro', 'petrol', 'fuel', 'diesel', 'irctc', 'bus', 'auto', 'cab', 'fastag', 'parking']],
  ['Entertainment', 'expense', ['pvr', 'inox', 'bookmyshow', 'movie', 'concert', 'gaming', 'steam', 'playstation', 'bowling']],
  ['Rent', 'expense', ['rent', 'landlord', 'pg ', 'hostel', 'house owner']],
  ['Utilities', 'expense', ['electricity', 'bescom', 'water bill', 'gas bill', 'broadband', 'wifi', 'internet', 'airtel', 'jio fiber', 'recharge', 'mobile bill', 'postpaid', 'act fibernet', 'lpg']],
  ['Subscriptions', 'expense', ['netflix', 'spotify', 'prime', 'hotstar', 'youtube', 'icloud', 'google one', 'apple music', 'subscription', 'chatgpt', 'notion', 'linkedin premium', 'sonyliv', 'zee5', 'gym', 'cult.fit', 'cultfit']],
  ['Healthcare', 'expense', ['pharmacy', 'apollo', 'medplus', 'hospital', 'clinic', 'doctor', 'pharmeasy', '1mg', 'medicine', 'lab test', 'dental', 'insurance premium', 'health insurance']],
  ['Education', 'expense', ['udemy', 'coursera', 'course', 'tuition', 'books', 'exam fee', 'college', 'school', 'unacademy', 'byju']],
  ['Travel', 'expense', ['makemytrip', 'goibibo', 'indigo', 'air india', 'vistara', 'flight', 'hotel', 'oyo', 'airbnb', 'cleartrip', 'trip', 'vacation']],
  ['Savings', 'expense', ['savings transfer', 'transfer to savings', 'recurring deposit', 'fixed deposit', 'goal ·']],
  ['Family', 'expense', ['parents', 'family', 'mom', 'dad', 'home transfer']],
  ['EMI', 'expense', ['emi', 'loan', 'bajaj finserv', 'no cost emi']],
];

/**
 * Suggests a category from a merchant / description.
 * Returns { category, type, confidence } or null.
 */
export function suggestCategory(text, type = null) {
  if (!text) return null;
  const hay = ` ${String(text).toLowerCase()} `;
  for (const [category, ruleType, keywords] of RULES) {
    if (type && ruleType !== type) continue;
    for (const kw of keywords) {
      if (hay.includes(kw)) {
        return { category, type: ruleType, confidence: kw.length >= 5 ? 'high' : 'medium', keyword: kw.trim() };
      }
    }
  }
  return null;
}

export function categoriesFor(type) {
  return type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}
