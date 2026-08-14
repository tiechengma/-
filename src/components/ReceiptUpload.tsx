import { useRef, useState, type ChangeEvent } from 'react';
import { useApp } from '../store/AppStore';
import { useI18n } from '../i18n';
import { analyzeReceipt, hasApiKey } from '../lib/claude';
import { readImageBase64, readPdfBase64, toAttachment, type Base64Input } from '../lib/files';
import type { Attachment, TransactionDraft } from '../types';

export default function ReceiptUpload({ onPrefill }: { onPrefill: (d: TransactionDraft) => void }) {
  const { categories } = useApp();
  const { t } = useI18n();
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAttachment, setLastAttachment] = useState<Attachment | null>(null);

  const cameraRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setError(null);
    let attachment: Attachment;
    let input: Base64Input;
    try {
      if (file.type === 'application/pdf') {
        const r = await readPdfBase64(file);
        attachment = toAttachment(file.name, r);
        input = r;
      } else {
        const r = await readImageBase64(file);
        attachment = toAttachment(file.name, r);
        input = r;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t('receipt.readErr'));
      return;
    }

    setLastAttachment(attachment);

    if (!hasApiKey()) {
      onPrefill({ kind: 'expense', attachment });
      return;
    }

    setAnalyzing(true);
    try {
      const result = await analyzeReceipt(input, categories);
      onPrefill({ ...result, attachment });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('receipt.analyzeErr'));
    } finally {
      setAnalyzing(false);
    }
  };

  const onInput = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) void handleFile(f);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-800">{t('receipt.title')}</h1>
      <p className="text-sm text-gray-500">{t('receipt.desc')}</p>

      <div className="grid grid-cols-3 gap-3">
        <button
          onClick={() => cameraRef.current?.click()}
          className="flex flex-col items-center gap-2 rounded-2xl bg-emerald-600 py-5 text-white shadow-sm active:bg-emerald-700"
        >
          <span className="text-2xl">📷</span>
          <span className="text-xs">{t('receipt.camera')}</span>
        </button>
        <button
          onClick={() => photoRef.current?.click()}
          className="flex flex-col items-center gap-2 rounded-2xl bg-blue-600 py-5 text-white shadow-sm active:bg-blue-700"
        >
          <span className="text-2xl">⬆️</span>
          <span className="text-xs">{t('receipt.photo')}</span>
        </button>
        <button
          onClick={() => pdfRef.current?.click()}
          className="flex flex-col items-center gap-2 rounded-2xl bg-amber-500 py-5 text-white shadow-sm active:bg-amber-600"
        >
          <span className="text-2xl">📄</span>
          <span className="text-xs">{t('receipt.pdf')}</span>
        </button>
      </div>

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onInput} />
      <input ref={photoRef} type="file" accept="image/*" className="hidden" onChange={onInput} />
      <input ref={pdfRef} type="file" accept="application/pdf" className="hidden" onChange={onInput} />

      {analyzing && <div className="rounded-2xl bg-gray-100 p-4 text-center text-sm text-gray-500">{t('receipt.analyzing')}</div>}

      {error && (
        <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-600">
          <p>{error}</p>
          {lastAttachment && (
            <button
              onClick={() => onPrefill({ kind: 'expense', attachment: lastAttachment })}
              className="mt-2 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-red-600 shadow-sm"
            >
              {t('receipt.manual')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
