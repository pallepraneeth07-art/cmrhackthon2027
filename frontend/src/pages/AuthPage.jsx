import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { LanguageSelector, LocationSuggestionBanner } from '../components/LanguageSelector';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiRequest } from '../services/api';

function evaluatePasswordStrength(pw) {
  const checks = {
    length: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    number: /[0-9]/.test(pw),
  };
  const score = Object.values(checks).filter(Boolean).length;
  return { checks, score, valid: score === 4 };
}

function PasswordInput({
  label,
  value,
  onChange,
  placeholder,
  show,
  onToggleShow,
  autoComplete,
  minLength,
}) {
  const { t } = useLanguage();
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold text-slate-700">{label}</label>
      <div className="relative">
        <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
        <input
          required
          minLength={minLength}
          type={show ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          className="w-full rounded-xl border border-earth-200 py-2.5 pl-9 pr-10 text-sm transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
        />
        <button
          type="button"
          onClick={onToggleShow}
          aria-label={show ? t('auth.hide_password') : t('auth.show_password')}
          className="absolute right-2.5 top-2.5 rounded-lg p-1 text-slate-400 transition hover:bg-earth-100 hover:text-slate-700"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

function PasswordStrengthMeter({ password, confirmPassword }) {
  const { t } = useLanguage();
  const { checks, score, valid } = useMemo(() => evaluatePasswordStrength(password), [password]);
  const hasConfirm = confirmPassword.length > 0;
  const matches = hasConfirm && password === confirmPassword;

  const barColors = ['bg-slate-200', 'bg-rose-500', 'bg-amber-500', 'bg-lime-500', 'bg-emerald-600'];

  return (
    <div className="space-y-2 rounded-xl bg-earth-50/80 p-3 text-xs border border-earth-200">
      <div className="flex gap-1.5">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
              score >= step ? barColors[score] : 'bg-earth-200'
            }`}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-600">
        <span className={checks.length ? 'text-emerald-700 font-semibold' : ''}>• 8+ characters</span>
        <span className={checks.upper ? 'text-emerald-700 font-semibold' : ''}>• Uppercase (A-Z)</span>
        <span className={checks.lower ? 'text-emerald-700 font-semibold' : ''}>• Lowercase (a-z)</span>
        <span className={checks.number ? 'text-emerald-700 font-semibold' : ''}>• Number (0-9)</span>
      </div>

      {hasConfirm && (
        <div
          className={`flex items-center gap-1.5 pt-1 text-[11px] font-bold ${
            matches && valid ? 'text-emerald-700' : matches ? 'text-amber-700' : 'text-rose-600'
          }`}
        >
          {matches ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <XCircle className="h-3.5 w-3.5 shrink-0" />}
          <span>
            {matches
              ? valid
                ? t('auth.passwords_match')
                : t('auth.strength_hint')
              : t('auth.passwords_mismatch')}
          </span>
        </div>
      )}
    </div>
  );
}

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const paramMode = searchParams.get('mode');
  const initialMode =
    paramMode === 'register' ? 'register' : paramMode === 'forgot' || paramMode === 'reset' ? 'forgot' : 'login';

  const [authMode, setAuthMode] = useState(initialMode);
  const [resetStep, setResetStep] = useState(paramMode === 'reset' ? 'confirm' : 'request');

  const [form, setForm] = useState({
    full_name: '',
    email: searchParams.get('email') || '',
    password: '',
    confirm_password: '',
    location: 'Hyderabad, India',
  });

  const [resetForm, setResetForm] = useState({
    email: searchParams.get('email') || '',
    otp_code: '',
    reset_token: searchParams.get('token') || '',
    new_password: '',
    confirm_password: '',
  });

  const [showPw, setShowPw] = useState({
    login: false,
    reg: false,
    regConfirm: false,
    resetNew: false,
    resetConfirm: false,
  });

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [devOtpPreview, setDevOtpPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuth();
  const { language, t } = useLanguage();
  const navigate = useNavigate();

  useEffect(() => {
    if (paramMode === 'register') setAuthMode('register');
    else if (paramMode === 'forgot' || paramMode === 'reset') setAuthMode('forgot');
    else if (paramMode === 'login') setAuthMode('login');
  }, [paramMode]);

  const regStrength = useMemo(() => evaluatePasswordStrength(form.password), [form.password]);
  const regValid = regStrength.valid && form.password === form.confirm_password;

  const resetStrength = useMemo(() => evaluatePasswordStrength(resetForm.new_password), [resetForm.new_password]);
  const resetValid =
    resetStrength.valid &&
    resetForm.new_password === resetForm.confirm_password &&
    (resetForm.otp_code.trim().length >= 6 || resetForm.reset_token.trim().length >= 16);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (authMode === 'register' && !regValid) {
      setError(form.password !== form.confirm_password ? t('auth.passwords_mismatch') : t('auth.strength_hint'));
      return;
    }

    setSubmitting(true);
    try {
      if (authMode === 'login') {
        await login(form.email, form.password);
      } else {
        await register({
          full_name: form.full_name,
          email: form.email,
          password: form.password,
          confirm_password: form.confirm_password,
          location: form.location,
          preferred_language: language,
        });
      }
      navigate('/app/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestReset(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setDevOtpPreview('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetForm.email }),
      });
      setSuccessMsg(res.message);
      if (res.dev_preview_otp) {
        setDevOtpPreview(res.dev_preview_otp);
      }
      setResetStep('confirm');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCompleteReset(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!resetValid) {
      setError(
        resetForm.new_password !== resetForm.confirm_password ? t('auth.passwords_mismatch') : t('auth.strength_hint')
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: resetForm.email,
          otp_code: resetForm.otp_code || null,
          reset_token: resetForm.reset_token || null,
          new_password: resetForm.new_password,
          confirm_password: resetForm.confirm_password,
        }),
      });
      setSuccessMsg(res.message);
      setDevOtpPreview('');
      setForm((prev) => ({ ...prev, email: resetForm.email, password: '' }));
      setResetForm({ email: resetForm.email, otp_code: '', reset_token: '', new_password: '', confirm_password: '' });
      setAuthMode('login');
      setResetStep('request');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-earth-50 flex flex-col justify-center px-4 py-8">
      <div className="mx-auto w-full max-w-md animate-fade-up">
        <div className="mb-4 flex items-center justify-between gap-2">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('auth.back_home')}
          </Link>
          <LanguageSelector compact />
        </div>

        <LocationSuggestionBanner />

        <div className="rounded-3xl border border-earth-200 bg-white p-7 sm:p-8 shadow-soft transition-all duration-300">
          <BrandLogo showTagline />

          {authMode !== 'forgot' ? (
            <>
              <div className="mt-6 grid grid-cols-2 rounded-xl bg-earth-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setError('');
                    setSuccessMsg('');
                  }}
                  className={`rounded-lg py-2 text-xs font-bold transition-all ${
                    authMode === 'login' ? 'bg-white text-brand-800 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {t('auth.login')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setError('');
                    setSuccessMsg('');
                  }}
                  className={`rounded-lg py-2 text-xs font-bold transition-all ${
                    authMode === 'register' ? 'bg-white text-brand-800 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {t('auth.register')}
                </button>
              </div>

              {successMsg && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 animate-fade-up">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {successMsg}
                </div>
              )}

              <form key={authMode} onSubmit={handleSubmit} className="mt-6 space-y-4 animate-fade-up">
                {authMode === 'register' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">{t('auth.full_name')}</label>
                    <div className="relative">
                      <User className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <input
                        required
                        minLength={2}
                        type="text"
                        placeholder="Ravi Kumar"
                        value={form.full_name}
                        onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                        className="w-full rounded-xl border border-earth-200 py-2.5 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{t('auth.email')}</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      required
                      type="email"
                      autoComplete="email"
                      placeholder="farmer@greenmind.ai"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full rounded-xl border border-earth-200 py-2.5 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
                    />
                  </div>
                </div>

                <PasswordInput
                  label={t('auth.password')}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder={authMode === 'register' ? t('auth.strength_hint') : 'Enter password'}
                  show={authMode === 'login' ? showPw.login : showPw.reg}
                  onToggleShow={() =>
                    setShowPw((p) =>
                      authMode === 'login' ? { ...p, login: !p.login } : { ...p, reg: !p.reg }
                    )
                  }
                  autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                  minLength={authMode === 'register' ? 8 : 1}
                />

                {authMode === 'login' && (
                  <div className="flex justify-end -mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('forgot');
                        setResetStep('request');
                        setResetForm((r) => ({ ...r, email: form.email }));
                        setError('');
                        setSuccessMsg('');
                      }}
                      className="text-xs font-semibold text-brand-700 hover:text-brand-900 hover:underline"
                    >
                      {t('auth.forgot_password')}
                    </button>
                  </div>
                )}

                {authMode === 'register' && (
                  <>
                    <PasswordInput
                      label={t('auth.confirm_password')}
                      value={form.confirm_password}
                      onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                      placeholder={t('auth.confirm_password')}
                      show={showPw.regConfirm}
                      onToggleShow={() => setShowPw((p) => ({ ...p, regConfirm: !p.regConfirm }))}
                      autoComplete="new-password"
                      minLength={8}
                    />

                    <PasswordStrengthMeter password={form.password} confirmPassword={form.confirm_password} />

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">{t('auth.location')}</label>
                      <div className="relative">
                        <MapPin className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                        <input
                          type="text"
                          value={form.location}
                          onChange={(e) => setForm({ ...form, location: e.target.value })}
                          className="w-full rounded-xl border border-earth-200 py-2.5 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
                        />
                      </div>
                    </div>
                  </>
                )}

                {error && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 animate-fade-up">
                    {error}
                  </div>
                )}

                <button
                  disabled={submitting || (authMode === 'register' && !regValid)}
                  type="submit"
                  className="btn-interactive flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-sm font-bold text-white shadow-soft hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {authMode === 'login' ? t('auth.submit_login') : t('auth.submit_register')}
                </button>
              </form>
            </>
          ) : (
            /* Forgot / Reset Password Flow */
            <div className="mt-6 space-y-4 animate-fade-up">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">{t('auth.reset_title')}</h2>
                  <p className="text-xs text-slate-500">{t('auth.reset_subtitle')}</p>
                </div>
              </div>

              {successMsg && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                  {successMsg}
                </div>
              )}

              {devOtpPreview && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                  <p className="font-bold">SMTP Not Configured (Development Preview OTP):</p>
                  <p className="mt-1">
                    Use OTP <span className="rounded bg-amber-200 px-1.5 py-0.5 font-mono font-extrabold">{devOtpPreview}</span> — configure <code className="font-mono">SMTP_*</code> in <code className="font-mono">backend/.env</code> for live email delivery.
                  </p>
                </div>
              )}

              {resetStep === 'request' ? (
                <form onSubmit={handleRequestReset} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">{t('auth.email')}</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <input
                        required
                        type="email"
                        placeholder="farmer@greenmind.ai"
                        value={resetForm.email}
                        onChange={(e) => setResetForm({ ...resetForm, email: e.target.value })}
                        className="w-full rounded-xl border border-earth-200 py-2.5 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                      {error}
                    </div>
                  )}

                  <button
                    disabled={submitting}
                    type="submit"
                    className="btn-interactive flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-sm font-bold text-white shadow-soft hover:bg-brand-700 disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {t('auth.send_otp')}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleCompleteReset} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">{t('auth.email')}</label>
                    <input
                      required
                      type="email"
                      value={resetForm.email}
                      onChange={(e) => setResetForm({ ...resetForm, email: e.target.value })}
                      className="w-full rounded-xl border border-earth-200 px-3.5 py-2.5 text-sm bg-earth-50"
                    />
                  </div>

                  {!resetForm.reset_token && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">{t('auth.otp_code')}</label>
                      <div className="relative">
                        <ShieldCheck className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                        <input
                          required
                          minLength={6}
                          maxLength={6}
                          type="text"
                          placeholder="123456"
                          value={resetForm.otp_code}
                          onChange={(e) => setResetForm({ ...resetForm, otp_code: e.target.value })}
                          className="w-full rounded-xl border border-earth-200 py-2.5 pl-9 pr-3 text-sm tracking-widest font-mono focus:border-brand-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <PasswordInput
                    label={t('auth.new_password')}
                    value={resetForm.new_password}
                    onChange={(e) => setResetForm({ ...resetForm, new_password: e.target.value })}
                    placeholder={t('auth.strength_hint')}
                    show={showPw.resetNew}
                    onToggleShow={() => setShowPw((p) => ({ ...p, resetNew: !p.resetNew }))}
                    autoComplete="new-password"
                    minLength={8}
                  />

                  <PasswordInput
                    label={t('auth.confirm_new_password')}
                    value={resetForm.confirm_password}
                    onChange={(e) => setResetForm({ ...resetForm, confirm_password: e.target.value })}
                    placeholder={t('auth.confirm_new_password')}
                    show={showPw.resetConfirm}
                    onToggleShow={() => setShowPw((p) => ({ ...p, resetConfirm: !p.resetConfirm }))}
                    autoComplete="new-password"
                    minLength={8}
                  />

                  <PasswordStrengthMeter
                    password={resetForm.new_password}
                    confirmPassword={resetForm.confirm_password}
                  />

                  {error && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                      {error}
                    </div>
                  )}

                  <button
                    disabled={submitting || !resetValid}
                    type="submit"
                    className="btn-interactive flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-sm font-bold text-white shadow-soft hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {t('auth.update_password')}
                  </button>
                </form>
              )}

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setResetStep('request');
                    setError('');
                    setSuccessMsg('');
                    setDevOtpPreview('');
                  }}
                  className="text-xs font-semibold text-brand-700 hover:underline"
                >
                  {t('auth.back_to_login')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
