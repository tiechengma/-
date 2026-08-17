import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { db, getBudget, setBudget, seedCategoriesIfEmpty } from '../db/db';
import type { Transaction, Category } from '../types';

interface AppState {
  transactions: Transaction[];
  categories: Category[];
  budget: number;
  ready: boolean;
  addTransaction: (t: Omit<Transaction, 'id' | 'createdAt'>) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  updateTransaction: (id: string, patch: Partial<Transaction>) => Promise<void>;
  addCategory: (c: Omit<Category, 'id' | 'isDefault'>) => Promise<void>;
  updateBudget: (total: number) => Promise<void>;
}

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [budget, setBudgetState] = useState(0);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    const [txs, cats, bud] = await Promise.all([
      db.transactions.orderBy('createdAt').reverse().toArray(),
      db.categories.toArray(),
      getBudget(),
    ]);
    setTransactions(txs);
    setCategories(cats);
    setBudgetState(bud);
    setReady(true);
  }, []);

  useEffect(() => {
    (async () => {
      await seedCategoriesIfEmpty();
      await refresh();
    })();
  }, [refresh]);

  const addTransaction = useCallback(
    async (t: Omit<Transaction, 'id' | 'createdAt'>) => {
      await db.transactions.add({
        ...t,
        id: crypto.randomUUID(),
        createdAt: Date.now(),
      });
      await refresh();
    },
    [refresh],
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      await db.transactions.delete(id);
      await refresh();
    },
    [refresh],
  );

  const updateTransaction = useCallback(
    async (id: string, patch: Partial<Transaction>) => {
      await db.transactions.update(id, patch);
      await refresh();
    },
    [refresh],
  );

  const addCategory = useCallback(
    async (c: Omit<Category, 'id' | 'isDefault'>) => {
      await db.categories.add({
        ...c,
        id: 'custom-' + crypto.randomUUID(),
        isDefault: false,
      });
      await refresh();
    },
    [refresh],
  );

  const updateBudget = useCallback(
    async (total: number) => {
      await setBudget(total);
      await refresh();
    },
    [refresh],
  );

  return (
    <AppContext.Provider
      value={{ transactions, categories, budget, ready, addTransaction, deleteTransaction, updateTransaction, addCategory, updateBudget }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
