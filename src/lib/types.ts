export interface Category {
  id: string;
  name: string;
  emoji: string | null;
  sort_order: number;
}

export interface IncomeSource {
  id: string;
  name: string;
  sort_order: number;
}

export interface Income {
  id: string;
  amount: number;
  source_id: string | null;
  date: string; // YYYY-MM-DD
  note: string | null;
  created_at: string;
}

export interface Expense {
  id: string;
  amount: number;
  category_id: string | null;
  date: string;
  note: string | null;
  created_at: string;
  /** Receipt photo in storage: "<account id>/<file>" (migration 013). */
  receipt?: string | null;
}

export type Frequency = 'weekly' | 'fortnightly' | 'monthly' | 'quarterly' | 'yearly' | 'once';

export interface Bill {
  id: string;
  name: string;
  amount: number;
  frequency: Frequency;
  next_due: string;
  category_id: string | null;
  note: string | null;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target_amount: number;
  saved_amount: number;
  target_date: string | null;
  created_at: string;
}

export interface Tables {
  categories: Category;
  income_sources: IncomeSource;
  income: Income;
  expenses: Expense;
  bills: Bill;
  savings_goals: SavingsGoal;
}

export type TableName = keyof Tables;
