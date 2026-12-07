import { useState, useEffect } from 'react';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';
import api from '../api/client';

const RISK_BADGES = {
  HIGH_RISK: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  MEDIUM_RISK: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  LOW_RISK: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  PENDING: 'bg-slate-700/40 text-slate-300 border-slate-600',
};

export default function TransactionExplorer({ refreshKey }) {
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [prediction, setPrediction] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const loadTransactions = async (page = 1) => {
    setLoading(true);
    try {
      const params = { page, limit: 12 };
      if (prediction) params.prediction = prediction;
      if (search.trim()) params.search = search.trim();
      const { data } = await api.get('/transactions', { params });
      setTransactions(data.data.transactions);
      setPagination(data.data.pagination);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions(1);
  }, [prediction, refreshKey]);

  return (
    <div className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {['', 'HIGH_RISK', 'MEDIUM_RISK', 'LOW_RISK'].map((level) => (
            <button
              key={level || 'ALL'}
              onClick={() => setPrediction(level)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                prediction === level
                  ? 'bg-indigo-600 border-indigo-500 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-600'
              }`}
            >
              {level ? level.replace('_', ' ') : 'ALL TRANSACTIONS'}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadTransactions(1);
          }}
          className="relative w-full md:w-72"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search TXN ID, Account, City..."
            className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
          />
        </form>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
              <th className="py-3 px-3">Transaction / Account</th>
              <th className="py-3 px-3">Amount (vs Avg)</th>
              <th className="py-3 px-3">Channel / Merchant</th>
              <th className="py-3 px-3">Risk Score</th>
              <th className="py-3 px-3">Classification</th>
              <th className="py-3 px-3">Primary ML Explanation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 text-xs">
            {loading ? (
              <tr><td colSpan="6" className="py-8 text-center text-slate-400">Loading transactions...</td></tr>
            ) : transactions.length === 0 ? (
              <tr><td colSpan="6" className="py-8 text-center text-slate-400">No transactions match your filter.</td></tr>
            ) : (
              transactions.map((tx) => (
                <tr key={tx._id} className="hover:bg-slate-900/50">
                  <td className="py-3 px-3">
                    <div className="font-mono font-semibold text-white">{tx.transaction_id}</div>
                    <div className="text-slate-400">{tx.account_id} • {tx.location}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-semibold text-slate-100">₹{tx.amount.toLocaleString()}</div>
                    <div className="text-slate-400">Avg ₹{tx.account_avg_amount.toLocaleString()}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="text-slate-200">{tx.merchant_category}</div>
                    <div className="text-slate-400">{tx.transaction_type} • {tx.tx_count_24h} tx/24h</div>
                  </td>
                  <td className="py-3 px-3 font-mono font-bold text-sm text-white">
                    {tx.risk_score !== null ? `${tx.risk_score}/100` : '—'}
                  </td>
                  <td className="py-3 px-3">
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-medium border ${RISK_BADGES[tx.prediction]}`}>
                      {tx.prediction}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-300 max-w-xs">
                    {tx.reasons?.[0] || 'Awaiting ML scoring'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between pt-2 text-xs text-slate-400">
        <span>Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total)</span>
        <div className="flex gap-2">
          <button
            disabled={pagination.page <= 1}
            onClick={() => loadTransactions(pagination.page - 1)}
            className="p-1.5 rounded bg-slate-900 border border-slate-700 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => loadTransactions(pagination.page + 1)}
            className="p-1.5 rounded bg-slate-900 border border-slate-700 disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}