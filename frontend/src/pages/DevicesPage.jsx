import React, { useCallback, useEffect, useState } from 'react';
import { Cpu, Fan, HelpCircle, RefreshCw, Sparkles, Waves } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useMode } from '../context/ModeContext';
import { ErrorState, LoadingState, StatusBadge } from '../components/StatusPill';

export default function DevicesPage() {
  const { mode } = useMode();
  const { t } = useLanguage();
  const [devices, setDevices] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cmdMsg, setCmdMsg] = useState('');

  const loadDevices = useCallback(async () => {
    setError('');
    try {
      const res = await apiRequest(`/devices?mode=${mode}`);
      setDevices(res.devices || []);
      const firstId = res.devices?.[0]?.device_id || (mode === 'demo' ? 'GREENMIND_DEMO_01' : 'GREENMIND_ESP32_01');
      const hist = await apiRequest(`/devices/${firstId}/history?mode=${mode}`);
      setHistory(hist.commands || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    setLoading(true);
    loadDevices();
  }, [loadDevices]);

  async function sendCommand(deviceId, commandType) {
    setCmdMsg('');
    setError('');
    try {
      const res = await apiRequest(`/devices/${deviceId}/command`, {
        method: 'POST',
        body: JSON.stringify({ command_type: commandType, mode }),
      });
      setCmdMsg(res.message || `Command ${commandType} queued.`);
      await loadDevices();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t('page.devices')}</h1>
          <p className="text-sm text-slate-600">Monitor microcontroller heartbeats, sensor diagnostics, and relay actuators.</p>
        </div>
        <button
          onClick={loadDevices}
          className="inline-flex items-center gap-1.5 rounded-xl border border-earth-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-earth-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {t('dash.refresh')}
        </button>
      </div>

      {cmdMsg && <div className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm font-semibold text-brand-900">{cmdMsg}</div>}
      {error && <ErrorState message={error} onRetry={loadDevices} />}

      {devices.map((dev) => {
        const connected = dev.connection_status === 'connected';
        return (
          <div key={dev.device_id} className="rounded-2xl border border-earth-200 bg-white p-6 shadow-card space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-earth-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Cpu className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">{dev.name}</h2>
                  <p className="text-xs text-slate-500">
                    ID: <span className="font-mono font-semibold">{dev.device_id}</span> • Firmware {dev.firmware_version}
                  </p>
                </div>
              </div>
              <StatusBadge status={connected ? 'normal' : 'offline'} label={connected ? 'Connected' : 'Disconnected'} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <div className="rounded-xl bg-earth-50 p-3.5">
                <p className="text-slate-500">Last Heartbeat</p>
                <p className="mt-1 font-bold text-slate-900">
                  {dev.last_heartbeat ? new Date(dev.last_heartbeat).toLocaleString() : 'Never received'}
                </p>
              </div>
              <div className="rounded-xl bg-earth-50 p-3.5">
                <p className="text-slate-500">Water Pump Relay</p>
                <p className="mt-1 font-bold text-slate-900">{dev.pump_status}</p>
              </div>
              <div className="rounded-xl bg-earth-50 p-3.5">
                <p className="text-slate-500">Exhaust Fan Relay</p>
                <p className="mt-1 font-bold text-slate-900">{dev.fan_status}</p>
              </div>
              <div className="rounded-xl bg-earth-50 p-3.5">
                <p className="text-slate-500">Misting System Relay</p>
                <p className="mt-1 font-bold text-slate-900">{dev.misting_status}</p>
              </div>
            </div>

            {/* Per-sensor health */}
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Sensor Health</p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(dev.sensor_health || {}).map(([sensor, st]) => (
                  <StatusBadge
                    key={sensor}
                    status={st === 'ok' ? 'normal' : st === 'awaiting_data' ? 'offline' : 'critical'}
                    label={`${sensor}: ${st}`}
                  />
                ))}
              </div>
            </div>

            {/* Actuator Quick Controls */}
            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                onClick={() => sendCommand(dev.device_id, dev.fan_status === 'ON' ? 'fan_off' : 'fan_on')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2 text-xs font-bold text-brand-900 hover:bg-brand-100"
              >
                <Fan className="h-3.5 w-3.5" />
                {dev.fan_status === 'ON' ? 'Turn Fan OFF' : 'Turn Fan ON'}
              </button>
              <button
                onClick={() => sendCommand(dev.device_id, dev.misting_status === 'ON' ? 'mist_off' : 'mist_on')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-xs font-bold text-sky-900 hover:bg-sky-100"
              >
                <Waves className="h-3.5 w-3.5" />
                {dev.misting_status === 'ON' ? 'Turn Misting OFF' : 'Turn Misting ON'}
              </button>
            </div>
          </div>
        );
      })}

      {/* Device Command History */}
      <div className="rounded-2xl border border-earth-200 bg-white p-6 shadow-card">
        <h2 className="text-base font-bold text-slate-900 mb-3">Device Activity & Command Queue</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-earth-200 text-slate-500">
              <tr>
                <th className="py-2 pr-4">Time</th>
                <th className="py-2 pr-4">Command</th>
                <th className="py-2 pr-4">Issued By</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-earth-100">
              {history.length === 0 ? (
                <tr><td colSpan="5" className="py-5 text-center text-slate-400">No commands issued yet.</td></tr>
              ) : (
                history.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 pr-4 text-slate-600">{new Date(c.created_at).toLocaleString()}</td>
                    <td className="py-2 pr-4 font-mono font-bold">{c.command_type}</td>
                    <td className="py-2 pr-4">{c.issued_by}</td>
                    <td className="py-2 pr-4">
                      <StatusBadge status={c.status === 'rejected' ? 'critical' : c.status === 'pending' ? 'warning' : 'normal'} label={c.status} />
                    </td>
                    <td className="py-2 text-slate-600">{c.reason}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Troubleshooting Guidance */}
      <div className="rounded-2xl border border-earth-200 bg-white p-6 shadow-card">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-brand-600" />
          ESP32 Troubleshooting Checklist
        </h2>
        <ul className="mt-3 list-disc pl-5 space-y-1.5 text-sm text-slate-600">
          <li>Ensure ESP32 is connected to a 2.4 GHz Wi-Fi network (ESP32 does not support 5 GHz).</li>
          <li>Verify <code className="rounded bg-earth-100 px-1 text-xs">DEVICE_API_KEY</code> in <code className="rounded bg-earth-100 px-1 text-xs">esp32_greenmind.ino</code> matches <code className="rounded bg-earth-100 px-1 text-xs">ESP32_DEVICE_API_KEY</code> in <code className="rounded bg-earth-100 px-1 text-xs">backend/.env</code>.</li>
          <li>Confirm DHT22 has a 10kΩ pull-up resistor between VCC and DATA (GPIO 4).</li>
          <li>Power 12V relays via an external buck converter with shared GND to avoid brownouts.</li>
        </ul>
      </div>
    </div>
  );
}
