import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store/AppStore';
import { useI18n } from '../i18n';
import CategoryPicker from './CategoryPicker';
import LocationField from './LocationField';
import PhotoPicker from './PhotoPicker';
import StarRating from './StarRating';
import ReceiptScanner, { type ScanApplication } from './ReceiptScanner';
import type { Attachment, Kind, Location, Transaction } from '../types';
import { localDateKey, validDateKey } from '../lib/timeFilters';
import { categoryMatches } from '../lib/receiptValidation';
import { normalizedAddress, validLocation } from '../lib/locationValidation';

export default function TransactionForm({ transaction, onSaved }: { transaction?: Transaction | null; onSaved: () => void }) {
  const { categories, addTransaction, updateTransaction } = useApp();
  const { t } = useI18n();
  const [kind, setKind] = useState<Kind>(transaction?.kind ?? 'expense');
  const [amount, setAmount] = useState(transaction ? String(transaction.amount) : '');
  const [date, setDate] = useState(transaction?.date ?? localDateKey());
  const [merchant, setMerchant] = useState(transaction?.merchant ?? '');
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? '');
  const [notes, setNotes] = useState(transaction?.notes ?? '');
  const [location, setLocation] = useState<Location | undefined>(transaction?.location);
  const [receiptAddress, setReceiptAddress] = useState(transaction?.receiptAddress ?? transaction?.location?.address ?? '');
  const [rating, setRating] = useState<number | undefined>(transaction?.rating);
  const [photos, setPhotos] = useState<Attachment[]>(transaction?.photos ?? []);
  const [attachment, setAttachment] = useState<Attachment | undefined>(transaction?.attachment);
  const [analyzing, setAnalyzing] = useState(false);
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showTextOnly, setShowTextOnly] = useState(false);
  const [scrollTarget, setScrollTarget] = useState<'location' | 'category' | null>(transaction?.receiptAddress && !validLocation(transaction?.location) ? 'location' : null);
  const locationRef = useRef<HTMLDivElement>(null);
  const categoryRef = useRef<HTMLDivElement>(null);
  const savingRef = useRef(false);
  const busy = analyzing || photoProcessing || saving;
  useEffect(() => {
    if (!scrollTarget || busy) return;
    const target = scrollTarget === 'location' ? locationRef.current : categoryRef.current;
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    target?.focus({ preventScroll: true });
    setScrollTarget(null);
  }, [scrollTarget, busy]);

  const applyScan = (result: ScanApplication): boolean => {
    setAttachment(result.attachment);
    if (result.amount !== undefined) setAmount(String(result.amount));
    if (result.merchant) setMerchant(result.merchant);
    if (result.address) {
      if (normalizedAddress(result.address) !== normalizedAddress(receiptAddress)) setLocation(undefined);
      setReceiptAddress(result.address); setShowTextOnly(false);
      setScrollTarget(normalizedAddress(result.address) === normalizedAddress(receiptAddress) && validLocation(location) ? 'category' : 'location');
    } else {
      setScrollTarget(receiptAddress.trim() && !validLocation(location) ? 'location' : 'category');
    }
    if (result.claude) {
      setKind(result.claude.kind); setCategoryId(result.claude.categoryId);
      setDate(result.claude.date); setNotes(result.claude.notes);
    }
    setError(''); return true;
  };
  const submit = async (withoutLocation = false) => {
    if (busy || savingRef.current) return;
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) { setError(t('form.amountErr')); return; }
    if (!validDateKey(date)) { setError(t('form.dateErr')); return; }
    if (!categoryMatches(categories, categoryId, kind)) { setScrollTarget('category'); setError(t('form.categoryErr')); return; }
    if (!validLocation(location) && receiptAddress.trim() && !withoutLocation) {
      setShowTextOnly(true); setScrollTarget('location'); setError(t('loc.chooseBeforeSave')); return;
    }
    savingRef.current = true; setSaving(true); setError('');
    try {
      const resolved = validLocation(location) ? location : undefined;
      const base: Omit<Transaction, 'id' | 'createdAt'> = {
        kind, amount: amt, date, merchant: merchant.trim(), categoryId, notes: notes.trim(),
        location: resolved, receiptAddress: receiptAddress.trim() || undefined, rating,
        photos: photos.length ? photos : undefined, source: attachment ? 'receipt' : 'manual', attachment,
      };
      if (transaction) await updateTransaction(transaction.id, base);
      else await addTransaction(base);
      onSaved();
    } catch { setError(t('form.saveErr')); }
    finally { savingRef.current = false; setSaving(false); }
  };
  const changeKind = (next: Kind) => {
    setKind(next);
    if (!categoryMatches(categories, categoryId, next)) setCategoryId('');
  };
  return <div className="space-y-4">
    <h1 className="text-xl font-bold text-gray-800">{transaction ? t('form.edit') : t('form.add')}</h1>
    <fieldset disabled={busy} className="m-0 min-w-0 space-y-4 border-0 p-0">
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-gray-100 p-1">
        {(['expense', 'income'] as const).map(value => <button type="button" key={value} onClick={() => changeKind(value)}
          className={`rounded-lg py-2 text-sm font-medium ${kind === value ? 'bg-white shadow ' + (value === 'expense' ? 'text-red-500' : 'text-emerald-600') : 'text-gray-500'}`}>{t(value === 'expense' ? 'kind.expense' : 'kind.income')}</button>)}
      </div>
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <label className="mb-1 block text-xs text-gray-400" htmlFor="entry-amount">{t('form.amount')}</label>
        <input id="entry-amount" type="number" inputMode="decimal" step="0.01" min="0" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00"
          className="w-full border-b border-gray-200 py-2 text-2xl font-bold outline-none focus:border-emerald-500" />
      </div>
      <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <label className="block text-xs text-gray-400">{t('form.date')}<input type="date" value={date} onChange={e => setDate(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 p-2 text-sm text-gray-800" /></label>
        <label className="block text-xs text-gray-400">{t('form.merchant')}<input value={merchant} onChange={e => setMerchant(e.target.value)} placeholder={t('form.merchantPh')} className="mt-1 w-full rounded-lg border border-gray-200 p-2 text-sm text-gray-800" /></label>
      </div>
      <div ref={categoryRef} tabIndex={-1} aria-label={t('form.category')} className="scroll-mt-6 rounded-2xl bg-white p-4 shadow-sm outline-none"><label className="mb-2 block text-xs text-gray-400">{t('form.category')}</label><CategoryPicker kind={kind} categories={categories} value={categoryId} onChange={setCategoryId} /></div>
      <div ref={locationRef} tabIndex={-1} className="scroll-mt-6 space-y-3 rounded-2xl bg-white p-4 shadow-sm outline-none">
        <LocationField address={receiptAddress} value={location} onTextChange={value => { setReceiptAddress(value); setLocation(undefined); setShowTextOnly(false); if (!value.trim()) setScrollTarget('category'); }} onMatch={value => { setLocation(value); setReceiptAddress(value.address); setShowTextOnly(false); setError(''); setScrollTarget('category'); }} />
      </div>
      <div className="rounded-2xl bg-white p-4 shadow-sm"><label className="mb-1 block text-xs text-gray-400">{t('form.rating')}</label><StarRating value={rating} onChange={setRating} /></div>
      <div className="rounded-2xl bg-white p-4 shadow-sm"><label className="block text-xs text-gray-400">{t('form.notes')}<input value={notes} onChange={e => setNotes(e.target.value)} placeholder={t('form.optional')} className="mt-1 w-full rounded-lg border border-gray-200 p-2 text-sm text-gray-800" /></label></div>
      <div className="rounded-2xl bg-white p-4 shadow-sm"><PhotoPicker photos={photos} onChange={setPhotos} onProcessingChange={setPhotoProcessing} /></div>
    </fieldset>
    <ReceiptScanner categories={categories} disabled={photoProcessing || saving} onBusy={setAnalyzing} onApply={applyScan} />
    {attachment && <div className="flex items-center gap-2 rounded-2xl bg-blue-50 p-3 text-sm text-blue-600"><span>📎</span><span className="truncate">{attachment.name}</span><span className="ml-auto shrink-0 text-xs">{t('form.attached')}</span></div>}
    {error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</div>}
    {showTextOnly && <button type="button" disabled={busy} onClick={() => void submit(true)} className="min-h-11 w-full rounded-xl border p-3 text-sm">{t('loc.saveTextOnly')}</button>}
    <button type="button" onClick={() => void submit()} disabled={busy} className="w-full rounded-2xl bg-emerald-600 py-3 text-white shadow-sm active:bg-emerald-700 disabled:opacity-50">{saving ? t('form.saving') : t('form.save')}</button>
  </div>;
}
