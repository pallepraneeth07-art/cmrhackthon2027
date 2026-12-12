import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Bot,
  CloudSun,
  Cpu,
  Droplets,
  FileBarChart2,
  FlaskConical,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Mic,
  Sprout,
  User,
  Waves,
  X,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import { LanguageSelector, LocationSuggestionBanner, VoiceQuickToggle } from './LanguageSelector';
import { DemoDataBanner } from './StatusPill';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useMode } from '../context/ModeContext';

const NAV_ITEMS = [
  { to: '/app/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { to: '/app/irrigation', labelKey: 'nav.irrigation', icon: Droplets },
  { to: '/app/voice-ai', labelKey: 'nav.voice_ai', icon: Mic },
  { to: '/app/plant-doctor', labelKey: 'nav.plant_doctor', icon: Leaf },
  { to: '/app/farmer-assistant', labelKey: 'nav.farmer_assistant', icon: Bot },
  { to: '/app/crops', labelKey: 'nav.crops', icon: Sprout },
  { to: '/app/climate', labelKey: 'nav.climate', icon: CloudSun },
  { to: '/app/devices', labelKey: 'nav.devices', icon: Cpu },
  { to: '/app/water-analytics', labelKey: 'nav.water_analytics', icon: Waves },
  { to: '/app/alerts', labelKey: 'nav.alerts', icon: Bell },
  { to: '/app/reports', labelKey: 'nav.reports', icon: FileBarChart2 },
  { to: '/app/profile', labelKey: 'nav.profile', icon: User },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const { mode, isDemo, switchMode } = useMode();
  const { t, voiceEnabled } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  function handleLogout() {
    logout();
    navigate('/');
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-3 py-5 border-r border-earth-200">
      <div>
        <div className="px-2 pb-5">
          <BrandLogo showTagline />
        </div>
        <nav className="space-y-1">
          {NAV_ITEMS.map(({ to, labelKey, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-soft'
                    : 'text-slate-600 hover:bg-brand-50 hover:text-brand-800 hover:translate-x-0.5'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-110" />
              <span className="truncate">{t(labelKey)}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="mt-6 border-t border-earth-200 pt-4 px-2">
        <div className="mb-3 rounded-xl bg-earth-50 p-3">
          <p className="text-xs font-semibold text-slate-800 truncate">{user?.full_name}</p>
          <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
        </div>
        <button
          onClick={handleLogout}
          className="btn-interactive flex w-full items-center justify-center gap-2 rounded-xl border border-earth-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700"
        >
          <LogOut className="h-3.5 w-3.5" />
          {t('nav.sign_out')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-earth-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 sticky top-0 h-screen overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85vw] h-full overflow-y-auto bg-white animate-fade-up">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-earth-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-earth-200 p-2 text-slate-700 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden md:flex items-center gap-2 text-xs font-semibold text-slate-600">
              <Activity className="h-4 w-4 text-brand-600" />
              <span>{t('topbar.console')}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <VoiceQuickToggle />
            <LanguageSelector compact />

            {/* Hardware vs Demo Mode Toggle */}
            <div className="flex items-center gap-1 rounded-xl bg-earth-100 p-1">
              <button
                onClick={() => switchMode('hardware')}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                  mode === 'hardware'
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Cpu className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t('topbar.real_hardware')}</span>
              </button>
              <button
                onClick={() => switchMode('demo')}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                  mode === 'demo'
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t('topbar.demo_mode')}</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <LocationSuggestionBanner />
          {isDemo && <DemoDataBanner onSwitchToHardware={() => switchMode('hardware')} />}
          <div key={location.pathname} className="animate-fade-up">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Floating Quick Voice Launcher */}
      {voiceEnabled && location.pathname !== '/app/voice-ai' && (
        <Link
          to="/app/voice-ai"
          title={t('nav.voice_ai')}
          className="btn-interactive fixed bottom-5 right-5 z-40 flex h-13 w-13 items-center justify-center rounded-full bg-brand-600 p-3.5 text-white shadow-soft ring-4 ring-brand-200/70 hover:bg-brand-700"
        >
          <Mic className="h-5 w-5" />
        </Link>
      )}
    </div>
  );
}
