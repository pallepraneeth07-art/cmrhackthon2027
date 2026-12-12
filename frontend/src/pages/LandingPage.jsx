import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Cpu,
  Droplets,
  Leaf,
  Mail,
  MapPin,
  Mic,
  Phone,
  ShieldCheck,
  Sprout,
  ThermometerSun,
  Waves,
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { LanguageSelector, LocationSuggestionBanner } from '../components/LanguageSelector';
import { useLanguage } from '../context/LanguageContext';

const FEATURES = [
  {
    icon: Cpu,
    title: 'ESP32 IoT Telemetry',
    desc: 'Authenticated real-time collection from DHT22, capacitive soil moisture, LDR light, and water tank sensors.',
  },
  {
    icon: Droplets,
    title: 'Fail-Safe Smart Irrigation',
    desc: 'Automatic moisture-threshold watering with low-tank interlock, max-runtime cutoff, cooldown, and emergency stop.',
  },
  {
    icon: Leaf,
    title: 'AI Plant Doctor',
    desc: 'Upload crop leaf photos for disease detection, symptoms breakdown, organic treatments, and preventive care.',
  },
  {
    icon: Mic,
    title: '22-Language Voice AI',
    desc: 'Supports all 22 constitutionally scheduled Indian languages plus English with speech recognition and spoken replies.',
  },
  {
    icon: Waves,
    title: 'Water Conservation Analytics',
    desc: 'Track actual liters consumed per irrigation cycle and compare against conventional irrigation baselines.',
  },
  {
    icon: ShieldCheck,
    title: 'Honest Hardware vs. Demo Split',
    desc: 'Never fakes ESP32 connections or live AI results. Clearly tags every simulated dataset as DEMO DATA.',
  },
];

const WORKFLOW_STEPS = [
  { step: '01', title: 'ESP32 Sensor Telemetry', desc: 'Collects °C, humidity, soil moisture, lux & tank level every 10s.' },
  { step: '02', title: 'Live Greenhouse Dashboard', desc: 'Streams status indicators, charts & threshold alerts immediately.' },
  { step: '03', title: 'Soil Moisture Detection', desc: 'Safety engine detects dry root zones below configured threshold.' },
  { step: '04', title: 'Automatic Water Pump', desc: 'Verifies tank > 15% & cooldown, then activates 12V DC pump relay.' },
  { step: '05', title: 'Moisture Update & Log', desc: 'Stops at target moisture & records liters saved in database.' },
  { step: '06', title: 'AI & Voice Assistant', desc: 'Answers farmer questions & confirms commands in 22 Indian languages.' },
];

