import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  Mic,
  MicOff,
  Play,
  Send,
  ShieldCheck,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useMode } from '../context/ModeContext';

const SAMPLE_QUESTIONS = [
  { lang: 'en', text: 'What is the temperature inside my greenhouse?' },
  { lang: 'en', text: 'Is my soil dry?' },
  { lang: 'en', text: 'Turn on irrigation.' },
  { lang: 'en', text: 'Open smart irrigation page' },
  { lang: 'te', text: 'నా మొక్కలకు నీళ్లు అవసరమా?' },
  { lang: 'hi', text: 'मेरे ग्रीनहाउस का तापमान कितना है?' },
];

const NAV_COMMANDS = [
  { keywords: ['open dashboard', 'go to dashboard', 'show dashboard'], route: '/app/dashboard', label: 'Dashboard' },
  { keywords: ['open irrigation', 'smart irrigation', 'go to irrigation'], route: '/app/irrigation', label: 'Smart Irrigation' },
  { keywords: ['open plant doctor', 'plant doctor', 'disease page'], route: '/app/plant-doctor', label: 'AI Plant Doctor' },
  { keywords: ['open climate', 'climate page'], route: '/app/climate', label: 'Climate Monitoring' },
  { keywords: ['open devices', 'device management'], route: '/app/devices', label: 'Device Management' },
  { keywords: ['open alerts', 'show alerts'], route: '/app/alerts', label: 'Alerts' },
  { keywords: ['open reports', 'reports page'], route: '/app/reports', label: 'Reports & CSV' },
];

