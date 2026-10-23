import { useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { attachmentDataUrl, readImageBase64, toAttachment } from '../lib/files';
import type { Attachment } from '../types';

const MAX = 3;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

interface Props {
  photos: Attachment[];
  onChange: (photos: Attachment[]) => void;
  onProcessingChange?: (processing: boolean) => void;
}

export default function PhotoPicker({ photos, onChange, onProcessingChange }: Props) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const addFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setProcessing(true);
    onProcessingChange?.(true);
    setError('');

    const room = MAX - photos.length;
    const selected = Array.from(files).filter((file) => file.type.startsWith('image/')).slice(0, room);
    const added: Attachment[] = [];

    let failed = false;
    try {
      for (const file of selected) {
        if (file.size > MAX_IMAGE_BYTES) {
          setError(t('file.tooLarge', { size: String(MAX_IMAGE_BYTES / 1024 / 1024) }));
          continue;
        }
        try {
          const input = await readImageBase64(file, 1280);
          added.push(toAttachment(file.name, input));
        } catch {
          failed = true;
        }
      }
      if (added.length) onChange([...photos, ...added]);
      if (failed) setError(t('photo.readErr'));
    } catch {
      setError(t('photo.readErr'));
    } finally {
      setProcessing(false);
      onProcessingChange?.(false);
    }
  };

  const remove = (index: number) => onChange(photos.filter((_, itemIndex) => itemIndex !== index));

  return (
    <div>
      <label className="mb-1 block text-xs text-gray-400">
        {t('form.photos')} ({photos.length}/{MAX})
      </label>
      <p className="mb-2 text-xs text-gray-500">{t('photo.privacy')}</p>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        disabled={processing}
        className="hidden"
        onChange={(event) => {
          void addFiles(event.target.files);
          event.target.value = '';
        }}
      />
      <div className="flex flex-wrap gap-2">
        {photos.map((photo, index) => (
          <div key={`${photo.name}-${index}`} className="relative h-16 w-16 overflow-hidden rounded-lg border border-gray-200">
            <img src={attachmentDataUrl(photo)} alt={photo.name} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => remove(index)}
              className="absolute right-0 top-0 flex h-5 w-5 items-center justify-center rounded-bl-lg bg-black/60 text-xs text-white"
            >
              ×
            </button>
          </div>
        ))}
        {photos.length < MAX && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={processing}
            className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-gray-300 text-2xl text-gray-400 disabled:opacity-50"
          >
            {processing ? '…' : '+'}
          </button>
        )}
      </div>
      {error && <div className="mt-2 text-xs text-red-500">{error}</div>}
    </div>
  );
}
