import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { Attachment, Category, ReceiptResult } from '../types';
import { useI18n } from '../i18n';
import { hasApiKey, analyzeReceipt } from '../lib/claude';
import { readImageBase64, readPdfBase64, toAttachment } from '../lib/files';
import { parsePageSelection, selectReceiptTotal, type ReceiptCandidates } from '../lib/receiptParser';

export interface ScanApplication {
  attachment: Attachment;
  amount?: number;
  merchant?: string;
  address?: string;
  claude?: ReceiptResult;
}

export default function ReceiptScanner({ categories, disabled, onBusy, onApply }: {
  categories: Category[]; disabled: boolean; onBusy: (busy: boolean) => void;
  onApply: (result: ScanApplication) => boolean;
}) {
  const { t } = useI18n();
  const [mode, setMode] = useState<'local' | 'claude'>('local');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState<Attachment>();
  const [pdfCount, setPdfCount] = useState(0);
  const [pages, setPages] = useState('1');
  const [result, setResult] = useState<ReceiptCandidates>();
  const [applied, setApplied] = useState(false);
  const pdf = useRef<PDFDocumentProxy>();
  const controller = useRef<AbortController>();
  const sequence = useRef(0);
  const camera = useRef<HTMLInputElement>(null);
  const photo = useRef<HTMLInputElement>(null);
  const documentInput = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const dispose = () => {
    sequence.current++;
    controller.current?.abort();
    if (timer.current) clearTimeout(timer.current);
    if (pdf.current) void pdf.current.loadingTask.destroy().catch(() => {});
    pdf.current = undefined;
  };
  useEffect(() => () => { dispose(); onBusy(false); }, [onBusy]);
  const cancel = () => {
    dispose(); setBusy(false); onBusy(false); setPdfCount(0); setProgress('');
    setError(t('scan.cancelled'));
  };
  const start = () => {
    const id = ++sequence.current;
    controller.current = new AbortController();
    setBusy(true); onBusy(true); setError(''); setProgress(t('scan.preparing'));
    timer.current = setTimeout(() => {
      if (sequence.current !== id) return;
      cancel(); setError(t('scan.timeout'));
    }, 180_000);
    return { id, signal: controller.current.signal };
  };
  const done = (id: number) => {
    if (id !== sequence.current) return;
    clearTimeout(timer.current); setBusy(false); onBusy(false); setProgress('');
  };
  const showResult = (value: ReceiptCandidates, attachment: Attachment) => {
    setResult(value);
    const amount = selectReceiptTotal(value);
    onApply({ attachment, amount, merchant: value.merchants[0], address: value.addresses[0] });
    setApplied(true);
    if (amount === undefined) setError(t('scan.totalMissing'));
  };

  const readFile = async (file: File) => {
    dispose(); setApplied(false); setResult(undefined); setPending(undefined); setPdfCount(0);
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (file.size > (isPdf ? 20 : 15) * 1024 * 1024) {
      setError(t('file.tooLarge', { size: isPdf ? '20' : '15' })); return;
    }
    const { id, signal } = start();
    try {
      const input = isPdf ? { ...(await readPdfBase64(file)), mime: 'application/pdf' } : await readImageBase64(file, 2400);
      if (id !== sequence.current) return;
      const attachment = toAttachment(file.name, input);
      setPending(attachment);
      if (mode === 'claude') {
        if (!hasApiKey()) throw new Error(t('err.noKey'));
        const ai = await analyzeReceipt(input, categories, signal);
        if (id !== sequence.current) return;
        onApply({ attachment, amount: ai.amount, merchant: ai.merchant, claude: ai });
        setApplied(true);
      } else {
        const local = await import('../lib/localScan');
        if (id !== sequence.current) return;
        if (isPdf) {
          const doc = await local.openReceiptPdf(file, signal);
          if (id !== sequence.current) { await doc.loadingTask.destroy(); return; }
          pdf.current = doc; setPdfCount(doc.numPages); setPages('1');
        } else {
          const value = await local.scanImageFile(file, signal, setProgress);
          if (id === sequence.current) showResult(value, attachment);
        }
      }
    } catch (err) {
      if (id === sequence.current) setError(mode === 'claude' && err instanceof Error ? err.message : t('scan.failed'));
    } finally { done(id); }
  };
  const scanPages = async () => {
    if (!pdf.current || !pending) return;
    let selected: number[];
    try { selected = parsePageSelection(pages, pdfCount); }
    catch { setError(t('scan.pagesError')); return; }
    const doc = pdf.current;
    const { id, signal } = start();
    try {
      const { scanLocally } = await import('../lib/localScan');
      const value = await scanLocally(null, doc, selected, signal, setProgress);
      if (id === sequence.current) { showResult(value, pending); setPdfCount(0); }
    } catch { if (id === sequence.current) { setError(t('scan.failed')); setPdfCount(0); } }
    finally { await doc.loadingTask.destroy().catch(() => {}); if (pdf.current === doc) pdf.current = undefined; done(id); }
  };
  const inputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (file) void readFile(file);
  };
  return <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
    <h2 className="font-semibold">🧾 {t('receipt.title')}</h2>
    <label className="block text-sm">{t('scan.mode')}
      <select disabled={busy || disabled} value={mode} onChange={event => {
        dispose(); setApplied(false); setMode(event.target.value as 'local' | 'claude'); setPending(undefined); setResult(undefined); setPdfCount(0); setError('');
      }} className="mt-1 w-full rounded-lg border p-2">
        <option value="local">{t('scan.local')}</option><option value="claude">{t('scan.claude')}</option>
      </select>
    </label>
    <p className="text-xs text-gray-500">{mode === 'local' ? t('scan.privacy') : t('receipt.privacy')}</p>
    <div className="grid grid-cols-3 gap-2">
      {[{ ref: camera, label: 'receipt.camera' as const }, { ref: photo, label: 'receipt.photo' as const }, { ref: documentInput, label: 'receipt.pdf' as const }].map(item =>
        <button type="button" key={item.label} disabled={busy || disabled} onClick={() => item.ref.current?.click()} className="min-h-11 rounded-lg border px-2 text-sm disabled:opacity-50">{t(item.label)}</button>)}
    </div>
    <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={inputChange} />
    <input ref={photo} type="file" accept="image/*" hidden onChange={inputChange} />
    <input ref={documentInput} type="file" accept="application/pdf" hidden onChange={inputChange} />
    {pending && <p className="break-all text-xs text-gray-500">{pending.name}</p>}
    {!!pdfCount && !busy && <div className="space-y-2">
      <label className="block text-sm">{t('scan.pages', { count: String(pdfCount) })}
        <input value={pages} onChange={event => setPages(event.target.value)} placeholder="1, 3-5" className="mt-1 w-full rounded-lg border p-2" />
      </label>
      <button type="button" disabled={disabled} onClick={() => void scanPages()} className="min-h-11 rounded-lg bg-emerald-600 px-4 text-white">{t('scan.start')}</button>
    </div>}
    {busy && <div role="status" className="space-y-2 text-sm"><p>{t('receipt.analyzing')} {progress}</p>
      <button type="button" onClick={cancel} className="min-h-11 rounded-lg border px-4">{t('scan.cancel')}</button></div>}
    {!busy && applied && <div className="space-y-2 border-t pt-3">
      <p className="text-sm text-emerald-700">{t('scan.filled')}</p>
      {result && <details className="text-xs"><summary>{t('scan.raw')}</summary><pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words">{result.text}</pre></details>}
    </div>}
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    {pending && !busy && !applied && <button type="button" disabled={disabled} onClick={() => { onApply({ attachment: pending }); setApplied(true); setPdfCount(0); dispose(); }} className="min-h-11 text-sm text-blue-600 underline">{t('scan.attachOnly')}</button>}
  </section>;
}
