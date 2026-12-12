import React, { useState } from 'react';
import { CheckCircle2, MapPin, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { language, languages, setLanguage, detectLocationManually, t } = useLanguage();
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    location: user?.location || '',
    preferred_language: user?.preferred_language || language || 'en',
  });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  async function handleSave(e) {
    e.preventDefault();
    setSaved(false);
    setError('');
    try {
      await updateProfile(form);
      setLanguage(form.preferred_language, false);
      setSaved(true);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{t('page.profile')}</h1>
        <p className="text-sm text-slate-600">
          Manage account details and preferred language across all 22 Indian languages.
        </p>
      </div>

      <form onSubmit={handleSave} className="card-interactive rounded-2xl border border-earth-200 bg-white p-6 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-earth-100">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
              <User className="h-6 w-6" />
            </div>
            <div>
              <p className="font-bold text-slate-900">{user?.full_name}</p>
              <p className="text-xs text-slate-500">{user?.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={detectLocationManually}
            className="btn-interactive inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-800 hover:bg-brand-100"
          >
            <MapPin className="h-3.5 w-3.5" />
            Detect Regional Language
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{t('auth.full_name')}</label>
            <input
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full rounded-xl border border-earth-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Phone</label>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+91 ..."
              className="w-full rounded-xl border border-earth-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{t('auth.location')}</label>
            <input
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="w-full rounded-xl border border-earth-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{t('topbar.language')}</label>
            <select
              value={form.preferred_language}
              onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
              className="w-full rounded-xl border border-earth-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none"
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native} ({l.name})
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
        {saved && (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" /> Profile updated successfully.
          </p>
        )}

        <button
          type="submit"
          className="btn-interactive rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
        >
          {t('common.save')}
        </button>
      </form>
    </div>
  );
}
