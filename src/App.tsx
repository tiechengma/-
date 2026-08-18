import { useState } from 'react';
import Dashboard from './components/Dashboard';
import TransactionForm from './components/TransactionForm';
import Settings from './components/Settings';
import MapView from './components/MapView';
import { useI18n } from './i18n';
import type { MessageKey } from './i18n';
import type { Transaction } from './types';

type Tab = 'home' | 'add' | 'map' | 'settings';

const TABS: { key: Tab; labelKey: MessageKey; icon: string }[] = [
  { key: 'home', labelKey: 'tabs.home', icon: '🏠' },
  { key: 'add', labelKey: 'tabs.add', icon: '➕' },
  { key: 'map', labelKey: 'tabs.map', icon: '🗺️' },
  { key: 'settings', labelKey: 'tabs.settings', icon: '⚙️' },
];

export default function App() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('home');
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [formNonce, setFormNonce] = useState(0);

  const openAdd = () => {
    setEditing(null);
    setFormNonce((n) => n + 1);
    setTab('add');
  };

  const openEdit = (tx: Transaction) => {
    setEditing(tx);
    setFormNonce((n) => n + 1);
    setTab('add');
  };

  const handleSaved = () => {
    setEditing(null);
    setTab('home');
  };

  return (
    <div className="mx-auto flex h-full max-w-md flex-col bg-gray-50">
      {tab === 'map' ? (
        <div className="min-h-0 flex-1">
          <MapView onEdit={openEdit} />
        </div>
      ) : (
        <main className="flex-1 overflow-y-auto px-4 py-5 pb-24">
          {tab === 'home' && <Dashboard onEdit={openEdit} />}
          {tab === 'add' && <TransactionForm key={formNonce} transaction={editing} onSaved={handleSaved} />}
          {tab === 'settings' && <Settings />}
        </main>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-[900] mx-auto max-w-md border-t border-gray-200 bg-white">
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
