import { useState } from 'react';
import { useApp } from '../store/AppStore';
import { useI18n, catLabel } from '../i18n';
import AttachmentViewer from './AttachmentViewer';
import type { Attachment, Transaction } from '../types';

const fmt = (n: number) => '¥' + n.toFixed(2);

export default function TransactionList({
  transactions,
  limit,
}: {
  transactions: Transaction[];
  limit?: number;
}) {
  const { categories, deleteTransaction } = useApp();
  const { lang, t } = useI18n();
  const [viewAttachment, setViewAttachment] = useState<Attachment | null>(null);
  const list = limit ? transactions.slice(0, limit) : transactions;

  if (list.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-6 text-center text-sm text-gray-400 shadow-sm">
        {t('list.empty')}
      </div>
    );
  }

  const catMap = new Map(categories.map((c) => [c.id, c]));

  return (
    <>
      <ul className="space-y-2">
        {list.map((tx) => {
          const cat = catMap.get(tx.categoryId);
          const attachment = tx.attachment;
          const sign = tx.kind === 'expense' ? '-' : '+';
          const color = tx.kind === 'expense' ? 'text-red-500' : 'text-emerald-600';
          return (
            <li key={tx.id} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-lg">
                {cat?.emoji ?? '📦'}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-gray-800">
                  {tx.merchant || (cat ? catLabel(cat, lang) : t('list.untitled'))}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-gray-400">
                  <span>{tx.date}</span>
                  {cat && <span>{catLabel(cat, lang)}</span>}
                  {attachment && (
                    <button onClick={() => setViewAttachment(attachment)} className="text-blue-500 underline">
                      📎 {t('list.receipt')}
                    </button>
                  )}
                </div>
                {tx.notes && <div className="truncate text-xs text-gray-400">{tx.notes}</div>}
              </div>
              <div className="text-right">
                <div className={`text-sm font-semibold ${color}`}>
                  {sign}
                  {fmt(tx.amount)}
                </div>
                <button
                  onClick={() => deleteTransaction(tx.id)}
                  className="mt-1 text-xs text-gray-300 hover:text-red-400"
                >
                  {t('list.delete')}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {viewAttachment && (
        <AttachmentViewer attachment={viewAttachment} onClose={() => setViewAttachment(null)} />
      )}
    </>
  );
}