export default function LandingPage() {
  const [contactSent, setContactSent] = useState(false);
  const { t } = useLanguage();

  return (
    <div className="min-h-screen bg-earth-50 text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-earth-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-3 py-3 sm:px-6">
          <BrandLogo showTagline />
          <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold text-slate-600">
            <a href="#about" className="transition hover:text-brand-700">{t('nav.about')}</a>
            <a href="#features" className="transition hover:text-brand-700">{t('nav.features')}</a>
            <a href="#how-it-works" className="transition hover:text-brand-700">{t('nav.how_it_works')}</a>
            <a href="#irrigation" className="transition hover:text-brand-700">{t('nav.irrigation')}</a>
            <a href="#ai-assistant" className="transition hover:text-brand-700">{t('nav.voice_ai')}</a>
            <a href="#contact" className="transition hover:text-brand-700">{t('nav.contact')}</a>
          </nav>
          <div className="flex flex-wrap items-center gap-2">
            <LanguageSelector compact />
            <Link
              to="/auth?mode=login"
              className="btn-interactive rounded-xl border border-brand-200 px-3.5 py-2 text-xs sm:text-sm font-semibold text-brand-800 hover:bg-brand-50"
            >
              {t('landing.login')}
            </Link>
            <Link
              to="/auth?mode=register"
              className="btn-interactive rounded-xl bg-brand-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-soft hover:bg-brand-700"
            >
              {t('landing.signup')}
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
        <LocationSuggestionBanner />
      </div>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-bold tracking-wide text-lime-200 backdrop-blur">
              <Sprout className="h-3.5 w-3.5" />
              {t('landing.badge')}
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl leading-tight">
              GREENMIND AI
              <span className="block text-lime-300 mt-1 text-2xl sm:text-3xl font-bold">
                {t('landing.tagline')}
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base sm:text-lg text-brand-100 leading-relaxed">
              {t('landing.subtitle')}
            </p>
            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link
                to="/auth?mode=register"
                className="btn-interactive inline-flex items-center gap-2 rounded-xl bg-lime-300 px-6 py-3.5 text-sm font-extrabold text-brand-950 shadow-lg hover:bg-lime-200"
              >
                {t('landing.cta_primary')}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/auth?mode=login"
                className="btn-interactive inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur hover:bg-white/20"
              >
                {t('landing.cta_login')}
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-6 text-xs sm:text-sm">
              <div>
                <p className="text-xl font-extrabold text-lime-300">6 Sensors</p>
                <p className="text-brand-100">Live Greenhouse Metrics</p>
              </div>
              <div>
                <p className="text-xl font-extrabold text-lime-300">22 Languages</p>
                <p className="text-brand-100">Scheduled Indian Scripts</p>
              </div>
              <div>
                <p className="text-xl font-extrabold text-lime-300">4 Interlocks</p>
                <p className="text-brand-100">Pump Safety Protection</p>
              </div>
            </div>
          </div>

          {/* Smart Greenhouse Visual Card */}
          <div className="animate-float-slow rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-md shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/15 pb-4">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-lime-300" />
                <span className="text-xs font-bold uppercase tracking-wider text-lime-200">
                  Architecture Preview
                </span>
              </div>
              <span className="rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
                ESP32 + FastAPI + AI
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3.5">
              {[
                { label: t('dash.temperature'), val: '27.5 °C', icon: ThermometerSun, range: 'Ideal: 21–29 °C' },
                { label: t('dash.soil_moisture'), val: '48.0 %', icon: Droplets, range: 'Threshold: 35 %' },
                { label: t('dash.water_level'), val: '74.0 %', icon: Waves, range: 'Cutoff: < 15 %' },
                { label: t('dash.plant_health'), val: '92.0 %', icon: Leaf, range: 'Crop: Tomato' },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl bg-brand-950/50 p-4 border border-white/10 transition hover:bg-brand-950/70">
                  <div className="flex items-center justify-between text-lime-200">
                    <span className="text-xs font-medium">{item.label}</span>
                    <item.icon className="h-4 w-4" />
                  </div>
                  <p className="mt-2 text-2xl font-extrabold text-white">{item.val}</p>
                  <p className="mt-1 text-[11px] text-brand-200">{item.range}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-2xl bg-brand-950/60 p-4 border border-lime-300/20">
              <p className="text-xs font-bold text-lime-300">GREENMIND VOICE AI (22 Indian Languages + English)</p>
              <p className="mt-1 text-xs text-brand-100 italic">
                “నా గ్రీన్‌హౌస్ ఉష్ణోగ్రత ఎంత?” → “ఉష్ణోగ్రత 27.5°C, నేల తేమ 48% ఉంది.”
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-2 items-center">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-brand-600">{t('nav.about')}</span>
            <h2 className="mt-2 text-3xl font-extrabold text-slate-900">
              Precision Greenhouse Control Built for Real Farmers
            </h2>
            <p className="mt-4 text-slate-600 leading-relaxed">
              Conventional polyhouses waste water through fixed-timer irrigation and suffer crop losses from late disease detection. GREENMIND AI unites low-cost ESP32 microcontrollers, safety-interlocked relay automation, AI leaf diagnostics, and 22 scheduled Indian languages in one unified platform.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm font-medium text-slate-700">
              {[
                'Strict separation between verified ESP32 hardware telemetry and Hackathon Demo Mode',
                'Low-water tank protection, maximum runtime watchdog, and cycle cooldowns',
                'Downloadable CSV compliance & water conservation reports',
              ].map((point) => (
                <li key={point} className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-600" />
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <div className="card-interactive rounded-3xl border border-earth-200 bg-white p-8 shadow-card">
            <h3 className="text-lg font-bold text-slate-900">Hardware Stack Supported</h3>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              {[
                'ESP32 DevKit v1 Wi-Fi MCU',
                'DHT22 Temp & Humidity',
                'Capacitive Soil Moisture',
                'LDR Light Intensity',
                'Water Tank Level Sensor',
                '3-Channel Relay + DC Pump',
                'Greenhouse Exhaust Fan',
                'Evaporative Misting Valve',
              ].map((hw) => (
                <div key={hw} className="rounded-xl bg-brand-50/70 px-3.5 py-2.5 font-medium text-brand-900 border border-brand-100">
                  {hw}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="bg-white border-y border-earth-200 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-extrabold uppercase tracking-wider text-brand-600">{t('nav.features')}</span>
            <h2 className="mt-2 text-3xl font-extrabold text-slate-900">Everything Needed to Run a Smart Polyhouse</h2>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="card-interactive rounded-2xl border border-earth-200 bg-earth-50/60 p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white shadow-soft">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-extrabold uppercase tracking-wider text-brand-600">{t('nav.how_it_works')}</span>
          <h2 className="mt-2 text-3xl font-extrabold text-slate-900">How GREENMIND AI Works</h2>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {WORKFLOW_STEPS.map((w) => (
            <div key={w.step} className="card-interactive rounded-2xl border border-earth-200 bg-white p-6 shadow-card">
              <span className="text-xs font-extrabold text-brand-600">STEP {w.step}</span>
              <h3 className="mt-1.5 text-base font-bold text-slate-900">{w.title}</h3>
              <p className="mt-2 text-sm text-slate-600">{w.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Smart Irrigation & AI Assistant */}
      <section id="irrigation" className="bg-brand-50/70 border-y border-brand-100 py-16">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2">
          <div className="card-interactive rounded-3xl bg-white p-8 shadow-card border border-brand-100">
            <Droplets className="h-8 w-8 text-brand-600" />
            <h3 className="mt-4 text-2xl font-extrabold text-slate-900">{t('nav.irrigation')}</h3>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Automatically activates the DC pump when root moisture dips below your crop threshold—but never runs dry. Low-water protection (&lt;15%), max runtime cutoffs (180s), cycle cooldowns, and instant Emergency Stop protect hardware and crops.
            </p>
          </div>

          <div id="ai-assistant" className="card-interactive rounded-3xl bg-white p-8 shadow-card border border-brand-100">
            <Bot className="h-8 w-8 text-brand-600" />
            <h3 className="mt-4 text-2xl font-extrabold text-slate-900">AI Farming & 22-Language Voice AI</h3>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Farmers can speak or type naturally across all 22 constitutionally scheduled Indian languages plus English, with automatic regional location suggestion and safety-confirmed actuator commands.
            </p>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-8 rounded-3xl border border-earth-200 bg-white p-8 shadow-card lg:grid-cols-2">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-brand-600">{t('nav.contact')}</span>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900">Deploy GREENMIND AI in Your Greenhouse</h2>
            <p className="mt-3 text-sm text-slate-600">
              Questions about ESP32 calibration, Supabase setup, or crop profiles? Reach out to our agri-engineering team.
            </p>
            <div className="mt-6 space-y-3 text-sm text-slate-700">
              <p className="flex items-center gap-2.5"><Mail className="h-4 w-4 text-brand-600" /> support@greenmind-ai.agri</p>
              <p className="flex items-center gap-2.5"><Phone className="h-4 w-4 text-brand-600" /> +91 90000 12345</p>
              <p className="flex items-center gap-2.5"><MapPin className="h-4 w-4 text-brand-600" /> Smart AgriTech Innovation Lab, India</p>
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setContactSent(true);
            }}
            className="space-y-4"
          >
            <input
              required
              type="text"
              placeholder={t('auth.full_name')}
              className="w-full rounded-xl border border-earth-200 px-4 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
            <input
              required
              type="email"
              placeholder={t('auth.email')}
              className="w-full rounded-xl border border-earth-200 px-4 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
            <textarea
              required
              rows="3"
              placeholder="Tell us about your greenhouse or crop setup..."
              className="w-full rounded-xl border border-earth-200 px-4 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
            <button
              type="submit"
              className="btn-interactive rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Send Message
            </button>
            {contactSent && (
              <p className="text-xs font-semibold text-emerald-700">
                Inquiry recorded locally for demonstration. Sign up above to open the live platform!
              </p>
            )}
          </form>
        </div>
      </section>

      <footer className="border-t border-earth-200 bg-white py-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} GREENMIND AI — {t('landing.tagline')}
      </footer>
    </div>
  );
}
