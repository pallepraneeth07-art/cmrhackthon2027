import React from 'react';
import { Globe, MapPin, Volume2, VolumeX, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getLanguageMeta } from '../i18n/languages';

export function LanguageSelector({ compact = false }) {
  const { language, languages, setLanguage, t } = useLanguage();

  return (
    <div className="inline-flex items-center gap-1.5 rounded-xl border border-earth-200 bg-white px-2.5 py-1.5 shadow-sm transition hover:border-brand-300">
      <Globe className="h-3.5 w-3.5 shrink-0 text-brand-600" />
      <select
        aria-label={t('topbar.language')}
        value={language}
        onChange={(e) => setLanguage(e.target.value)}
        className={`bg-transparent text-xs font-semibold text-slate-800 focus:outline-none ${
          compact ? 'max-w-[115px]' : 'max-w-[165px]'
        }`}
      >
        {languages.map((l) => (
          <option key={l.code} value={l.code}>
            {l.native} ({l.name})
          </option>
        ))}
      </select>
    </div>
  );
}

export function VoiceQuickToggle() {
  const { voiceEnabled, setVoiceEnabled, t } = useLanguage();

  return (
    <button
      type="button"
      onClick={() => setVoiceEnabled(!voiceEnabled)}
      title={voiceEnabled ? t('topbar.voice_on') : t('topbar.voice_off')}
      className={`btn-interactive inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
        voiceEnabled
          ? 'border-brand-200 bg-brand-50 text-brand-800 hover:bg-brand-100'
          : 'border-earth-200 bg-white text-slate-500 hover:bg-earth-100'
      }`}
    >
      {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
      <span className="hidden xl:inline">{voiceEnabled ? t('topbar.voice_on') : t('topbar.voice_off')}</span>
    </button>
  );
}

export function LocationSuggestionBanner() {
  const { locationSuggestion, acceptLocationSuggestion, dismissLocationSuggestion, t } = useLanguage();
  if (!locationSuggestion) return null;

  const meta = getLanguageMeta(locationSuggestion.languageCode);

  return (
    <div className="animate-fade-up mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-300 bg-brand-50 px-4 py-3 text-brand-950 shadow-sm">
      <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
        <MapPin className="h-4 w-4 shrink-0 text-brand-600" />
        <span>
          {t('geo.prompt', {
            state: locationSuggestion.state,
            native: meta.native,
            name: meta.name,
          })}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={acceptLocationSuggestion}
          className="btn-interactive rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-700"
        >
          {t('geo.confirm')}
        </button>
        <button
          type="button"
          onClick={dismissLocationSuggestion}
          className="inline-flex items-center gap-1 rounded-xl border border-brand-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-earth-50"
        >
          <X className="h-3 w-3" />
          {t('geo.keep')}
        </button>
      </div>
    </div>
  );
}
