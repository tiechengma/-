import { useState } from 'react';
import { useApp } from '../store/AppStore';
import { useI18n, catLabel } from '../i18n';
import AttachmentViewer from './AttachmentViewer';
import { attachmentDataUrl } from '../lib/files';
import type { Attachment, Transaction } from '../types';

const fmt = (n: number) => '$' + n.toFixed(2);

export default function TransactionList({
  transactions,
  limit,
  onEdit,
}: {
  transactions: Transaction[];
  limit?: number;
  onEdit?: (tx: Transaction) => void;
}) {
  const { categories, deleteTransaction } = useApp();
  const { lang, t } = useI18n();
  const [viewAttachment, setViewAttachment] = useState<Attachment | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const togglePhotos = (id: string) => setExpandedIds((previous) => {
    const next = new Set(previous);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const list = limit ? transactions.slice(0, limit) : transactions;

  const handleDelete = async (id: string) => {
    if (!window.confirm(t('list.deleteConfirm'))) return;
    setDeleteError('');
    try {
      await deleteTransaction(id);
    } catch {
      setDeleteError(t('list.deleteErr'));
    }
  };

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
          const photos = tx.photos ?? [];
          const expanded = expandedIds.has(tx.id);
          const photosId = `photos-${tx.id}`;
          const sign = tx.kind === 'expense' ? '-' : '+';
          const color = tx.kind === 'expense' ? 'text-red-500' : 'text-emerald-600';
          return (
            <li key={tx.id} className="cursor-pointer rounded-2xl bg-white p-3 shadow-sm" onClick={(event) => {
                if (event.target instanceof Element && event.target.closest('button')) return;
                togglePhotos(tx.id);
              }}>
              <div className="flex items-center gap-3">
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
                {tx.rating != null && (
                  <div className="flex items-center gap-1 text-xs">
                    <span className="text-amber-400">★</span>
                    <span className="text-gray-500">{tx.rating.toFixed(1)}</span>
                  </div>
                )}
                {(tx.location || tx.receiptAddress) && (
                  <div className="truncate text-xs text-gray-400">📍 {tx.receiptAddress || tx.location?.address}</div>
                )}
                {tx.notes && <div className="truncate text-xs text-gray-400">{tx.notes}</div>}
                <button type="button" aria-expanded={expanded} aria-controls={photosId}
                  onClick={() => togglePhotos(tx.id)} className="mt-1 min-h-11 text-xs text-gray-500">
                  {t('list.photoCount', { count: String(photos.length) })} <span aria-hidden="true">{expanded ? '▴' : '▾'}</span>
                </button>
              </div>
              <div className="text-right">
                <div className={`text-sm font-semibold ${color}`}>
                  {sign}
                  {fmt(tx.amount)}
                </div>
                <div className="mt-1 flex justify-end gap-2">
                  {onEdit && (
                    <button
                      onClick={() => onEdit(tx)}
                      className="text-xs text-gray-300 hover:text-emerald-500"
                    >
                      {t('list.edit')}
                    </button>
                  )}
                  <button
                    onClick={() => void handleDelete(tx.id)}
                    className="text-xs text-gray-300 hover:text-red-400"
                  >
                    {t('list.delete')}
                  </button>
                </div>
              </div>
              </div>
              <div id={photosId} hidden={!expanded}>
                <div className="mt-3 border-t border-gray-100 pt-3">
                  {photos.length ? (
                    <div className="grid grid-cols-3 gap-2">
                      {photos.map((photo, index) => (
                        <button key={`${index}-${photo.name}`} type="button"
                          aria-label={t('list.previewPhoto', { name: photo.name })}
                          onClick={() => setViewAttachment(photo)}
                          className="aspect-square overflow-hidden rounded-lg border border-gray-200 focus-visible:ring-2 focus-visible:ring-emerald-500">
                          <img src={expanded ? attachmentDataUrl(photo) : undefined} alt={photo.name}
                            loading="lazy" className="h-full w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  ) : <p className="text-sm text-gray-400">{t('list.noPhotos')}</p>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {deleteError && <div className="mt-2 rounded-xl bg-red-50 p-3 text-sm text-red-600">{deleteError}</div>}

      {viewAttachment && (
        <AttachmentViewer attachment={viewAttachment} onClose={() => setViewAttachment(null)} />
      )}
    </>
  );
}
