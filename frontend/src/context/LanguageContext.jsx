import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ALL_LANGUAGES, detectRegionLanguage, getLanguageMeta } from '../i18n/languages';
import { TRANSLATIONS } from '../i18n/translations';
import { useAuth } from './AuthContext';

const LanguageContext = createContext(null);

const STORAGE_LANG_KEY = 'greenmind_lang';
const STORAGE_GEO_CHECKED_KEY = 'greenmind_geo_checked';
const STORAGE_VOICE_ENABLED_KEY = 'greenmind_voice_enabled';
const STORAGE_VOICE_URI_KEY = 'greenmind_voice_uri';

export function LanguageProvider({ children }) {
  const { user, updateProfile } = useAuth();

  const [language, setLanguageState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    return ALL_LANGUAGES.some((l) => l.code === saved) ? saved : 'en';
  });

  const [voiceEnabled, setVoiceEnabledState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_VOICE_ENABLED_KEY);
    return saved === null ? true : saved === 'true';
  });

  const [selectedVoiceURI, setSelectedVoiceURIState] = useState(
    () => localStorage.getItem(STORAGE_VOICE_URI_KEY) || ''
  );

  const [locationSuggestion, setLocationSuggestion] = useState(null);

  // Sync user's saved backend language when logged in, only if no manual override in current session
  useEffect(() => {
    const manualSaved = localStorage.getItem(STORAGE_LANG_KEY);
    if (!manualSaved && user?.preferred_language && ALL_LANGUAGES.some((l) => l.code === user.preferred_language)) {
      setLanguageState(user.preferred_language);
      localStorage.setItem(STORAGE_LANG_KEY, user.preferred_language);
    }
  }, [user]);

  // Apply document lang & RTL direction cleanly
  useEffect(() => {
    const meta = getLanguageMeta(language);
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.rtl ? 'rtl' : 'ltr';
  }, [language]);

  const setLanguage = useCallback(
    (code, persistToProfile = true) => {
      if (!ALL_LANGUAGES.some((l) => l.code === code)) return;
      setLanguageState(code);
      localStorage.setItem(STORAGE_LANG_KEY, code);
      setLocationSuggestion(null);
      if (persistToProfile && user) {
        updateProfile({ preferred_language: code }).catch(() => {});
      }
    },
    [user, updateProfile]
  );

  const setVoiceEnabled = useCallback((enabled) => {
    setVoiceEnabledState(Boolean(enabled));
    localStorage.setItem(STORAGE_VOICE_ENABLED_KEY, String(Boolean(enabled)));
    if (!enabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const setSelectedVoiceURI = useCallback((uri) => {
    setSelectedVoiceURIState(uri);
    localStorage.setItem(STORAGE_VOICE_URI_KEY, uri);
  }, []);

  const requestLocationLanguage = useCallback((manualTrigger = false) => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      return;
    }
    if (!manualTrigger) {
      const hasPreferred = Boolean(localStorage.getItem(STORAGE_LANG_KEY));
      const alreadyChecked = Boolean(localStorage.getItem(STORAGE_GEO_CHECKED_KEY));
      if (hasPreferred || alreadyChecked) return;
    }

    localStorage.setItem(STORAGE_GEO_CHECKED_KEY, '1');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { state, languageCode } = detectRegionLanguage(pos.coords.latitude, pos.coords.longitude);
        if (state && languageCode !== 'en' && languageCode !== language) {
          setLocationSuggestion({ state, languageCode });
        }
      },
      () => {
        // Permission denied or unavailable: safely fall back to English default if no choice saved
        if (!localStorage.getItem(STORAGE_LANG_KEY)) {
          setLanguageState('en');
        }
      },
      { timeout: 6000, maximumAge: 86400000 }
    );
  }, [language]);

  // Ask once only if user has no saved preferred language yet
  useEffect(() => {
    requestLocationLanguage(false);
  }, [requestLocationLanguage]);

  const t = useCallback(
    (key, params = {}) => {
      const langTable = TRANSLATIONS[language] || {};
      const enTable = TRANSLATIONS.en || {};
      let str = langTable[key] || enTable[key] || key;
      for (const [k, v] of Object.entries(params)) {
        str = str.replaceAll(`{${k}}`, String(v));
      }
      return str;
    },
    [language]
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        languageMeta: getLanguageMeta(language),
        languages: ALL_LANGUAGES,
        setLanguage,
        t,
        voiceEnabled,
        setVoiceEnabled,
        selectedVoiceURI,
        setSelectedVoiceURI,
        locationSuggestion,
        dismissLocationSuggestion: () => setLocationSuggestion(null),
        acceptLocationSuggestion: () => {
          if (locationSuggestion) {
            setLanguage(locationSuggestion.languageCode);
          }
        },
        detectLocationManually: () => requestLocationLanguage(true),
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