export default function VoiceAIPage() {
  const { mode } = useMode();
  const {
    language,
    languages,
    setLanguage,
    t,
    voiceEnabled,
    setVoiceEnabled,
    selectedVoiceURI,
    setSelectedVoiceURI,
  } = useLanguage();

  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [transcriptInput, setTranscriptInput] = useState('');
  const [history, setHistory] = useState([]);
  const [lastReply, setLastReply] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [voiceError, setVoiceError] = useState('');
  const [actionFeedback, setActionFeedback] = useState('');
  const [systemVoices, setSystemVoices] = useState([]);

  const recognitionRef = useRef(null);
  const navigate = useNavigate();

  const SpeechRecognitionAPI =
    typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const sttSupported = Boolean(SpeechRecognitionAPI);
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    apiRequest('/ai/voice/history')
      .then((res) => setHistory(res.conversations || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!ttsSupported) return;
    function loadVoices() {
      const list = window.speechSynthesis.getVoices() || [];
      setSystemVoices(list);
    }
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.cancel();
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [ttsSupported]);

  const currentLangMeta = useMemo(
    () => languages.find((l) => l.code === language) || languages[0],
    [language, languages]
  );

  const matchingVoices = useMemo(() => {
    const prefix = currentLangMeta.speechLang.split('-')[0];
    const filtered = systemVoices.filter(
      (v) => v.lang.toLowerCase().startsWith(prefix.toLowerCase()) || v.lang.toLowerCase().includes('in')
    );
    return filtered.length > 0 ? filtered : systemVoices;
  }, [systemVoices, currentLangMeta]);

  // Clear incompatible voice URI when switching languages
  useEffect(() => {
    if (selectedVoiceURI && matchingVoices.length > 0) {
      const stillValid = matchingVoices.some((v) => v.voiceURI === selectedVoiceURI);
      if (!stillValid) setSelectedVoiceURI('');
    }
  }, [matchingVoices, selectedVoiceURI, setSelectedVoiceURI]);

  function speakText(text, speechLang) {
    if (!ttsSupported || !voiceEnabled) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = speechLang;
    if (selectedVoiceURI) {
      const chosen = systemVoices.find((v) => v.voiceURI === selectedVoiceURI);
      if (chosen) utterance.voice = chosen;
    }
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    if (ttsSupported) window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  async function submitVoiceQuery(text, langOverride) {
    const clean = text.trim();
    if (!clean) return;
    const langCode = langOverride || language;
    const targetMeta = languages.find((l) => l.code === langCode) || languages[0];

    setVoiceError('');
    setActionFeedback('');
    setPendingAction(null);

    // Check client-side voice navigation intent first
    const lower = clean.toLowerCase();
    const navMatch = NAV_COMMANDS.find((c) => c.keywords.some((kw) => lower.includes(kw)));
    if (navMatch) {
      const msg = `Navigating to ${navMatch.label}...`;
      setLastReply({ reply: msg, speech_lang: targetMeta.speechLang, language_code: langCode });
      speakText(msg, targetMeta.speechLang);
      setTimeout(() => navigate(navMatch.route), 650);
      return;
    }

    try {
      const res = await apiRequest('/ai/voice', {
        method: 'POST',
        body: JSON.stringify({
          transcript: clean,
          language_code: langCode,
          mode,
        }),
      });
      setLastReply(res);
      if (res.requires_confirmation && res.detected_intent) {
        setPendingAction({
          conversation_id: res.conversation_id,
          command_type: res.detected_intent,
          language_code: res.language_code,
        });
      }
      speakText(res.reply, res.speech_lang);
      const hist = await apiRequest('/ai/voice/history');
      setHistory(hist.conversations || []);
    } catch (err) {
      setVoiceError(err.message);
    }
  }

  function toggleMic() {
    setVoiceError('');
    if (!voiceEnabled) {
      setVoiceError(t('voice.disabled_notice'));
      return;
    }
    if (!sttSupported) {
      setVoiceError(
        'Web Speech Recognition is not supported in this browser. Please use Chrome/Edge or the text input fallback below.'
      );
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      recognition.lang = currentLangMeta.speechLang;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setListening(true);
      recognition.onresult = (event) => {
        const spokenText = event.results[0][0].transcript;
        setTranscriptInput(spokenText);
        submitVoiceQuery(spokenText, language);
      };
      recognition.onerror = (event) => {
        setListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError('Microphone permission denied. Allow microphone access in browser settings or use text fallback.');
        } else if (event.error === 'no-speech') {
          setVoiceError('No speech detected. Please speak clearly near your microphone.');
        } else {
          setVoiceError(`Voice recognition error: ${event.error}. Use text fallback below.`);
        }
      };
      recognition.onend = () => setListening(false);

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setListening(false);
      setVoiceError('Unable to access microphone. Check browser permissions or use text input below.');
    }
  }

  async function confirmCommand(confirmed) {
    if (!pendingAction) return;
    try {
      const res = await apiRequest('/ai/voice/confirm-command', {
        method: 'POST',
        body: JSON.stringify({
          ...pendingAction,
          mode,
          confirmed,
        }),
      });
      setActionFeedback(res.message);
      setPendingAction(null);
      if (res.message) speakText(res.message, currentLangMeta.speechLang);
    } catch (err) {
      setVoiceError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t('voice.title')}</h1>
          <p className="text-sm text-slate-600">{t('voice.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Enable / Disable Voice Toggle */}
          <button
            type="button"
            onClick={() => setVoiceEnabled(!voiceEnabled)}
            className={`btn-interactive inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold shadow-sm ${
              voiceEnabled
                ? 'border-brand-300 bg-brand-50 text-brand-900'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {voiceEnabled ? <Volume2 className="h-4 w-4 text-brand-600" /> : <VolumeX className="h-4 w-4" />}
            {voiceEnabled ? t('voice.enable') : t('voice.disable')}
          </button>

          {/* 22 Indian Languages + English Selector */}
          <div className="flex items-center gap-2 rounded-xl border border-earth-200 bg-white px-3 py-2 shadow-sm">
            <Globe className="h-4 w-4 text-brand-600" />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="text-xs sm:text-sm font-semibold text-slate-800 bg-transparent focus:outline-none max-w-[190px]"
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native} ({l.name})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Voice Selection Option when supported */}
      {ttsSupported && systemVoices.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-earth-200 bg-white px-4 py-3 text-xs shadow-sm">
          <span className="font-bold text-slate-700">{t('voice.select_voice')}:</span>
          <select
            value={selectedVoiceURI}
            onChange={(e) => setSelectedVoiceURI(e.target.value)}
            className="flex-1 max-w-md rounded-xl border border-earth-200 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-brand-500 focus:outline-none"
          >
            <option value="">System Default ({currentLangMeta.speechLang})</option>
            {matchingVoices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        </div>
      )}

      {!voiceEnabled && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs font-semibold text-amber-950">
          {t('voice.disabled_notice')}
        </div>
      )}

      {(!sttSupported || !ttsSupported) && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <p className="font-bold">Browser Voice Capability Notice</p>
            <p>
              {!sttSupported && 'Speech-to-Text (Web Speech API) is unavailable in this browser. '}
              {!ttsSupported && 'Text-to-Speech (speechSynthesis) is unavailable in this browser. '}
              Full 22-language text fallback below remains active.
            </p>
          </div>
        </div>
      )}

      {/* Voice Control Stage */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-interactive rounded-3xl border border-earth-200 bg-white p-8 shadow-card flex flex-col items-center text-center">
          <div className="relative flex items-center justify-center my-4">
            {listening && (
              <>
                <span className="voice-pulse absolute h-32 w-32 rounded-full bg-brand-400/35" />
                <span className="voice-pulse absolute h-28 w-28 rounded-full bg-lime-400/35" />
              </>
            )}
            <button
              onClick={toggleMic}
              disabled={!voiceEnabled}
              className={`btn-interactive relative z-10 flex h-24 w-24 items-center justify-center rounded-full text-white shadow-soft disabled:opacity-40 ${
                listening ? 'bg-rose-600 hover:bg-rose-700' : 'bg-brand-600 hover:bg-brand-700'
              }`}
              aria-label={listening ? 'Stop listening' : 'Start speaking'}
            >
              {listening ? <MicOff className="h-10 w-10" /> : <Mic className="h-10 w-10" />}
            </button>
          </div>

          <p className="text-sm font-bold text-slate-900">
            {listening ? t('voice.listening') : t('voice.tap_speak')}
          </p>

          {/* Voice Activity Indicator */}
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
            <span>{listening ? t('voice.listening') : speaking ? t('voice.speaking') : t('voice.idle')}</span>
            {(listening || speaking) && (
              <span className="inline-flex items-end gap-0.5 h-4">
                {[0, 0.15, 0.3, 0.1, 0.25].map((delay, idx) => (
                  <span
                    key={idx}
                    style={{ animationDelay: `${delay}s` }}
                    className="voice-wave-bar w-1 h-4 rounded-full bg-brand-500"
                  />
                ))}
              </span>
            )}
          </div>

          {/* Text fallback */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitVoiceQuery(transcriptInput);
            }}
            className="mt-6 flex w-full gap-2"
          >
            <input
              value={transcriptInput}
              onChange={(e) => setTranscriptInput(e.target.value)}
              placeholder={t('voice.placeholder')}
              className="flex-1 rounded-xl border border-earth-200 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
            />
            <button
              type="submit"
              className="btn-interactive inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>

          {voiceError && (
            <div className="mt-4 w-full rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {voiceError}
            </div>
          )}
        </div>

        {/* Assistant Output & Command Confirmation */}
        <div className="rounded-3xl border border-earth-200 bg-white p-6 shadow-card flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Volume2 className="h-5 w-5 text-brand-600" />
                Voice AI Response
              </h2>
              {lastReply && voiceEnabled && (
                <div className="flex gap-2">
                  <button
                    onClick={() => speakText(lastReply.reply, lastReply.speech_lang)}
                    className="inline-flex items-center gap-1 rounded-lg border border-earth-200 px-2.5 py-1 text-xs font-semibold hover:bg-earth-50"
                  >
                    <Play className="h-3 w-3" /> {t('voice.replay')}
                  </button>
                  <button
                    onClick={stopSpeaking}
                    className="inline-flex items-center gap-1 rounded-lg border border-earth-200 px-2.5 py-1 text-xs font-semibold hover:bg-earth-50"
                  >
                    <Square className="h-3 w-3" /> {t('voice.stop')}
                  </button>
                </div>
              )}
            </div>

            {lastReply ? (
              <div className="animate-fade-up mt-4 rounded-2xl bg-brand-50/70 border border-brand-100 p-4 text-sm text-slate-800 leading-relaxed">
                {lastReply.reply}
              </div>
            ) : (
              <div className="mt-4 rounded-2xl bg-earth-50 p-6 text-center text-xs text-slate-400">
                Speak via microphone, navigate pages by voice, or try a sample prompt below.
              </div>
            )}

            {pendingAction && (
              <div className="animate-fade-up mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
                  <ShieldCheck className="h-4 w-4" />
                  CONFIRM HARDWARE COMMAND: {pendingAction.command_type.toUpperCase()}
                </div>
                <p className="text-xs text-amber-800">
                  All irrigation safety checks (tank level &gt; 15%, emergency stop, ESP32 connection) will be verified before execution.
                </p>
                <div className="flex gap-2.5">
                  <button
                    onClick={() => confirmCommand(true)}
                    className="btn-interactive rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700"
                  >
                    Confirm & Execute
                  </button>
                  <button
                    onClick={() => confirmCommand(false)}
                    className="rounded-xl border border-amber-400 bg-white px-4 py-2 text-xs font-bold text-amber-900"
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              </div>
            )}

            {actionFeedback && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 p-3 text-xs font-semibold text-brand-900">
                <CheckCircle2 className="h-4 w-4 text-brand-600" />
                {actionFeedback}
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Sample Voice Commands</p>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_QUESTIONS.map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setLanguage(q.lang);
                    setTranscriptInput(q.text);
                    submitVoiceQuery(q.text, q.lang);
                  }}
                  className="btn-interactive rounded-full border border-earth-200 bg-earth-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-brand-50 hover:border-brand-200"
                >
                  {q.text}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Voice History */}
      <div className="rounded-2xl border border-earth-200 bg-white p-6 shadow-card">
        <h2 className="text-base font-bold text-slate-900 mb-3">Voice Conversation History</h2>
        <div className="space-y-3">
          {history.length === 0 ? (
            <p className="text-xs text-slate-400">No voice conversations recorded yet.</p>
          ) : (
            history.map((c) => (
              <div key={c.id} className="rounded-xl border border-earth-100 bg-earth-50/60 p-3.5 text-xs space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span className="font-bold uppercase text-brand-700">{c.language_code}</span>
                  <span>{new Date(c.created_at).toLocaleString()}</span>
                </div>
                <p className="font-semibold text-slate-900">Farmer: {c.user_message}</p>
                <p className="text-slate-700">GREENMIND: {c.assistant_reply}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
