import { useState } from 'react';
import { useApp } from '../store/AppStore';
import { useI18n } from '../i18n';
import CategoryPicker from './CategoryPicker';
import type { Kind, TransactionDraft } from '../types';

const today = () => new Date().toISOString().slice(0, 10);

interface Props {
  initial?: TransactionDraft | null;
  onSaved: () => void;
}

export default function TransactionForm({ initial, onSaved }: Props) {
  const { categories, addTransaction } = useApp();
  const { t } = useI18n();
  const [kind, setKind] = useState<Kind>(initial?.kind ?? 'expense');
  const [amount, setAmount] = useState(initial?.amount ? String(initial.amount) : '');
  const [date, setDate] = useState(initial?.date ?? today());
  const [merchant, setMerchant] = useState(initial?.merchant ?? '');
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [error, setError] = useState('');
  const attachment = initial?.attachment;

  const submit = async () => {
    const amt = parseFloat(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError(t('form.amountErr'));
      return;
    }
    if (!categoryId) {
      setError(t('form.categoryErr'));
      return;
    }
    await addTransaction({
      kind,
      amount: amt,
      date: date || today(),
      merchant: merchant.trim(),
      categoryId,
      notes: notes.trim(),
      source: attachment ? 'receipt' : 'manual',
      attachment,
    });
    onSaved();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-800">{t('form.add')}</h1>

      <div className="grid grid-cols-2 gap-2 rounded-xl bg-gray-100 p-1">
        <button
          type="button"
          onClick={() => setKind('expense')}
          className={`rounded-lg py-2 text-sm font-medium ${
            kind === 'expense' ? 'bg-white text-red-500 shadow' : 'text-gray-500'
          }`}
        >
          {t('kind.expense')}
        </button>
        <button
          type="button"
          onClick={() => setKind('income')}
          className={`rounded-lg py-2 text-sm font-medium ${
            kind === 'income' ? 'bg-white text-emerald-600 shadow' : 'text-gray-500'
          }`}
        >
          {t('kind.income')}
        </button>
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <label className="mb-1 block text-xs text-gray-400">{t('form.amount')}</label>
        <input
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.00"
          className="w-full border-b border-gray-200 py-2 text-2xl font-bold outline-none focus:border-emerald-500"
        />
      </div>

      <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <div>
          <label className="mb-1 block text-xs text-gray-400">{t('form.date')}</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-gray-200 p-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-gray-400">{t('form.merchant')}</label>
          <input
            type="text"
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            placeholder={t('form.merchantPh')}
            className="w-full rounded-lg border border-gray-200 p-2 text-sm"
          />
        </div>
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <label className="mb-2 block text-xs text-gray-400">{t('form.category')}</label>
        <CategoryPicker kind={kind} categories={categories} value={categoryId} onChange={setCategoryId} />
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <label className="mb-1 block text-xs text-gray-400">{t('form.notes')}</label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t('form.optional')}
          className="w-full rounded-lg border border-gray-200 p-2 text-sm"
        />
      </div>

      {attachment && (
        <div className="flex items-center gap-2 rounded-2xl bg-blue-50 p-3 text-sm text-blue-600">
          <span>📎</span>
          <span className="truncate">{attachment.name}</span>
          <span className="ml-auto shrink-0 text-xs">{t('form.attached')}</span>
        </div>
      )}

      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</div>}

      <button onClick={submit} className="w-full rounded-2xl bg-emerald-600 py-3 text-white shadow-sm active:bg-emerald-700">
        {t('form.save')}
      </button>
    </div>
  );
}
