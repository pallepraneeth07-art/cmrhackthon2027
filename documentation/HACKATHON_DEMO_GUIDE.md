# GREENMIND AI — Hackathon Live Demo & Verification Guide

## 1. Environment Setup

1. **Backend**:
   ```bash
   cd GREENMIND-AI/backend
   python -m venv .venv
   .venv\Scripts\activate        # macOS/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   copy ..\.env.example .env
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
   - Optional: To use Supabase instead of local SQLite, run `GREENMIND-AI/database/schema.sql` in Supabase SQL Editor and set `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env`.
   - Optional: To enable live Vision AI & LLM chat, set `AI_PROVIDER=openai` (or `gemini`) and your API key in `backend/.env`.

2. **Frontend**:
   ```bash
   cd GREENMIND-AI/frontend
   copy .env.example .env
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

---

## 2. Live Judge Demo Script (End-to-End Closed Loop)

1. **Landing & Auth**:
   - Visit `http://localhost:5173`, explore the hero, architecture, and workflow sections.
   - Click **Sign Up**, register a farmer account (e.g., `ravi@greenmind.ai`), and enter the dashboard.
2. **Real Hardware Integrity Check**:
   - Notice that in **Real Hardware** mode, GREENMIND AI honestly reports **ESP32 Disconnected** and does not invent sensor values.
3. **Activate Hackathon Demo Mode**:
   - Click **Demo Mode** in the top bar. Notice the bright **`DEMO DATA`** banner across all pages.
   - Click **Trigger Dry Soil (26%) → Auto Pump** on the Dashboard:
     - Soil moisture drops to 26% (< 35% threshold).
     - The irrigation safety engine checks water tank level (> 15%), activates the pump, and creates a `low_soil_moisture` warning alert.
   - Click **Simulate Sensor Tick** 2–3 times to watch soil moisture climb past 55% and the pump automatically shut off, logging liters used and estimated savings.
4. **Test Real ESP32 API Locally (Without Physical Board)**:
   - Switch back to **Real Hardware** mode and run:
     ```bash
     curl -X POST http://localhost:8000/api/v1/iot/sensor-data ^
       -H "Content-Type: application/json" ^
       -H "X-Device-Key: replace-with-esp32-device-secret-key" ^
       -d "{\"device_id\":\"GREENMIND_ESP32_01\",\"temperature\":28.5,\"humidity\":65,\"soil_moisture\":26,\"light_intensity\":450,\"water_level\":75}"
     ```
   - Refresh the dashboard—**ESP32 Connected** turns green and real telemetry + automatic pump command appear!
5. **12-Language GREENMIND VOICE AI**:
   - Go to **GREENMIND Voice AI**, select **Telugu (తెలుగు)** (or any of the 12 languages), click a sample prompt like `నా గ్రీన్‌హౌస్ ఉష్ణోగ్రత ఎంత?`, or say `"Turn on irrigation"` to see confirmation-gated safety execution.
6. **AI Plant Doctor & Reports**:
   - Upload a leaf photo in **AI Plant Doctor** and test **Reports & CSV** to download sensor, irrigation, and alert CSV files.
