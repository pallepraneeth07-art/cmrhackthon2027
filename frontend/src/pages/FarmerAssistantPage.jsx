import React, { useState } from 'react';
import { Bot, Loader2, Send, Sparkles } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useMode } from '../context/ModeContext';

const QUICK_PROMPTS = [
  'Is my greenhouse temperature and humidity ideal right now?',
  'Should I irrigate my tomato crop now?',
  'What fertilizer schedule works best during fruiting?',
  'How do I prevent fungal blight in high humidity?',
];

export default function FarmerAssistantPage() {
  const { mode, isDemo } = useMode();
  const { language, t } = useLanguage();
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hello! I am GREENMIND AI Farmer Assistant. Ask me about your live greenhouse readings, irrigation timing, crop selection, fertilizers, or plant health.',
      meta: '',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  async function sendMessage(textToSend) {
    const msg = (textToSend || input).trim();
    if (!msg || sending) return;
    setMessages((prev) => [...prev, { role: 'user', text: msg }]);
    setInput('');
    setSending(true);
    try {
      const res = await apiRequest('/ai/farmer-chat', {
        method: 'POST',
        body: JSON.stringify({ message: msg, language, mode }),
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          meta: res.ai_mode === 'llm_live' ? 'Live LLM + Sensor Context' : 'Sensor-Aware Agronomy Engine',
        },
      ]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', text: `Error: ${err.message}`, meta: 'error' }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{t('page.farmer_assistant')}</h1>
        <p className="text-sm text-slate-600">
          Context-aware agronomy chatbot grounded in your {isDemo ? 'DEMO' : 'real ESP32'} greenhouse readings.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            onClick={() => sendMessage(q)}
            className="rounded-full border border-brand-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-brand-800 hover:bg-brand-50"
          >
            {q}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-earth-200 bg-white shadow-card flex flex-col h-[520px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm ${
                  m.role === 'user'
                    ? 'bg-brand-600 text-white'
                    : 'bg-earth-50 border border-earth-200 text-slate-800'
                }`}
              >
                {m.role === 'assistant' && (
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-brand-700">
                    <Bot className="h-3.5 w-3.5" />
                    GREENMIND AI {m.meta ? `• ${m.meta}` : ''}
                  </div>
                )}
                <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="border-t border-earth-200 p-3 flex items-center gap-2.5"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about irrigation, temperature, fertilizers, or crop care..."
            className="flex-1 rounded-xl border border-earth-200 px-4 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
          />
          <button
            disabled={sending}
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
