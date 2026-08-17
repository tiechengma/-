import { useState } from 'react';
import { useApp } from '../store/AppStore';
import { useI18n } from '../i18n';
import CategoryPicker from './CategoryPicker';
import LocationField from './LocationField';
import PhotoPicker from './PhotoPicker';
import StarRating from './StarRating';
import type { Attachment, Kind, Location, Transaction, TransactionDraft } from '../types';

const today = () => new Date().toISOString().slice(0, 10);

interface Props {
  initial?: TransactionDraft | null;
  transaction?: Transaction | null;
  onSaved: () => void;
}

export default function TransactionForm({ initial, transaction, onSaved }: Props) {
  const { categories, addTransaction, updateTransaction } = useApp();
  const { t } = useI18n();
  const [kind, setKind] = useState<Kind>(transaction?.kind ?? initial?.kind ?? 'expense');
  const [amount, setAmount] = useState(
    transaction ? String(transaction.amount) : initial?.amount ? String(initial.amount) : '',
  );
  const [date, setDate] = useState(transaction?.date ?? initial?.date ?? today());
  const [merchant, setMerchant] = useState(transaction?.merchant ?? initial?.merchant ?? '');
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? initial?.categoryId ?? '');
  const [notes, setNotes] = useState(transaction?.notes ?? initial?.notes ?? '');
  const [location, setLocation] = useState<Location | undefined>(
    transaction?.location ?? initial?.location,
  );
  const [rating, setRating] = useState<number | undefined>(transaction?.rating ?? initial?.rating);
  const [photos, setPhotos] = useState<Attachment[]>(transaction?.photos ?? initial?.photos ?? []);
  const [error, setError] = useState('');
  const attachment = transaction?.attachment ?? initial?.attachment;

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
    const base = {
      kind,
      amount: amt,
      date: date || today(),
      merchant: merchant.trim(),
      categoryId,
      notes: notes.trim(),
      location,
      rating,
      photos: photos.length ? photos : undefined,
    };
    if (transaction) {
      await updateTransaction(transaction.id, base);
    } else {
      await addTransaction({
        ...base,
        source: attachment ? 'receipt' : 'manual',
        attachment,
      });
    }
    onSaved();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-800">{transaction ? t('form.edit') : t('form.add')}</h1>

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
        <LocationField value={location} onChange={setLocation} />
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <label className="mb-1 block text-xs text-gray-400">{t('form.rating')}</label>
        <StarRating value={rating} onChange={setRating} />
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

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <PhotoPicker photos={photos} onChange={setPhotos} />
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
