import { useI18n, catLabel } from '../i18n';
import type { Category, Kind } from '../types';

interface Props {
  kind: Kind;
  categories: Category[];
  value: string;
  onChange: (id: string) => void;
}

export default function CategoryPicker({ kind, categories, value, onChange }: Props) {
  const { lang } = useI18n();
  const list = categories.filter((c) => c.kind === kind);
  return (
    <div className="grid grid-cols-4 gap-2">
      {list.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onChange(c.id)}
          className={`flex flex-col items-center rounded-xl border p-2 text-xs transition ${
            value === c.id
              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
              : 'border-gray-200 bg-white text-gray-600'
          }`}
        >
          <span className="text-xl leading-none">{c.emoji}</span>
          <span className="mt-1 w-full truncate text-center">{catLabel(c, lang)}</span>
        </button>
      ))}
    </div>
  );
}
