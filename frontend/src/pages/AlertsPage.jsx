import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Check } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useMode } from '../context/ModeContext';
import { ErrorState, LoadingState, StatusBadge } from '../components/StatusPill';

export default function AlertsPage() {
  const { mode } = useMode();
  const { t } = useLanguage();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAlerts = useCallback(async () => {
    setError('');
    try {
      const res = await apiRequest(`/alerts?mode=${mode}`);
      setAlerts(res.alerts || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    setLoading(true);
    loadAlerts();
  }, [loadAlerts]);

  async function acknowledge(id) {
    await apiRequest(`/alerts/${id}/acknowledge`, { method: 'POST' });
    loadAlerts();
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadAlerts} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{t('page.alerts')}</h1>
        <p className="text-sm text-slate-600">
          Monitors soil dryness, high temperature, low humidity, empty water tank, ESP32 disconnects, sensor faults, and pump overruns.
        </p>
      </div>

      {alerts.length === 0 ? (
        <div className="rounded-2xl border border-earth-200 bg-white p-10 text-center shadow-card">
          <Bell className="mx-auto h-8 w-8 text-brand-500" />
          <p className="mt-2 text-sm font-semibold text-slate-700">No active alerts in {mode.toUpperCase()} mode.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-earth-200 bg-white p-5 shadow-card">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <StatusBadge status={a.severity === 'critical' ? 'critical' : a.severity === 'warning' ? 'warning' : 'normal'} label={a.severity} />
                  <span className="text-xs font-mono text-slate-400">{a.alert_type}</span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{a.title}</h3>
                <p className="text-xs text-slate-600">{a.message}</p>
                <p className="text-[11px] text-slate-400">{new Date(a.created_at).toLocaleString()}</p>
              </div>
              {a.acknowledged ? (
                <span className="inline-flex items-center gap-1 rounded-xl bg-earth-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                  <Check className="h-3.5 w-3.5" /> Acknowledged
                </span>
              ) : (
                <button
                  onClick={() => acknowledge(a.id)}
                  className="rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-700"
                >
                  Acknowledge
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
