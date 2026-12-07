import { useState, useEffect } from 'react';
import { UploadCloud, Activity, ShieldAlert, IndianRupee, CheckCircle2, RefreshCw } from 'lucide-react';
import api from '../api/client';

export default function OverviewAndUpload({ onDataUpdated }) {
  const [analytics, setAnalytics] = useState(null);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadReport, setUploadReport] = useState(null);
  const [error, setError] = useState('');

  const fetchAnalytics = async () => {
    try {
      const { data } = await api.get('/analytics/overview');
      setAnalytics(data.data);
    } catch (err) {
      console.error('Failed to load analytics', err);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setError('');
    setUploadReport(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await api.post('/transactions/upload', formData);
      setUploadReport(data.data.summary);
      setFile(null);
      await fetchAnalytics();
      onDataUpdated?.();
    } catch (err) {
      setError(err.response?.data?.message || 'CSV upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleRescore = async () => {
    setUploading(true);
    try {
      const { data } = await api.post('/transactions/rescore-pending');
      setUploadReport({ rescore: data.data });
      await fetchAnalytics();
      onDataUpdated?.();
    } catch (err) {
      setError(err.response?.data?.message || 'Rescore failed');
    } finally {
      setUploading(false);
    }
  };

  const kpis = analytics?.kpis || { totalTransactions: 0, totalVolume: 0, avgRiskScore: 0 };
  const riskMap = Object.fromEntries((analytics?.riskDistribution || []).map((r) => [r._id, r.count]));
  const openAlerts = (analytics?.alertsByStatus || []).find((a) => a._id === 'OPEN')?.count || 0;

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Monitored Transactions" value={kpis.totalTransactions.toLocaleString()} icon={<Activity className="w-5 h-5 text-indigo-400" />} />
        <KpiCard title="Processed Volume" value={`₹${kpis.totalVolume.toLocaleString()}`} icon={<IndianRupee className="w-5 h-5 text-emerald-400" />} />
        <KpiCard title="High-Risk Flagged" value={riskMap.HIGH_RISK || 0} subtitle={`${riskMap.MEDIUM_RISK || 0} Medium Risk`} icon={<ShieldAlert className="w-5 h-5 text-rose-400" />} />
        <KpiCard title="Open Investigation Alerts" value={openAlerts} subtitle={`Avg Risk Score: ${kpis.avgRiskScore}/100`} icon={<CheckCircle2 className="w-5 h-5 text-amber-400" />} />
      </div>

      {/* CSV Ingestion & Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#111827] border border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">Batch Transaction CSV Ingestion</h2>
              <p className="text-xs text-slate-400">Parses, validates, deduplicates, and scores via FastAPI ML Risk Engine</p>
            </div>
            <button
              onClick={handleRescore}
              disabled={uploading}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Rescore Pending
            </button>
          </div>

          <form onSubmit={handleUpload} className="space-y-4">
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-700 hover:border-indigo-500/60 rounded-xl p-6 cursor-pointer bg-slate-900/40 transition">
              <UploadCloud className="w-8 h-8 text-indigo-400 mb-2" />
              <span className="text-sm font-medium text-slate-200">
                {file ? file.name : 'Click to select transaction batch (.csv)'}
              </span>
              <span className="text-xs text-slate-500 mt-1">
                Required columns: transaction_id, account_id, amount, account_avg_amount, merchant_category, transaction_type
              </span>
              <input
                type="file"
                accept=".csv"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>

            <button
              type="submit"
              disabled={!file || uploading}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-sm font-medium rounded-lg transition cursor-pointer"
            >
              {uploading ? 'Running ML Inference...' : 'Ingest & Score Batch'}
            </button>
          </form>

          {error && <p className="mt-3 text-sm text-rose-400">{error}</p>}

          {uploadReport && (
            <div className="mt-4 p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 space-y-1">
              <p className="font-semibold text-emerald-300">Batch Processing Summary</p>
              {uploadReport.rescore ? (
                <p>Scored {uploadReport.rescore.scoredCount} pending rows in {uploadReport.rescore.latencyMs}ms ({uploadReport.rescore.alertsCreated} alerts created).</p>
              ) : (
                <>
                  <p>Total Rows: {uploadReport.totalRows} | Inserted: {uploadReport.insertedCount} | Duplicates Skipped: {uploadReport.duplicateCount} | Invalid: {uploadReport.invalidCount}</p>
                  <p>ML Status: <strong>{uploadReport.ml?.mlStatus}</strong> ({uploadReport.ml?.scoredCount || 0} scored in {uploadReport.ml?.latencyMs || 0}ms, {uploadReport.ml?.alertsCreated || 0} alerts generated)</p>
                </>
              )}
            </div>
          )}
        </div>

        {/* High-Risk Merchant Categories */}
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-6">
          <h2 className="text-base font-semibold text-white mb-1">Flagged Exposure by Category</h2>
          <p className="text-xs text-slate-400 mb-4">Medium & High Risk volume distribution</p>
          <div className="space-y-3">
            {(analytics?.flaggedByCategory || []).length === 0 ? (
              <p className="text-xs text-slate-500">No flagged transactions recorded yet.</p>
            ) : (
              analytics.flaggedByCategory.map((cat) => (
                <div key={cat._id} className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-200">{cat._id}</p>
                    <p className="text-xs text-slate-400">{cat.flaggedCount} flagged txns</p>
                  </div>
                  <span className="text-sm font-semibold text-rose-400">₹{Math.round(cat.flaggedVolume).toLocaleString()}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ title, value, subtitle, icon }) {
  return (
    <div className="bg-[#111827] border border-slate-800 rounded-xl p-5">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-slate-400">{title}</span>
        {icon}
      </div>
      <div className="text-2xl font-bold text-white">{value}</div>
      {subtitle && <div className="text-xs text-slate-400 mt-1">{subtitle}</div>}
    </div>
  );
}