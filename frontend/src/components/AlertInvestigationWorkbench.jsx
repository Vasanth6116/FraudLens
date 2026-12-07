import { useState, useEffect } from 'react';
import { AlertTriangle, Clock, ShieldCheck } from 'lucide-react';
import api from '../api/client';

export default function AlertInvestigationWorkbench({ refreshKey, onAlertUpdated }) {
  const [alerts, setAlerts] = useState([]);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [investigation, setInvestigation] = useState(null);
  const [status, setStatus] = useState('Under Investigation');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAlerts = async () => {
    try {
      const { data } = await api.get('/alerts', { params: { limit: 30 } });
      const list = data.data.alerts;
      setAlerts(list);
      if (list.length > 0 && !selectedAlert) {
        selectAlert(list[0]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const selectAlert = async (alert) => {
    setSelectedAlert(alert);
    setStatus(alert.status === 'OPEN' ? 'Under Investigation' : alert.status);
    setNotes('');
    try {
      const { data } = await api.get(`/investigations/${alert._id}`);
      setInvestigation(data.data);
    } catch {
      setInvestigation(null); // No investigation entries recorded yet
    }
  };

  useEffect(() => {
    loadAlerts();
  }, [refreshKey]);

  const handleDecisionSubmit = async (e) => {
    e.preventDefault();
    if (!selectedAlert || notes.trim().length < 3) return;
    setSubmitting(true);
    try {
      const { data } = await api.patch(`/investigations/${selectedAlert._id}`, { status, notes });
      setInvestigation(data.data);
      setNotes('');
      await loadAlerts();
      onAlertUpdated?.();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update investigation');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Queue */}
      <div className="lg:col-span-5 bg-[#111827] border border-slate-800 rounded-xl p-4 space-y-2 max-h-[650px] overflow-y-auto">
        <h2 className="text-sm font-semibold text-white px-2 pb-2 border-b border-slate-800">
          Prioritized Alert Queue ({alerts.length})
        </h2>
        {alerts.length === 0 ? (
          <p className="text-xs text-slate-400 p-4">No alerts generated yet. Upload a transaction CSV first.</p>
        ) : (
          alerts.map((al) => (
            <button
              key={al._id}
              onClick={() => selectAlert(al)}
              className={`w-full text-left p-3 rounded-lg border transition cursor-pointer ${
                selectedAlert?._id === al._id
                  ? 'bg-indigo-600/15 border-indigo-500'
                  : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-white">{al.transaction_id}</span>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                  al.severity === 'HIGH' ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'
                }`}>
                  Score {al.risk_score}
                </span>
              </div>
              <div className="flex items-center justify-between mt-1.5 text-xs text-slate-400">
                <span>{al.account_id} • ₹{al.transaction?.amount?.toLocaleString() || '—'}</span>
                <span className="text-slate-300 font-medium">{al.status}</span>
              </div>
            </button>
          ))
        )}
      </div>

      {/* Right Investigation Console */}
      <div className="lg:col-span-7 bg-[#111827] border border-slate-800 rounded-xl p-6">
        {!selectedAlert ? (
          <p className="text-sm text-slate-400">Select an alert from the queue to begin investigation.</p>
        ) : (
          <div className="space-y-6">
            <div className="flex items-start justify-between border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-400" />
                  <h3 className="text-lg font-bold text-white font-mono">{selectedAlert.transaction_id}</h3>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Account {selectedAlert.account_id} • {selectedAlert.transaction?.merchant_category} ({selectedAlert.transaction?.transaction_type}) in {selectedAlert.transaction?.location}
                </p>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-rose-400">{selectedAlert.risk_score}/100</div>
                <div className="text-[11px] text-slate-400">
                  RF Prob: {((selectedAlert.transaction?.fraud_probability || 0) * 100).toFixed(1)}% | IF Anomaly: {((selectedAlert.transaction?.anomaly_score || 0) * 100).toFixed(1)}%
                </div>
              </div>
            </div>

            {/* ML Reasons */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Model Risk Factors</h4>
              <ul className="space-y-1.5">
                {selectedAlert.reasons.map((reason, idx) => (
                  <li key={idx} className="text-xs bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-200">
                    • {reason}
                  </li>
                ))}
              </ul>
            </div>

            {/* Analyst Decision Form */}
            <form onSubmit={handleDecisionSubmit} className="space-y-3 bg-slate-900/60 border border-slate-800 rounded-xl p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> Record Analyst Determination
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option value="Under Investigation">Under Investigation</option>
                  <option value="Confirmed Fraud">Confirmed Fraud</option>
                  <option value="False Positive">False Positive</option>
                  <option value="Resolved">Resolved</option>
                </select>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Enter compliance audit rationale..."
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                {submitting ? 'Logging Decision...' : 'Commit Decision to Audit Trail'}
              </button>
            </form>

            {/* Immutable Audit Trail */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Compliance Audit Trail
              </h4>
              {!investigation?.auditTrail?.length ? (
                <p className="text-xs text-slate-500">No analyst actions logged yet.</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {[...investigation.auditTrail].reverse().map((entry, idx) => (
                    <div key={idx} className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs">
                      <div className="flex justify-between text-slate-300 font-medium">
                        <span>{entry.fromStatus} → <strong className="text-indigo-400">{entry.toStatus}</strong></span>
                        <span className="text-slate-500">{new Date(entry.timestamp).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-300 mt-1">"{entry.notes}"</p>
                      <p className="text-[11px] text-slate-500 mt-1">Analyst: {entry.analystName}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}