import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  Droplets,
  Leaf,
  Play,
  RefreshCw,
  Sparkles,
  Sun,
  Thermometer,
  Waves,
  Wind,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useMode } from '../context/ModeContext';
import { EmptyHardwareState, ErrorState, LoadingState, StatusBadge } from '../components/StatusPill';

function evaluateSensorStatus(key, val) {
  if (val === null || val === undefined) return { status: 'offline', label: 'No Data' };
  const rules = {
    temperature: { ok: [18, 31], warn: [14, 35] },
    humidity: { ok: [50, 80], warn: [40, 88] },
    soil_moisture: { ok: [38, 72], warn: [28, 82] },
    light_intensity: { ok: [200, 1000], warn: [100, 1200] },
    water_level: { ok: [30, 100], warn: [15, 100] },
    plant_health: { ok: [80, 100], warn: [60, 100] },
  };
  const r = rules[key];
  if (!r) return { status: 'normal', label: 'Normal' };
  if (val >= r.ok[0] && val <= r.ok[1]) return { status: 'normal', label: 'Normal' };
  if (val >= r.warn[0] && val <= r.warn[1]) return { status: 'warning', label: 'Warning' };
  return { status: 'critical', label: 'Critical' };
}

export default function DashboardPage() {
  const { mode, isDemo, switchMode } = useMode();
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [simulating, setSimulating] = useState(false);

  const fetchSummary = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await apiRequest(`/dashboard/summary?mode=${mode}`);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    fetchSummary();
    const timer = setInterval(() => fetchSummary(true), 8000);
    return () => clearInterval(timer);
  }, [fetchSummary]);

  async function handleDemoTick(forceDrySoil = false) {
    setSimulating(true);
    try {
      await apiRequest(`/demo/tick?force_dry_soil=${forceDrySoil}`, { method: 'POST' });
      await fetchSummary(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSimulating(false);
    }
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={() => fetchSummary()} />;

  const latest = data?.latest_reading;
  const dev = data?.device;
  const overview = data?.overview || {};
  const envSummary = data?.environmental_summary || {};
  const chartRows = (data?.history || []).map((r) => ({
    ...r,
    timeLabel: new Date(r.recorded_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  }));

  const sensorCards = [
    {
      key: 'temperature',
      title: t('dash.temperature'),
      unit: '°C',
      range: '18 – 31 °C',
      icon: Thermometer,
      value: latest?.temperature,
      color: '#ef4444',
    },
    {
      key: 'humidity',
      title: t('dash.humidity'),
      unit: '%',
      range: '50 – 80 %',
      icon: Wind,
      value: latest?.humidity,
      color: '#0ea5e9',
    },
    {
      key: 'soil_moisture',
      title: t('dash.soil_moisture'),
      unit: '%',
      range: '38 – 72 %',
      icon: Droplets,
      value: latest?.soil_moisture,
      color: '#16a34a',
    },
    {
      key: 'light_intensity',
      title: t('dash.light'),
      unit: 'lux',
      range: '200 – 1000 lux',
      icon: Sun,
      value: latest?.light_intensity,
      color: '#f59e0b',
    },
    {
      key: 'water_level',
      title: t('dash.water_level'),
      unit: '%',
      range: '30 – 100 %',
      icon: Waves,
      value: latest?.water_level,
      color: '#0284c7',
    },
    {
      key: 'plant_health',
      title: t('dash.plant_health'),
      unit: '%',
      range: '80 – 100 %',
      icon: Leaf,
      value: latest?.plant_health,
      color: '#15803d',
    },
  ];

  const isConnected = dev?.connection_status === 'connected';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-slate-900">{t('dash.title')}</h1>
            {isDemo && (
              <span className="rounded-lg bg-amber-500 px-2 py-0.5 text-[11px] font-extrabold text-white">
                DEMO DATA
              </span>
            )}
          </div>
          <p className="text-sm text-slate-600">
            {data?.greenhouse?.name} • Primary Crop: <span className="font-semibold text-brand-700">{data?.greenhouse?.primary_crop}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isDemo && (
            <>
              <button
                disabled={simulating}
                onClick={() => handleDemoTick(false)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white shadow-soft hover:bg-brand-700 disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5" />
                Simulate Sensor Tick
              </button>
              <button
                disabled={simulating}
                onClick={() => handleDemoTick(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
              >
                Trigger Dry Soil (26%) → Auto Pump
              </button>
            </>
          )}
          <button
            onClick={() => fetchSummary(true)}
            className="btn-interactive inline-flex items-center gap-1.5 rounded-xl border border-earth-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-earth-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t('dash.refresh')}
          </button>
        </div>
      </div>

      {/* Section A: Greenhouse Overview */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="card-interactive rounded-2xl border border-earth-200 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{t('dash.esp32_conn')}</span>
            <Cpu className="h-4 w-4 text-brand-600" />
          </div>
          <div className="mt-2">
            <StatusBadge
              status={isConnected ? 'normal' : 'offline'}
              label={isConnected ? (isDemo ? 'Simulated Online' : 'ESP32 Connected') : 'Disconnected'}
            />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">{dev?.device_id}</p>
        </div>

        <div className="rounded-2xl border border-earth-200 bg-white p-4 shadow-card">
          <p className="text-xs font-semibold text-slate-500">Connected Devices</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {overview.connected_devices ?? 0} <span className="text-sm font-medium text-slate-400">/ {overview.total_devices ?? 1}</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Active Sensors: {overview.active_sensors ?? 0}</p>
        </div>

        <div className="card-interactive rounded-2xl border border-earth-200 bg-white p-4 shadow-card">
          <p className="text-xs font-semibold text-slate-500">{t('dash.irrigation_status')}</p>
          <p className={`mt-2 text-2xl font-extrabold ${overview.irrigation_status === 'ON' ? 'text-brand-600' : 'text-slate-800'}`}>
            {overview.irrigation_status || 'OFF'}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {dev?.emergency_stop ? 'Emergency Stop Active' : 'Safety Interlocks Armed'}
          </p>
        </div>

        <div className="card-interactive rounded-2xl border border-earth-200 bg-white p-4 shadow-card">
          <p className="text-xs font-semibold text-slate-500">{t('dash.overall_health')}</p>
          <p className="mt-2 text-2xl font-extrabold text-brand-700">
            {overview.plant_health !== null && overview.plant_health !== undefined ? `${overview.plant_health}%` : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Unread Alerts: {overview.unread_alerts ?? 0}</p>
        </div>

        <div className="rounded-2xl border border-earth-200 bg-white p-4 shadow-card">
          <p className="text-xs font-semibold text-slate-500">Actuators</p>
          <div className="mt-2 space-y-1 text-xs font-semibold">
            <p className="flex justify-between"><span>Exhaust Fan</span><span className={dev?.fan_status === 'ON' ? 'text-brand-600' : 'text-slate-400'}>{dev?.fan_status || 'OFF'}</span></p>
            <p className="flex justify-between"><span>Misting</span><span className={dev?.misting_status === 'ON' ? 'text-brand-600' : 'text-slate-400'}>{dev?.misting_status || 'OFF'}</span></p>
          </div>
        </div>
      </div>

      {/* Hardware empty state if not connected & no data */}
      {!isDemo && !latest && <EmptyHardwareState onEnableDemo={() => switchMode('demo')} />}

      {/* 6 Sensor Cards with inline mini chart & status */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sensorCards.map((card) => {
          const st = evaluateSensorStatus(card.key, card.value);
          const Icon = card.icon;
          return (
            <div key={card.key} className="min-w-0 card-interactive rounded-2xl border border-earth-200 bg-white p-5 shadow-card">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{card.title}</h3>
                    <p className="text-[11px] text-slate-500">Normal: {card.range}</p>
                  </div>
                </div>
                <StatusBadge status={st.status} label={st.label} />
              </div>

              <div className="mt-4 flex items-baseline justify-between">
                <p className="text-3xl font-extrabold text-slate-900">
                  {card.value !== null && card.value !== undefined ? `${card.value}` : '—'}
                  <span className="ml-1 text-sm font-semibold text-slate-500">{card.unit}</span>
                </p>
                {isDemo && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">DEMO DATA</span>
                )}
              </div>

              <div className="mt-3 h-16 w-full">
                {chartRows.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartRows}>
                      <Area
                        type="monotone"
                        dataKey={card.key}
                        stroke={card.color}
                        fill={card.color}
                        fillOpacity={0.14}
                        strokeWidth={2}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    Awaiting telemetry history
                  </div>
                )}
              </div>

              <p className="mt-2 text-[11px] text-slate-400">
                Last updated: {latest?.recorded_at ? new Date(latest.recorded_at).toLocaleString() : 'Never'}
              </p>
            </div>
          );
        })}
      </div>

      {/* Section B: Live Monitoring Chart + Section C & D */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2 rounded-2xl border border-earth-200 bg-white p-6 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Activity className="h-4 w-4 text-brand-600" />
                {t('dash.live_trends')}
              </h2>
              <p className="text-xs text-slate-500">Auto-refreshes every 8 seconds ({isDemo ? 'Simulated Demo Series' : 'Real ESP32 Telemetry'})</p>
            </div>
          </div>
          <div className="h-72 w-full">
            {chartRows.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="timeLabel" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="temperature" name="Temp (°C)" stroke="#ef4444" fill="#ef4444" fillOpacity={0.08} strokeWidth={2} />
                  <Area type="monotone" dataKey="humidity" name="Humidity (%)" stroke="#0ea5e9" fill="#0ea5e9" fillOpacity={0.08} strokeWidth={2} />
                  <Area type="monotone" dataKey="soil_moisture" name="Soil Moisture (%)" stroke="#16a34a" fill="#16a34a" fillOpacity={0.12} strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No sensor points recorded yet in Hardware Mode.
              </div>
            )}
          </div>
        </div>

        {/* Section C & D: AI Recommendations + Environmental Summary */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-earth-200 bg-white p-5 shadow-card">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-brand-600" />
              {t('dash.ai_recs')}
            </h2>
            <div className="mt-3 space-y-2.5">
              {(data?.recommendations || []).map((rec, i) => (
                <div
                  key={i}
                  className={`rounded-xl border p-3 text-xs ${
                    rec.severity === 'critical'
                      ? 'border-rose-200 bg-rose-50 text-rose-900'
                      : rec.severity === 'warning'
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  }`}
                >
                  <p className="font-bold">{rec.title}</p>
                  <p className="mt-0.5 opacity-90">{rec.action}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-earth-200 bg-white p-5 shadow-card">
            <h2 className="text-base font-bold text-slate-900">{t('dash.env_summary')}</h2>
            <div className="mt-3 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Avg Temperature</span>
                <span className="font-bold text-slate-900">{envSummary.avg_temperature ?? '—'} °C</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Avg Humidity</span>
                <span className="font-bold text-slate-900">{envSummary.avg_humidity ?? '—'} %</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Measured Water Used</span>
                <span className="font-bold text-slate-900">{envSummary.water_consumed_liters ?? 0} L</span>
              </div>
              <div className="flex justify-between border-t border-earth-100 pt-2">
                <span className="text-slate-500">Est. Saved vs {envSummary.baseline_liters}L Baseline</span>
                <span className="font-extrabold text-brand-700">{envSummary.estimated_water_saved_liters ?? 0} L</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
