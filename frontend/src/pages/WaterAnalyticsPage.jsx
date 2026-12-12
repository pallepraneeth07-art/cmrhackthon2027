import React, { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useMode } from '../context/ModeContext';
import { ErrorState, LoadingState } from '../components/StatusPill';

export default function WaterAnalyticsPage() {
  const { mode } = useMode();
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadWater = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(`/dashboard/water-analytics?mode=${mode}`);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadWater();
  }, [loadWater]);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadWater} />;

  const breakdown = data?.daily_breakdown || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{t('page.water')}</h1>
        <p className="text-sm text-slate-600">
          Compares measured pump consumption against the defined conventional daily flood-irrigation baseline estimate.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-earth-200 bg-white p-5 shadow-card">
          <p className="text-xs font-semibold text-slate-500">Measured Water Used</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{data?.measured_water_used_liters ?? 0} L</p>
          <p className="mt-1 text-[11px] text-slate-500">Logged from pump runtime cycles</p>
        </div>

        <div className="rounded-2xl border border-earth-200 bg-white p-5 shadow-card">
          <p className="text-xs font-semibold text-slate-500">Baseline Daily Estimate</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-700">{data?.baseline_daily_liters_estimate ?? 220} L</p>
          <p className="mt-1 text-[11px] text-amber-700 font-semibold">ESTIMATE: Conventional watering baseline</p>
        </div>

        <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-5 shadow-card">
          <p className="text-xs font-bold text-brand-800">Estimated Water Savings</p>
          <p className="mt-2 text-3xl font-extrabold text-brand-700">{data?.estimated_water_saved_liters ?? 0} L</p>
          <p className="mt-1 text-[11px] text-brand-700 font-semibold">ESTIMATE vs. conventional baseline</p>
        </div>
      </div>

      <div className="rounded-2xl border border-earth-200 bg-white p-6 shadow-card">
        <h2 className="text-base font-bold text-slate-900 mb-4">Daily Measured Usage vs. Estimated Savings</h2>
        <div className="h-80 w-full">
          {breakdown.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={breakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="measured_liters" name="Measured Water Used (L)" fill="#256d40" radius={[6, 6, 0, 0]} />
                <Bar dataKey="estimated_saved_liters" name="Estimated Saved (L)" fill="#8cc59e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              No completed irrigation cycles logged yet in {mode.toUpperCase()} mode.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
