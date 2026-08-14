import { useState } from 'react';
import Dashboard from './components/Dashboard';
import TransactionForm from './components/TransactionForm';
import ReceiptUpload from './components/ReceiptUpload';
import Settings from './components/Settings';
import { useI18n } from './i18n';
import type { MessageKey } from './i18n';
import type { TransactionDraft } from './types';

type Tab = 'home' | 'add' | 'receipt' | 'settings';

const TABS: { key: Tab; labelKey: MessageKey; icon: string }[] = [
  { key: 'home', labelKey: 'tabs.home', icon: '🏠' },
  { key: 'add', labelKey: 'tabs.add', icon: '➕' },
  { key: 'receipt', labelKey: 'tabs.receipt', icon: '🧾' },
  { key: 'settings', labelKey: 'tabs.settings', icon: '⚙️' },
];

export default function App() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('home');
  const [draft, setDraft] = useState<TransactionDraft | null>(null);
  const [formNonce, setFormNonce] = useState(0);

  const openAdd = () => {
    setDraft(null);
    setFormNonce((n) => n + 1);
    setTab('add');
  };

  const handlePrefill = (d: TransactionDraft) => {
    setDraft(d);
    setFormNonce((n) => n + 1);
    setTab('add');
  };

  const handleSaved = () => {
    setDraft(null);
    setTab('home');
  };

  return (
    <div className="mx-auto flex h-full max-w-md flex-col bg-gray-50">
      <main className="flex-1 overflow-y-auto px-4 py-5 pb-24">
        {tab === 'home' && <Dashboard />}
        {tab === 'add' && <TransactionForm key={formNonce} initial={draft} onSaved={handleSaved} />}
        {tab === 'receipt' && <ReceiptUpload onPrefill={handlePrefill} />}
        {tab === 'settings' && <Settings />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 mx-auto max-w-md border-t border-gray-200 bg-white">
        <div className="flex">
          {TABS.map((tabItem) => (
            <button
              key={tabItem.key}
              onClick={() => (tabItem.key === 'add' ? openAdd() : setTab(tabItem.key))}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-xs ${
                tab === tabItem.key ? 'text-emerald-600' : 'text-gray-500'
              }`}
            >
              <span className="text-xl leading-none">{tabItem.icon}</span>
              <span>{t(tabItem.labelKey)}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
