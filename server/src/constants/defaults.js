export const DEFAULT_CATEGORIES = [
  // Expense categories
  { name: 'Housing', type: 'expense', color: '#6366F1', icon: 'home' },
  { name: 'Groceries', type: 'expense', color: '#10B981', icon: 'shopping-cart' },
  { name: 'Dining Out', type: 'expense', color: '#F59E0B', icon: 'utensils' },
  { name: 'Transportation', type: 'expense', color: '#0EA5E9', icon: 'car' },
  { name: 'Utilities', type: 'expense', color: '#8B5CF6', icon: 'zap' },
  { name: 'Healthcare', type: 'expense', color: '#EC4899', icon: 'heart-pulse' },
  { name: 'Entertainment', type: 'expense', color: '#14B8A6', icon: 'film' },
  { name: 'Subscriptions', type: 'expense', color: '#F97316', icon: 'repeat' },
  // Income categories
  { name: 'Salary', type: 'income', color: '#10B981', icon: 'briefcase' },
  { name: 'Freelance', type: 'income', color: '#6366F1', icon: 'laptop' },
  { name: 'Investments', type: 'income', color: '#0EA5E9', icon: 'trending-up' },
  { name: 'Other Income', type: 'income', color: '#8B5CF6', icon: 'plus-circle' },
];

export const PAYMENT_METHODS = [
  'cash',
  'debit_card',
  'credit_card',
  'bank_transfer',
  'upi',
  'wallet',
  'other',
];

export const SUPPORTED_CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'JPY', 'KRW'];
