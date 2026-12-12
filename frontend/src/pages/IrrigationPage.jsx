import React, { useCallback, useEffect, useState } from 'react';
import { AlertOctagon, CheckCircle2, Droplets, Power, ShieldAlert, Sliders } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useMode } from '../context/ModeContext';
import { ErrorState, LoadingState, StatusBadge } from '../components/StatusPill';

export default function IrrigationPage() {
  const { mode, isDemo } = useMode();
  const { t } = useLanguage();
  const [statusData, setStatusData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [threshold, setThreshold] = useState(35);
  const [targetMoisture, setTargetMoisture] = useState(55);
  const [autoEnabled, setAutoEnabled] = useState(true);

  const loadIrrigation = useCallback(async () => {
    setError('');
    try {
      const res = await apiRequest(`/irrigation/status?mode=${mode}`);
      setStatusData(res);
      setThreshold(res.config.soil_moisture_threshold);
      setTargetMoisture(res.config.target_soil_moisture);
      setAutoEnabled(res.config.auto_irrigation_enabled);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    setLoading(true);
    loadIrrigation();
  }, [loadIrrigation]);

  async function sendControl(action) {
    setActionMsg('');
    setError('');
    try {
      const res = await apiRequest('/irrigation/control', {
        method: 'POST',
        body: JSON.stringify({ action, mode }),
      });
      setActionMsg(res.message || `Action '${action}' processed.`);
      await loadIrrigation();
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveConfig(e) {
    e.preventDefault();
    setActionMsg('');
    setError('');
    try {
      await apiRequest('/irrigation/config', {
        method: 'PUT',
        body: JSON.stringify({
          soil_moisture_threshold: Number(threshold),
          target_soil_moisture: Number(targetMoisture),
          auto_irrigation_enabled: autoEnabled,
        }),
      });
      setActionMsg('Irrigation thresholds updated.');
      await loadIrrigation();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingState />;
  if (error && !statusData) return <ErrorState message={error} onRetry={loadIrrigation} />;

  const dev = statusData?.device;
  const cfg = statusData?.config;
  const tel = statusData?.latest_telemetry;
  const isPumpOn = dev?.pump_status === 'ON';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t('page.irrigation')}</h1>
          <p className="text-sm text-slate-600">
            Closed-loop soil moisture control with low-water protection (&lt;{cfg?.min_water_level_pct}%), max runtime ({cfg?.max_runtime_seconds}s), and cooldown ({cfg?.cooldown_seconds}s).
          </p>
        </div>
        {dev?.emergency_stop ? (
          <button
            onClick={() => sendControl('reset_emergency_stop')}
            className="rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white shadow-soft hover:bg-amber-700"
          >
            Reset Emergency Stop
          </button>
        ) : (
          <button
            onClick={() => sendControl('emergency_stop')}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-soft hover:bg-rose-700"
          >
            <AlertOctagon className="h-4 w-4" />
            EMERGENCY STOP
          </button>
        )}
      </div>

      {actionMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-900">
          <CheckCircle2 className="h-4 w-4 text-brand-600" />
          {actionMsg}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          <ShieldAlert className="h-4 w-4" />
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pump Status & Manual Override */}
        <div className="rounded-2xl border border-earth-200 bg-white p-6 shadow-card space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Droplets className="h-5 w-5 text-brand-600" />
              Pump Control & Safety Status
            </h2>
            <StatusBadge
              status={dev?.emergency_stop ? 'critical' : isPumpOn ? 'normal' : 'offline'}
              label={dev?.emergency_stop ? 'EMERGENCY STOP' : isPumpOn ? 'PUMP RUNNING' : 'PUMP OFF'}
            />
          </div>

          <div className="grid grid-cols-2 gap-4 rounded-xl bg-earth-50 p-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Current Soil Moisture</p>
              <p className="text-2xl font-extrabold text-slate-900">{tel?.soil_moisture ?? '—'}%</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Tank Water Level</p>
              <p className={`text-2xl font-extrabold ${(tel?.water_level ?? 0) < 15 ? 'text-rose-600' : 'text-brand-700'}`}>
                {tel?.water_level ?? '—'}%
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => sendControl('start')}
              disabled={isPumpOn || Boolean(dev?.emergency_stop)}
              className="btn-interactive inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white shadow-soft hover:bg-brand-700 disabled:opacity-50"
            >
              <Power className="h-4 w-4" />
              Start Pump Manually
            </button>
            <button
              onClick={() => sendControl('stop')}
              disabled={!isPumpOn}
              className="inline-flex items-center gap-2 rounded-xl border border-earth-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-800 hover:bg-earth-50 disabled:opacity-50"
            >
              Stop Pump
            </button>
          </div>

          <p className="text-xs text-slate-500">
            Note: Even manual activation checks that water tank level is ≥ {cfg?.min_water_level_pct}% and {isDemo ? 'Demo node' : 'ESP32 hardware'} is connected.
          </p>
        </div>

        {/* Threshold Configuration */}
        <form onSubmit={saveConfig} className="rounded-2xl border border-earth-200 bg-white p-6 shadow-card space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="h-5 w-5 text-brand-600" />
            Automation Thresholds
          </h2>

          <label className="flex items-center justify-between rounded-xl bg-earth-50 px-4 py-3 text-sm font-semibold text-slate-800">
            <span>Enable Automatic Soil Irrigation</span>
            <input
              type="checkbox"
              checked={autoEnabled}
              onChange={(e) => setAutoEnabled(e.target.checked)}
              className="h-4 w-4 accent-brand-600"
            />
          </label>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700">
              <span>Trigger Pump Below Soil Moisture</span>
              <span className="text-brand-700">{threshold}%</span>
            </div>
            <input
              type="range"
              min="15"
              max="70"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="mt-2 w-full accent-brand-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700">
              <span>Stop Pump at Target Moisture</span>
              <span className="text-brand-700">{targetMoisture}%</span>
            </div>
            <input
              type="range"
              min="25"
              max="85"
              value={targetMoisture}
              onChange={(e) => setTargetMoisture(Number(e.target.value))}
              className="mt-2 w-full accent-brand-600"
            />
          </div>

          <button
            type="submit"
            className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
          >
            Save Automation Settings
          </button>
        </form>
      </div>

      {/* Irrigation History Table */}
      <div className="rounded-2xl border border-earth-200 bg-white p-6 shadow-card">
        <h2 className="text-base font-bold text-slate-900 mb-4">Watering & Safety Event History</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-earth-200 text-slate-500">
              <tr>
                <th className="py-2.5 pr-4">Time</th>
                <th className="py-2.5 pr-4">Trigger</th>
                <th className="py-2.5 pr-4">Action</th>
                <th className="py-2.5 pr-4">Moisture</th>
                <th className="py-2.5 pr-4">Water Used</th>
                <th className="py-2.5">Safety / Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-earth-100">
              {(statusData?.history || []).length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-6 text-center text-slate-400">
                    No irrigation events recorded yet.
                  </td>
                </tr>
              ) : (
                statusData.history.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-4 text-slate-600">{new Date(row.created_at).toLocaleString()}</td>
                    <td className="py-2.5 pr-4 font-semibold capitalize">{row.trigger_type.replace('_', ' ')}</td>
                    <td className="py-2.5 pr-4">
                      <StatusBadge
                        status={row.action === 'blocked' ? 'critical' : row.action === 'started' ? 'warning' : 'normal'}
                        label={row.action}
                      />
                    </td>
                    <td className="py-2.5 pr-4">
                      {row.soil_moisture_before ?? '—'}% → {row.soil_moisture_after ?? '—'}%
                    </td>
                    <td className="py-2.5 pr-4 font-semibold">{row.water_liters_used} L</td>
                    <td className="py-2.5 text-slate-600">{row.safety_note}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
