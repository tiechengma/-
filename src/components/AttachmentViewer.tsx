import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import type { Attachment } from '../types';
import { attachmentDataUrl, attachmentToObjectUrl } from '../lib/files';

interface Props {
  attachment: Attachment;
  onClose: () => void;
}

export default function AttachmentViewer({ attachment, onClose }: Props) {
  const { t } = useI18n();
  const isPdf = attachment.mime === 'application/pdf';
  const [pdfUrl, setPdfUrl] = useState('');
  const imgSrc = isPdf ? '' : attachmentDataUrl(attachment);

  useEffect(() => {
    if (!isPdf) return;
    const url = attachmentToObjectUrl(attachment);
    setPdfUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [attachment, isPdf]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/80" onClick={onClose}>
      <div className="flex items-center justify-between gap-2 p-4 text-white">
        <span className="truncate text-sm">{attachment.name}</span>
        <button onClick={onClose} className="shrink-0 rounded-full bg-white/20 px-3 py-1 text-sm">
          {t('viewer.close')}
        </button>
      </div>
      <div className="flex flex-1 items-center justify-center p-4" onClick={(e) => e.stopPropagation()}>
        {isPdf ? (
          pdfUrl ? (
            <iframe src={pdfUrl} title={attachment.name} sandbox="" className="h-full w-full rounded-xl bg-white" />
          ) : (
            <span className="text-white">{t('viewer.loading')}</span>
          )
        ) : (
          <img src={imgSrc} alt={attachment.name} className="max-h-full max-w-full rounded-xl object-contain" />
        )}
      </div>
    </div>
  );
}
