import React, { useEffect, useState } from 'react';
import { Plus, Sprout } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { ErrorState, LoadingState } from '../components/StatusPill';

export default function CropsPage() {
  const { t } = useLanguage();
  const [crops, setCrops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: '',
    scientific_name: '',
    growth_stage: 'Vegetative',
    ideal_temp_min: 20,
    ideal_temp_max: 28,
    ideal_humidity_min: 55,
    ideal_humidity_max: 75,
    ideal_soil_moisture_min: 45,
    ideal_soil_moisture_max: 65,
    irrigation_guidance: '',
    care_guidance: '',
  });

  async function loadCrops() {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/crops');
      setCrops(res.crops || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCrops();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/crops', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          ideal_temp_min: Number(form.ideal_temp_min),
          ideal_temp_max: Number(form.ideal_temp_max),
          ideal_humidity_min: Number(form.ideal_humidity_min),
          ideal_humidity_max: Number(form.ideal_humidity_max),
          ideal_soil_moisture_min: Number(form.ideal_soil_moisture_min),
          ideal_soil_moisture_max: Number(form.ideal_soil_moisture_max),
        }),
      });
      setShowAdd(false);
      setForm({
        name: '',
        scientific_name: '',
        growth_stage: 'Vegetative',
        ideal_temp_min: 20,
        ideal_temp_max: 28,
        ideal_humidity_min: 55,
        ideal_humidity_max: 75,
        ideal_soil_moisture_min: 45,
        ideal_soil_moisture_max: 65,
        irrigation_guidance: '',
        care_guidance: '',
      });
      await loadCrops();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t('page.crops')}</h1>
          <p className="text-sm text-slate-600">
            Ideal climate targets, growth stages, irrigation schedules, and care guidance for greenhouse crops.
          </p>
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white shadow-soft hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          Add Custom Crop
        </button>
      </div>

      {error && <ErrorState message={error} onRetry={loadCrops} />}

      {showAdd && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-brand-200 bg-white p-6 shadow-card space-y-4">
          <h2 className="text-base font-bold text-slate-900">Create Custom Crop Profile</h2>
          <div className="grid gap-4 sm:grid-cols-3 text-xs">
            <input required placeholder="Crop Name (e.g., Strawberry)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-earth-200 px-3 py-2" />
            <input placeholder="Scientific Name" value={form.scientific_name} onChange={(e) => setForm({ ...form, scientific_name: e.target.value })} className="rounded-xl border border-earth-200 px-3 py-2" />
            <input required placeholder="Growth Stage" value={form.growth_stage} onChange={(e) => setForm({ ...form, growth_stage: e.target.value })} className="rounded-xl border border-earth-200 px-3 py-2" />
            <input required type="number" step="0.5" placeholder="Min Temp °C" value={form.ideal_temp_min} onChange={(e) => setForm({ ...form, ideal_temp_min: e.target.value })} className="rounded-xl border border-earth-200 px-3 py-2" />
            <input required type="number" step="0.5" placeholder="Max Temp °C" value={form.ideal_temp_max} onChange={(e) => setForm({ ...form, ideal_temp_max: e.target.value })} className="rounded-xl border border-earth-200 px-3 py-2" />
            <input required type="number" step="1" placeholder="Min Soil Moisture %" value={form.ideal_soil_moisture_min} onChange={(e) => setForm({ ...form, ideal_soil_moisture_min: e.target.value })} className="rounded-xl border border-earth-200 px-3 py-2" />
          </div>
          <textarea required placeholder="Irrigation recommendations..." value={form.irrigation_guidance} onChange={(e) => setForm({ ...form, irrigation_guidance: e.target.value })} className="w-full rounded-xl border border-earth-200 px-3 py-2 text-xs" rows="2" />
          <textarea required placeholder="Plant care guidance..." value={form.care_guidance} onChange={(e) => setForm({ ...form, care_guidance: e.target.value })} className="w-full rounded-xl border border-earth-200 px-3 py-2 text-xs" rows="2" />
          <div className="flex gap-2">
            <button type="submit" className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white">Save Crop</button>
            <button type="button" onClick={() => setShowAdd(false)} className="rounded-xl border border-earth-200 px-4 py-2 text-xs font-semibold">Cancel</button>
          </div>
        </form>
      )}

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {crops.map((crop) => (
          <div key={crop.id} className="rounded-2xl border border-earth-200 bg-white p-5 shadow-card space-y-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Sprout className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{crop.name}</h3>
                  <p className="text-[11px] italic text-slate-500">{crop.scientific_name || 'Custom Crop'}</p>
                </div>
              </div>
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-800">
                {crop.growth_stage}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-xl bg-earth-50 p-3 text-center text-[11px]">
              <div>
                <p className="text-slate-500">Temp</p>
                <p className="font-bold text-slate-900">{crop.ideal_temp_min}–{crop.ideal_temp_max}°C</p>
              </div>
              <div>
                <p className="text-slate-500">Humidity</p>
                <p className="font-bold text-slate-900">{crop.ideal_humidity_min}–{crop.ideal_humidity_max}%</p>
              </div>
              <div>
                <p className="text-slate-500">Soil</p>
                <p className="font-bold text-slate-900">{crop.ideal_soil_moisture_min}–{crop.ideal_soil_moisture_max}%</p>
              </div>
            </div>

            <div className="text-xs space-y-1.5 text-slate-600">
              <p><span className="font-bold text-slate-800">Irrigation:</span> {crop.irrigation_guidance}</p>
              <p><span className="font-bold text-slate-800">Care:</span> {crop.care_guidance}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
