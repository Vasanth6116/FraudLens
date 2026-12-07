import { useState, useEffect } from 'react';
import { ShieldAlert, LayoutDashboard, ListOrdered, BellRing, LogOut } from 'lucide-react';
import api from './api/client';
import AuthScreen from './components/AuthScreen';
import OverviewAndUpload from './components/OverviewAndUpload';
import TransactionExplorer from './components/TransactionExplorer';
import AlertInvestigationWorkbench from './components/AlertInvestigationWorkbench';

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const token = localStorage.getItem('fraudlens_token');
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    api.get('/auth/me')
      .then((res) => setUser(res.data.data.user))
      .catch(() => localStorage.removeItem('fraudlens_token'))
      .finally(() => setCheckingAuth(false));

    const onLogout = () => setUser(null);
    window.addEventListener('auth-logout', onLogout);
    return () => window.removeEventListener('auth-logout', onLogout);
  }, []);

  if (checkingAuth) {
    return <div className="min-h-screen flex items-center justify-center text-slate-400 text-sm">Initializing FraudLens Console...</div>;
  }

  if (!user) {
    return <AuthScreen onAuthSuccess={setUser} />;
  }

  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-200">
      {/* Top Institutional Navbar */}
      <header className="border-b border-slate-800 bg-[#0d1320] sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-6 h-6 text-indigo-400" />
            <span className="font-bold text-white tracking-tight">FraudLens</span>
            <span className="hidden sm:inline text-[11px] px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
              RISK OPS v1.0
            </span>
          </div>

          <nav className="flex items-center gap-1 sm:gap-2">
            <NavTab active={activeTab === 'overview'} onClick={() => setActiveTab('overview')} icon={<LayoutDashboard className="w-4 h-4" />} label="Overview & Upload" />
            <NavTab active={activeTab === 'transactions'} onClick={() => setActiveTab('transactions')} icon={<ListOrdered className="w-4 h-4" />} label="Transactions" />
            <NavTab active={activeTab === 'alerts'} onClick={() => setActiveTab('alerts')} icon={<BellRing className="w-4 h-4" />} label="Alert Workbench" />
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden md:block text-right">
              <div className="text-xs font-medium text-white">{user.name}</div>
              <div className="text-[10px] text-slate-400">{user.role}</div>
            </div>
            <button
              onClick={() => {
                localStorage.removeItem('fraudlens_token');
                setUser(null);
              }}
              title="Sign Out"
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Active View */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'overview' && <OverviewAndUpload onDataUpdated={triggerRefresh} />}
        {activeTab === 'transactions' && <TransactionExplorer refreshKey={refreshKey} />}
        {activeTab === 'alerts' && <AlertInvestigationWorkbench refreshKey={refreshKey} onAlertUpdated={triggerRefresh} />}
      </main>
    </div>
  );
}

function NavTab({ active, onClick, icon, label }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
        active ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}