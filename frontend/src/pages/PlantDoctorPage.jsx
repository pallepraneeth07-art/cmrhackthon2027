import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ImagePlus, Leaf, Loader2, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { StatusBadge } from '../components/StatusPill';

export default function PlantDoctorPage() {
  const { t } = useLanguage();
  const [cropName, setCropName] = useState('Tomato');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [useDemoSample, setUseDemoSample] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');

  async function loadInitial() {
    try {
      const [caps, diags] = await Promise.all([
        apiRequest('/ai/capabilities'),
        apiRequest('/ai/diagnoses'),
      ]);
      setAiConfigured(Boolean(caps.ai_configured));
      setHistory(diags.diagnoses || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadInitial();
  }, []);

  // Revoke object URLs on replacement/unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleFileChange(e) {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
    setResult(null);
    setError('');
  }

  async function handleAnalyze(e) {
    e.preventDefault();
    if (!file) {
      setError('Please upload a plant leaf image first.');
      return;
    }
    setAnalyzing(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('crop_name', cropName);
      formData.append('use_demo_sample', String(useDemoSample));
      formData.append('image', file);
      const res = await apiRequest('/ai/plant-doctor', {
        method: 'POST',
        body: formData,
      });
      setResult(res);
      await loadInitial();
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{t('page.plant_doctor')}</h1>
        <p className="text-sm text-slate-600">
          Upload a plant leaf image for AI disease screening, symptom analysis, organic treatments, and preventive care.
        </p>
      </div>

      {!aiConfigured && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs sm:text-sm text-amber-950">
          <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <p className="font-bold">Live Vision AI Key Not Configured</p>
            <p className="mt-0.5">
              Set <code className="rounded bg-amber-100 px-1">AI_PROVIDER=openai</code> (or <code className="rounded bg-amber-100 px-1">gemini</code>) and your API key in <code className="rounded bg-amber-100 px-1">backend/.env</code> for live image diagnosis. Without a key, GreenMind AI explicitly reports an unavailable state unless you check <strong>Run Demo Sample Diagnosis</strong> below.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upload Form */}
        <form onSubmit={handleAnalyze} className="rounded-2xl border border-earth-200 bg-white p-6 shadow-card space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Select Crop</label>
            <select
              value={cropName}
              onChange={(e) => setCropName(e.target.value)}
              className="w-full rounded-xl border border-earth-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none"
            >
              {['Tomato', 'Chilli', 'Cucumber', 'Lettuce', 'Spinach', 'Capsicum'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/40 p-6 cursor-pointer hover:bg-brand-50 transition">
            {previewUrl ? (
              <img src={previewUrl} alt="Leaf preview" className="max-h-52 rounded-xl object-contain" />
            ) : (
              <>
                <ImagePlus className="h-8 w-8 text-brand-600" />
                <span className="mt-2 text-sm font-semibold text-brand-900">Click to upload leaf photo</span>
                <span className="text-xs text-slate-500">JPEG, PNG or WEBP up to 8 MB</span>
              </>
            )}
            <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
          </label>

          {!aiConfigured && (
            <label className="flex items-center gap-2.5 rounded-xl bg-amber-50/80 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-950">
              <input
                type="checkbox"
                checked={useDemoSample}
                onChange={(e) => setUseDemoSample(e.target.checked)}
                className="h-4 w-4 accent-amber-600"
              />
              Run Demo Sample Diagnosis (clearly labeled DEMO DATA for hackathon presentation)
            </label>
          )}

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <button
            disabled={analyzing}
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-sm font-bold text-white shadow-soft hover:bg-brand-700 disabled:opacity-60"
          >
            {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Leaf className="h-4 w-4" />}
            Analyze Plant Health
          </button>
        </form>

        {/* Diagnosis Result */}
        <div className="rounded-2xl border border-earth-200 bg-white p-6 shadow-card">
          <h2 className="text-base font-bold text-slate-900 mb-3">Diagnosis Result</h2>
          {!result ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-400">
              Upload an image and click Analyze to view diagnosis details.
            </div>
          ) : result.analysis_mode === 'unavailable' ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-2">
              <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
                <ShieldAlert className="h-5 w-5 text-amber-600" />
                {result.disease_name}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{result.notes}</p>
            </div>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-extrabold text-slate-900">{result.disease_name}</h3>
                <StatusBadge
                  status={result.analysis_mode === 'demo' ? 'warning' : 'normal'}
                  label={result.analysis_mode === 'demo' ? 'DEMO DIAGNOSIS' : `Confidence ${result.confidence ?? '—'}%`}
                />
              </div>

              {result.notes && <p className="text-xs text-slate-600 bg-earth-50 p-3 rounded-xl">{result.notes}</p>}

              <div>
                <p className="text-xs font-bold uppercase text-slate-500">Observed Symptoms</p>
                <ul className="mt-1.5 list-disc pl-5 space-y-1 text-xs text-slate-700">
                  {(result.symptoms || []).map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>

              <div>
                <p className="text-xs font-bold uppercase text-slate-500">Recommended Treatments</p>
                <ul className="mt-1.5 list-disc pl-5 space-y-1 text-xs text-slate-700">
                  {(result.treatments || []).map((t, i) => <li key={i}>{t}</li>)}
                </ul>
              </div>

              <div>
                <p className="text-xs font-bold uppercase text-slate-500">Preventive Measures</p>
                <ul className="mt-1.5 list-disc pl-5 space-y-1 text-xs text-slate-700">
                  {(result.preventive_measures || []).map((p, i) => <li key={i}>{p}</li>)}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Diagnosis History */}
      <div className="rounded-2xl border border-earth-200 bg-white p-6 shadow-card">
        <h2 className="text-base font-bold text-slate-900 mb-3">Previous Diagnoses</h2>
        <div className="space-y-2.5">
          {history.length === 0 ? (
            <p className="text-xs text-slate-400">No stored diagnoses yet.</p>
          ) : (
            history.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-earth-100 bg-earth-50/50 p-3.5 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{d.crop_name} — {d.disease_name}</p>
                  <p className="text-slate-500">{new Date(d.created_at).toLocaleString()}</p>
                </div>
                <StatusBadge
                  status={d.analysis_mode === 'demo' ? 'warning' : 'normal'}
                  label={d.analysis_mode === 'demo' ? 'DEMO DATA' : 'AI LIVE'}
                />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
