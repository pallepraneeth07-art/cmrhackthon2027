import React, { useCallback, useEffect, useState } from 'react';
import { CloudSun, ThermometerSun, Wind } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useMode } from '../context/ModeContext';
import { ErrorState, LoadingState, StatusBadge } from '../components/StatusPill';

export default function ClimatePage() {
  const { mode } = useMode();
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadClimate = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(`/dashboard/climate/trends?mode=${mode}`);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadClimate();
  }, [loadClimate]);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadClimate} />;

  const series = (data?.measured_series || []).map((r) => ({
    ...r,
    timeLabel: new Date(r.recorded_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  }));
  const latest = series[series.length - 1];
  const forecast = data?.estimated_forecast;

  const highTemp = latest && latest.temperature >= 32;
  const lowHum = latest && latest.humidity < 45;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{t('page.climate')}</h1>
        <p className="text-sm text-slate-600">
          Measured greenhouse temperature & humidity curves alongside short-term trend estimates.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-earth-200 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Measured Temperature</span>
            <ThermometerSun className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{latest ? `${latest.temperature}°C` : '—'}</p>
          <div className="mt-2">
            <StatusBadge status={highTemp ? 'warning' : latest ? 'normal' : 'offline'} label={highTemp ? 'High Temp Alert' : latest ? 'Optimal' : 'No Data'} />
          </div>
        </div>

        <div className="rounded-2xl border border-earth-200 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Measured Air Humidity</span>
            <Wind className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{latest ? `${latest.humidity}%` : '—'}</p>
          <div className="mt-2">
            <StatusBadge status={lowHum ? 'warning' : latest ? 'normal' : 'offline'} label={lowHum ? 'Low Humidity Alert' : latest ? 'Optimal' : 'No Data'} />
          </div>
        </div>

        <div className="rounded-2xl border border-dashed border-brand-300 bg-brand-50/60 p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-brand-800">Next-Hour Trend Estimate</span>
            <CloudSun className="h-4 w-4 text-brand-700" />
          </div>
          {forecast ? (
            <>
              <p className="mt-2 text-lg font-extrabold text-brand-900">
                ~{forecast.next_hour_temp_estimate}°C • ~{forecast.next_hour_humidity_estimate}% RH
              </p>
              <span className="mt-2 inline-block rounded-md bg-brand-200/70 px-2 py-0.5 text-[10px] font-extrabold text-brand-900">
                {forecast.label}
              </span>
            </>
          ) : (
            <p className="mt-3 text-xs text-slate-500">Needs at least 2 measured readings to calculate estimate.</p>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-earth-200 bg-white p-6 shadow-card">
        <h2 className="text-base font-bold text-slate-900 mb-4">Measured Temperature & Humidity History</h2>
        <div className="h-80 w-full">
          {series.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="timeLabel" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="temperature" name="Measured Temp (°C)" stroke="#ef4444" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="humidity" name="Measured Humidity (%)" stroke="#0ea5e9" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              No measured climate records available yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
