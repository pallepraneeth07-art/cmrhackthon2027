import React from 'react';
import { AlertTriangle, Info, Loader2, Radio } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function StatusBadge({ status = 'normal', label }) {
  const styles = {
    normal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    critical: 'bg-rose-50 text-rose-700 border-rose-200',
    offline: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  const dot = {
    normal: 'bg-emerald-500',
    warning: 'bg-amber-500',
    critical: 'bg-rose-500',
    offline: 'bg-slate-400',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors ${
        styles[status] || styles.normal
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot[status] || dot.normal}`} />
      {label}
    </span>
  );
}

export function DemoDataBanner({ onSwitchToHardware }) {
  const { t } = useLanguage();
  return (
    <div className="animate-fade-up mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-amber-950 shadow-sm">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2 py-0.5 text-xs font-extrabold tracking-wide text-white">
          DEMO DATA
        </span>
        <p className="text-sm font-medium">{t('common.demo_banner')}</p>
      </div>
      {onSwitchToHardware && (
        <button
          onClick={onSwitchToHardware}
          className="btn-interactive rounded-xl border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
        >
          {t('topbar.real_hardware')}
        </button>
      )}
    </div>
  );
}

export function LoadingState({ message }) {
  const { t } = useLanguage();
  return (
    <div className="animate-fade-up space-y-4">
      <div className="flex flex-col items-center justify-center rounded-2xl border border-earth-200 bg-white p-10 text-center shadow-card">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
        <p className="mt-3 text-sm font-medium text-slate-600">{message || t('common.loading')}</p>
        <div className="mt-5 grid w-full max-w-md grid-cols-3 gap-3">
          <div className="h-3 rounded-full loading-shimmer" />
          <div className="h-3 rounded-full loading-shimmer" />
          <div className="h-3 rounded-full loading-shimmer" />
        </div>
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  const { t } = useLanguage();
  return (
    <div className="animate-fade-up flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/60 p-8 text-center">
      <AlertTriangle className="h-8 w-8 text-rose-600" />
      <p className="mt-2 text-sm font-semibold text-rose-900">{message || 'Something went wrong.'}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="btn-interactive mt-4 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
        >
          {t('common.retry')}
        </button>
      )}
    </div>
  );
}

export function EmptyHardwareState({ onEnableDemo }) {
  return (
    <div className="animate-fade-up rounded-2xl border border-dashed border-brand-300 bg-white p-8 text-center shadow-card">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Radio className="h-6 w-6" />
      </div>
      <h3 className="mt-3 text-base font-bold text-slate-900">ESP32 Hardware Not Connected Yet</h3>
      <p className="mx-auto mt-1.5 max-w-xl text-sm text-slate-600">
        GREENMIND AI does not fabricate real hardware readings. Power on{' '}
        <code className="rounded bg-earth-100 px-1.5 py-0.5 text-xs font-semibold">GREENMIND_ESP32_01</code> or send
        telemetry to <code className="rounded bg-earth-100 px-1.5 py-0.5 text-xs">/api/v1/iot/sensor-data</code>, or
        switch to Demo Mode to explore the full platform.
      </p>
      {onEnableDemo && (
        <button
          onClick={onEnableDemo}
          className="btn-interactive mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-soft hover:bg-brand-700"
        >
          <Info className="h-4 w-4" />
          Activate Hackathon Demo Mode
        </button>
      )}
    </div>
  );
}
