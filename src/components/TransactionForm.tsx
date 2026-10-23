import { useRef, useState, type ChangeEvent } from 'react';
import { useApp } from '../store/AppStore';
import { useI18n } from '../i18n';
import { analyzeReceipt, hasApiKey } from '../lib/claude';
import { readImageBase64, readPdfBase64, toAttachment, type Base64Input } from '../lib/files';
import CategoryPicker from './CategoryPicker';
import LocationField from './LocationField';
import PhotoPicker from './PhotoPicker';
import StarRating from './StarRating';
import type { Attachment, Kind, Location, Transaction } from '../types';
import { localDateKey, validDateKey } from '../lib/timeFilters';
import { categoryMatches } from '../lib/receiptValidation';

const today = localDateKey;

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_PDF_BYTES = 20 * 1024 * 1024;

interface Props {
  transaction?: Transaction | null;
  onSaved: () => void;
}

export default function TransactionForm({ transaction, onSaved }: Props) {
  const { categories, addTransaction, updateTransaction } = useApp();
  const { t } = useI18n();
  const [kind, setKind] = useState<Kind>(transaction?.kind ?? 'expense');
  const [amount, setAmount] = useState(transaction ? String(transaction.amount) : '');
  const [date, setDate] = useState(transaction?.date ?? today());
  const [merchant, setMerchant] = useState(transaction?.merchant ?? '');
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? '');
  const [notes, setNotes] = useState(transaction?.notes ?? '');
  const [location, setLocation] = useState<Location | undefined>(transaction?.location);
  const [rating, setRating] = useState<number | undefined>(transaction?.rating);
  const [photos, setPhotos] = useState<Attachment[]>(transaction?.photos ?? []);
  const [attachment, setAttachment] = useState<Attachment | undefined>(transaction?.attachment);
  const [analyzing, setAnalyzing] = useState(false);
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState('');

  const cameraRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);

  const handleReceiptFile = async (file: File) => {
    setError('');
    const isPdf = file.type === 'application/pdf';
    const maxBytes = isPdf ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
    if (file.size > maxBytes) {
      setError(t('file.tooLarge', { size: String(maxBytes / 1024 / 1024) }));
      return;
    }

    setAnalyzing(true);
    let input: Base64Input;
    try {
      input = isPdf ? await readPdfBase64(file) : await readImageBase64(file);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('receipt.readErr'));
      setAnalyzing(false);
      return;
    }
    setAttachment(toAttachment(file.name, input));

    if (!hasApiKey()) {
      setAnalyzing(false);
      return;
    }

    try {
      const result = await analyzeReceipt(input, categories);
      setKind(result.kind);
      setAmount(String(result.amount));
      setDate(result.date);
      setMerchant(result.merchant);
      setCategoryId(result.categoryId);
      setNotes(result.notes);
      if (!result.date || !result.categoryId) setError(t('receipt.reviewFields'));
    } catch (e) {
      setError(e instanceof Error ? e.message : t('receipt.analyzeErr'));
    } finally {
      setAnalyzing(false);
    }
  };

  const onReceiptInput = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) void handleReceiptFile(f);
    setMenuOpen(false);
    e.target.value = '';
  };

  const submit = async () => {
    if (analyzing || photoProcessing || savingRef.current) return;
    const amt = parseFloat(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError(t('form.amountErr'));
      return;
    }
    if (!validDateKey(date)) {
      setError(t('form.dateErr'));
      return;
    }
    if (!categoryMatches(categories, categoryId, kind)) {
      setError(t('form.categoryErr'));
      return;
    }
    const base: Omit<Transaction, 'id' | 'createdAt'> = {
      kind,
      amount: amt,
      date,
      merchant: merchant.trim(),
      categoryId,
      notes: notes.trim(),
      location,
      rating,
      photos: photos.length ? photos : undefined,
      source: attachment ? 'receipt' : 'manual',
      attachment,
    };
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      if (transaction) {
        await updateTransaction(transaction.id, base);
      } else {
        await addTransaction(base);
      }
      onSaved();
    } catch {
      setError(t('form.saveErr'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const changeKind = (next: Kind) => {
    setKind(next);
    if (categoryId && !categories.some((category) => category.id === categoryId && category.kind === next)) {
      setCategoryId('');
    }
  };

  const busy = analyzing || photoProcessing || saving;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-800">{transaction ? t('form.edit') : t('form.add')}</h1>

      <fieldset disabled={busy} className="m-0 min-w-0 space-y-4 border-0 p-0">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-gray-100 p-1">
          <button
            type="button"
            onClick={() => changeKind('expense')}
            className={`rounded-lg py-2 text-sm font-medium ${
              kind === 'expense' ? 'bg-white text-red-500 shadow' : 'text-gray-500'
            }`}
          >
            {t('kind.expense')}
          </button>
          <button
            type="button"
            onClick={() => changeKind('income')}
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
          <PhotoPicker photos={photos} onChange={setPhotos} onProcessingChange={setPhotoProcessing} />
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="mb-2 text-xs text-gray-500">{t('receipt.privacy')}</p>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 py-3 text-sm font-medium text-gray-600 active:bg-gray-50"
          >
            🧾 {t('receipt.title')}
          </button>

          {menuOpen && (
            <div className="mt-2 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className="flex flex-col items-center gap-1 rounded-lg border border-gray-200 py-2 text-xs text-gray-600 active:bg-gray-50"
              >
                <span className="text-lg">📷</span>
                {t('receipt.camera')}
              </button>
              <button
                type="button"
                onClick={() => photoRef.current?.click()}
                className="flex flex-col items-center gap-1 rounded-lg border border-gray-200 py-2 text-xs text-gray-600 active:bg-gray-50"
              >
                <span className="text-lg">⬆️</span>
                {t('receipt.photo')}
              </button>
              <button
                type="button"
                onClick={() => pdfRef.current?.click()}
                className="flex flex-col items-center gap-1 rounded-lg border border-gray-200 py-2 text-xs text-gray-600 active:bg-gray-50"
              >
                <span className="text-lg">📄</span>
                {t('receipt.pdf')}
              </button>
            </div>
          )}

          <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onReceiptInput} />
          <input ref={photoRef} type="file" accept="image/*" className="hidden" onChange={onReceiptInput} />
          <input ref={pdfRef} type="file" accept="application/pdf" className="hidden" onChange={onReceiptInput} />

          {analyzing && (
            <div className="mt-2 rounded-lg bg-gray-100 p-3 text-center text-sm text-gray-500">
              {t('receipt.analyzing')}
            </div>
          )}
          <p className="mt-2 text-xs text-gray-400">{t('receipt.desc')}</p>
        </div>
      </fieldset>

      {attachment && (
        <div className="flex items-center gap-2 rounded-2xl bg-blue-50 p-3 text-sm text-blue-600">
          <span>📎</span>
          <span className="truncate">{attachment.name}</span>
          <span className="ml-auto shrink-0 text-xs">{t('form.attached')}</span>
        </div>
      )}

      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</div>}

      <button
        onClick={submit}
        disabled={busy}
        className="w-full rounded-2xl bg-emerald-600 py-3 text-white shadow-sm active:bg-emerald-700 disabled:opacity-50"
      >
        {saving ? t('form.saving') : t('form.save')}
      </button>
    </div>
  );
}
