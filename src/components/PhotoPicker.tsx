import { useRef } from 'react';
import { useI18n } from '../i18n';
import { attachmentDataUrl, readImageBase64, toAttachment } from '../lib/files';
import type { Attachment } from '../types';

const MAX = 3;

interface Props {
  photos: Attachment[];
  onChange: (photos: Attachment[]) => void;
}

export default function PhotoPicker({ photos, onChange }: Props) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const room = MAX - photos.length;
    const selected = Array.from(files).filter((f) => f.type.startsWith('image/')).slice(0, room);
    const added: Attachment[] = [];
    for (const f of selected) {
      try {
        const input = await readImageBase64(f, 1280);
        added.push(toAttachment(f.name, input));
      } catch {
        // 忽略无法读取的图片
      }
    }
    if (added.length) onChange([...photos, ...added]);
  };

  const remove = (i: number) => onChange(photos.filter((_, idx) => idx !== i));

  return (
    <div>
      <label className="mb-1 block text-xs text-gray-400">
        {t('form.photos')} ({photos.length}/{MAX})
      </label>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <div className="flex flex-wrap gap-2">
        {photos.map((p, i) => (
          <div key={i} className="relative h-16 w-16 overflow-hidden rounded-lg border border-gray-200">
            <img src={attachmentDataUrl(p)} alt={p.name} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => remove(i)}
              className="absolute right-0 top-0 flex h-5 w-5 items-center justify-center rounded-bl-lg bg-black/60 text-xs text-white"
            >
              ✕
            </button>
          </div>
        ))}
        {photos.length < MAX && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-gray-300 text-2xl text-gray-400"
          >
            ＋
          </button>
        )}
      </div>
    </div>
  );
}
