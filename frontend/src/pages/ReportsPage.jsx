import React, { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiRequest, downloadCsvReport } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useMode } from '../context/ModeContext';
import { ErrorState, LoadingState } from '../components/StatusPill';

export default function ReportsPage() {
  const { mode } = useMode();
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(`/reports/overview?mode=${mode}`);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadReports} />;

  const perf = data?.performance || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t('page.reports')}</h1>
          <p className="text-sm text-slate-600">Export sensor telemetry, irrigation logs, and alert histories to CSV.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => downloadCsvReport('sensors', mode)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-700"
          >
            <Download className="h-3.5 w-3.5" /> Sensors CSV
          </button>
          <button
            onClick={() => downloadCsvReport('irrigation', mode)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-white px-3.5 py-2 text-xs font-bold text-brand-800 hover:bg-brand-50"
          >
            <Download className="h-3.5 w-3.5" /> Irrigation CSV
          </button>
          <button
            onClick={() => downloadCsvReport('alerts', mode)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-earth-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-earth-50"
          >
            <Download className="h-3.5 w-3.5" /> Alerts CSV
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-earth-200 bg-white p-5 shadow-card">
          <p className="text-xs text-slate-500">Total Readings</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{perf.total_readings ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-earth-200 bg-white p-5 shadow-card">
          <p className="text-xs text-slate-500">Irrigation Cycles</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{perf.irrigation_cycles ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-earth-200 bg-white p-5 shadow-card">
          <p className="text-xs text-slate-500">Avg Plant Health</p>
          <p className="mt-1 text-2xl font-extrabold text-brand-700">
            {perf.average_plant_health !== null && perf.average_plant_health !== undefined ? `${perf.average_plant_health}%` : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-earth-200 bg-white p-5 shadow-card">
          <p className="text-xs text-slate-500">Total Water Logged</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{perf.total_water_liters ?? 0} L</p>
        </div>
      </div>

      <div className="rounded-2xl border border-earth-200 bg-white p-6 shadow-card">
        <h2 className="text-base font-bold text-slate-900 mb-3">Recent Sensor History</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-earth-200 text-slate-500">
              <tr>
                <th className="py-2 pr-3">Timestamp</th>
                <th className="py-2 pr-3">Device</th>
                <th className="py-2 pr-3">Temp</th>
                <th className="py-2 pr-3">Humidity</th>
                <th className="py-2 pr-3">Soil</th>
                <th className="py-2 pr-3">Light</th>
                <th className="py-2 pr-3">Tank</th>
                <th className="py-2">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-earth-100">
              {(data?.sensor_history || []).slice(0, 15).map((r) => (
                <tr key={r.id}>
                  <td className="py-2 pr-3 text-slate-600">{new Date(r.recorded_at).toLocaleString()}</td>
                  <td className="py-2 pr-3 font-mono">{r.device_id}</td>
                  <td className="py-2 pr-3">{r.temperature}°C</td>
                  <td className="py-2 pr-3">{r.humidity}%</td>
                  <td className="py-2 pr-3">{r.soil_moisture}%</td>
                  <td className="py-2 pr-3">{r.light_intensity} lux</td>
                  <td className="py-2 pr-3">{r.water_level}%</td>
                  <td className="py-2 uppercase font-bold text-amber-700">{r.data_source}</td>
                </tr>
              ))}
              {(data?.sensor_history || []).length === 0 && (
                <tr><td colSpan="8" className="py-6 text-center text-slate-400">No sensor records in this mode yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
