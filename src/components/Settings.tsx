import { useEffect, useState } from 'react';
import { useApp } from '../store/AppStore';
import { useI18n, type Lang } from '../i18n';
import CategoryManager from './CategoryManager';
import {
  getApiKey,
  setApiKey,
  getModel,
  setModel,
  DEFAULT_MODEL,
  CHEAP_MODEL,
  hasApiKey,
} from '../lib/claude';

const LANG_OPTIONS: { value: Lang; label: string }[] = [
  { value: 'zh', label: '中文' },
  { value: 'en', label: 'English' },
];

export default function Settings() {
  const { budget, updateBudget } = useApp();
  const { lang, setLang, t } = useI18n();
  const [budgetInput, setBudgetInput] = useState(String(budget || ''));
  const [keyInput, setKeyInput] = useState(getApiKey());
  const [model, setModelState] = useState(getModel());
  const [saved, setSaved] = useState('');

  useEffect(() => {
    setBudgetInput(String(budget || ''));
  }, [budget]);

  const flash = (msg: string) => {
    setSaved(msg);
    setTimeout(() => setSaved(''), 2000);
  };

  const saveBudget = async () => {
    const n = parseFloat(budgetInput);
    if (!Number.isFinite(n) || n < 0) return;
    await updateBudget(n);
    flash(t('settings.flashBudget'));
  };

  const saveKey = () => {
    setApiKey(keyInput);
    flash(hasApiKey() ? t('settings.flashKey') : t('settings.flashKeyCleared'));
  };

  const saveModel = () => {
    setModel(model);
    flash(t('settings.flashModel'));
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-800">{t('settings.title')}</h1>

      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700">{t('lang.label')}</h2>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1">
          {LANG_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => setLang(o.value)}
              className={`rounded-lg py-1.5 text-sm font-medium ${
                lang === o.value ? 'bg-white text-gray-700 shadow' : 'text-gray-500'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700">{t('settings.budget')}</h2>
        <div className="flex gap-2">
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={budgetInput}
            onChange={(e) => setBudgetInput(e.target.value)}
            placeholder={t('settings.amountPh')}
            className="flex-1 rounded-lg border border-gray-200 p-2 text-sm"
          />
          <button onClick={saveBudget} className="rounded-lg bg-emerald-600 px-4 text-sm text-white">
            {t('settings.save')}
          </button>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700">{t('settings.aiTitle')}</h2>
        <p className="text-xs text-gray-400">{t('settings.aiDesc')}</p>
        <input
          type="password"
          value={keyInput}
          onChange={(e) => setKeyInput(e.target.value)}
          placeholder={t('settings.keyPh')}
          className="w-full rounded-lg border border-gray-200 p-2 text-sm"
        />
        <div className="flex gap-2">
          <button onClick={saveKey} className="rounded-lg bg-blue-600 px-4 text-sm text-white">
            {t('settings.saveKey')}
          </button>
          <button
            onClick={() => {
              setApiKey('');
              setKeyInput('');
              flash(t('settings.flashKeyCleared'));
            }}
            className="rounded-lg bg-gray-100 px-4 text-sm text-gray-600"
          >
            {t('settings.clear')}
          </button>
        </div>

        <div>
          <label className="mb-1 block text-xs text-gray-400">{t('settings.model')}</label>
          <select
            value={model}
            onChange={(e) => setModelState(e.target.value)}
            className="w-full rounded-lg border border-gray-200 p-2 text-sm"
          >
            <option value={DEFAULT_MODEL}>
              {DEFAULT_MODEL}{t('settings.moreAccurate')}
            </option>
            <option value={CHEAP_MODEL}>
              {CHEAP_MODEL}{t('settings.faster')}
            </option>
          </select>
          <button onClick={saveModel} className="mt-2 rounded-lg bg-gray-100 px-4 py-1.5 text-xs text-gray-600">
            {t('settings.saveModel')}
          </button>
        </div>

        <p className="text-xs text-gray-400">{t('settings.privacy')}</p>
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <CategoryManager />
      </section>

      {saved && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 rounded-full bg-gray-800 px-4 py-2 text-xs text-white">
          {saved}
        </div>
      )}
    </div>
  );
}
