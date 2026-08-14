import { useState } from 'react';
import { useApp } from '../store/AppStore';
import { useI18n, catLabel } from '../i18n';
import type { MessageKey } from '../i18n';
import type { Category, Kind } from '../types';

const EMOJIS = [
  '🍔', '⛽', '🏠', '🎓', '📚', '🛒', '🚗', '🎮', '👕', '💻', '💳', '🏥', '✈️', '📦',
  '💵', '💰', '💼', '🏦', '🎁', '🧾', '🍜', '☕', '🎬', '🚌', '🐾',
];

export default function CategoryManager() {
  const { categories, addCategory } = useApp();
  const { t } = useI18n();
  const [showForm, setShowForm] = useState(false);
  const [kind, setKind] = useState<Kind>('expense');
  const [emoji, setEmoji] = useState('📦');
  const [name, setName] = useState('');
  const [nameEn, setNameEn] = useState('');

  const expense = categories.filter((c) => c.kind === 'expense');
  const income = categories.filter((c) => c.kind === 'income');

  const submit = async () => {
    if (!name.trim()) return;
    await addCategory({ kind, emoji, name: name.trim(), nameEn: nameEn.trim() || name.trim() });
    setName('');
    setNameEn('');
    setShowForm(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">{t('cat.manage')}</h3>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs text-white"
        >
          {showForm ? t('cat.collapse') : '＋ ' + t('cat.add')}
        </button>
      </div>

      {showForm && (
        <div className="space-y-3 rounded-2xl border border-gray-200 p-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-gray-100 p-1">
            <button
              type="button"
              onClick={() => setKind('expense')}
              className={`rounded-lg py-1.5 text-xs font-medium ${kind === 'expense' ? 'bg-white text-red-500 shadow' : 'text-gray-500'}`}
            >
              {t('kind.expense')}
            </button>
            <button
              type="button"
              onClick={() => setKind('income')}
              className={`rounded-lg py-1.5 text-xs font-medium ${kind === 'income' ? 'bg-white text-emerald-600 shadow' : 'text-gray-500'}`}
            >
              {t('kind.income')}
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs text-gray-400">{t('cat.icon')}</label>
            <div className="flex flex-wrap gap-1">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEmoji(e)}
                  className={`rounded-lg p-1 text-xl ${emoji === e ? 'bg-emerald-100 ring-2 ring-emerald-400' : ''}`}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-gray-400">{t('cat.name')}</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('cat.namePh')}
              className="w-full rounded-lg border border-gray-200 p-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-gray-400">{t('cat.nameEn')}</label>
            <input
              type="text"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder={t('cat.nameEnPh')}
              className="w-full rounded-lg border border-gray-200 p-2 text-sm"
            />
          </div>

          <button onClick={submit} className="w-full rounded-xl bg-emerald-600 py-2 text-sm text-white">
            {t('cat.save')}
          </button>
        </div>
      )}

      <CategoryGroup titleKey="kind.expense" list={expense} />
      <CategoryGroup titleKey="kind.income" list={income} />
    </div>
  );
}

function CategoryGroup({ titleKey, list }: { titleKey: MessageKey; list: Category[] }) {
  const { lang, t } = useI18n();
  return (
    <div>
      <div className="mb-1 text-xs text-gray-400">{t(titleKey)}</div>
      <div className="flex flex-wrap gap-2">
        {list.map((c) => (
          <span key={c.id} className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs text-gray-700 shadow-sm">
            <span>{c.emoji}</span>
            <span>{catLabel(c, lang)}</span>
            {!c.isDefault && <span className="rounded bg-emerald-100 px-1 text-[10px] text-emerald-600">{t('cat.custom')}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}
