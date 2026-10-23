import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const root = document.getElementById('root');
    const scrollArea = root?.querySelector('main');
    const previousOverflow = document.body.style.overflow;
    const previousScrollOverflow = scrollArea?.style.overflow;
    document.body.style.overflow = 'hidden';
    if (scrollArea) scrollArea.style.overflow = 'hidden';
    dialog?.showModal();
    return () => {
      dialog?.close();
      document.body.style.overflow = previousOverflow;
      if (scrollArea) scrollArea.style.overflow = previousScrollOverflow ?? '';
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, []);

  useEffect(() => {
    if (!isPdf) return;
    const url = attachmentToObjectUrl(attachment);
    setPdfUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [attachment, isPdf]);

  return createPortal(
    <dialog ref={dialogRef} className="attachment-viewer" aria-label={attachment.name}
      onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={onClose}>
      <div className="flex shrink-0 items-center justify-between gap-2 pb-3 text-white">
        <span className="truncate text-sm">{attachment.name}</span>
        <button type="button" autoFocus onClick={(event) => { event.stopPropagation(); onClose(); }} className="min-h-11 min-w-11 shrink-0 rounded-full bg-white/20 px-4 text-sm">
          <span aria-hidden="true">✕ </span>{t('viewer.close')}
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        {isPdf ? (
          pdfUrl ? (
            <iframe src={pdfUrl} title={attachment.name} sandbox="" onClick={(event) => event.stopPropagation()} className="h-full w-full rounded-xl bg-white" />
          ) : (
            <span className="text-white">{t('viewer.loading')}</span>
          )
        ) : (
          <img src={imgSrc} alt={attachment.name} onClick={(event) => event.stopPropagation()} className="block max-h-full max-w-full rounded-xl" />
        )}
      </div>
    </dialog>, document.body,
  );
}
