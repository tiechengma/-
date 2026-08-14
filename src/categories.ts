import type { Category } from './types';

export const DEFAULT_CATEGORIES: Category[] = [
  // 支出 Expense
  { id: 'food', kind: 'expense', emoji: '🍔', name: '餐饮', nameEn: 'Food', isDefault: true },
  { id: 'gas', kind: 'expense', emoji: '⛽', name: '加油', nameEn: 'Gas', isDefault: true },
  { id: 'housing', kind: 'expense', emoji: '🏠', name: '住房', nameEn: 'Housing', isDefault: true },
  { id: 'tuition', kind: 'expense', emoji: '🎓', name: '学费', nameEn: 'Tuition', isDefault: true },
  { id: 'education', kind: 'expense', emoji: '📚', name: '教育', nameEn: 'Education', isDefault: true },
  { id: 'groceries', kind: 'expense', emoji: '🛒', name: '日用', nameEn: 'Groceries', isDefault: true },
  { id: 'transportation', kind: 'expense', emoji: '🚗', name: '交通', nameEn: 'Transportation', isDefault: true },
  { id: 'entertainment', kind: 'expense', emoji: '🎮', name: '娱乐', nameEn: 'Entertainment', isDefault: true },
  { id: 'shopping', kind: 'expense', emoji: '👕', name: '购物', nameEn: 'Shopping', isDefault: true },
  { id: 'technology', kind: 'expense', emoji: '💻', name: '科技', nameEn: 'Technology', isDefault: true },
  { id: 'subscription', kind: 'expense', emoji: '💳', name: '订阅', nameEn: 'Subscription', isDefault: true },
  { id: 'healthcare', kind: 'expense', emoji: '🏥', name: '医疗', nameEn: 'Healthcare', isDefault: true },
  { id: 'travel', kind: 'expense', emoji: '✈️', name: '旅行', nameEn: 'Travel', isDefault: true },
  { id: 'other', kind: 'expense', emoji: '📦', name: '其他', nameEn: 'Other', isDefault: true },

  // 收入 Income
  { id: 'salary', kind: 'income', emoji: '💵', name: '工资', nameEn: 'Salary', isDefault: true },
  { id: 'scholarship', kind: 'income', emoji: '🎓', name: '奖学金', nameEn: 'Scholarship', isDefault: true },
  { id: 'financial_aid', kind: 'income', emoji: '💰', name: '助学金', nameEn: 'Financial Aid', isDefault: true },
  { id: 'family_support', kind: 'income', emoji: '👨‍👩‍👦', name: '家庭支持', nameEn: 'Family Support', isDefault: true },
  { id: 'internship', kind: 'income', emoji: '💼', name: '实习', nameEn: 'Internship', isDefault: true },
  { id: 'refund', kind: 'income', emoji: '🏦', name: '退款', nameEn: 'Refund', isDefault: true },
  { id: 'other_income', kind: 'income', emoji: '📦', name: '其他', nameEn: 'Other', isDefault: true },
];
