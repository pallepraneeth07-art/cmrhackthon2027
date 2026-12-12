# GREENMIND AI — Smart Technology. Sustainable Farming.

Complete AI-powered Smart Greenhouse Automation Platform built with **React + Vite + Tailwind CSS + Recharts**, **Python FastAPI**, **Supabase / SQLite persistence**, **ESP32 IoT integration**, **AI Plant Doctor**, **AI Farmer Assistant**, and **12-Language Voice AI (GREENMIND VOICE AI)**.

---

## Project Structure

```text
GREENMIND-AI/
├── frontend/          # React + Vite + Tailwind CSS + Recharts + Lucide React
├── backend/           # Python FastAPI REST API, irrigation safety engine & AI router
├── hardware/          # ESP32 Arduino sketch & wiring guide
├── database/          # Supabase PostgreSQL schema (schema.sql)
├── documentation/     # Architecture, API reference, ESP32 & Hackathon Demo Guide
├── .env.example       # Environment variable template
└── README.md
```

---

## Quick Start

### 1. Backend (Python FastAPI)

Requires **Python 3.10+**.

```bash
cd GREENMIND-AI/backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
copy ..\.env.example .env   # On macOS/Linux: cp ../.env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

FastAPI interactive docs will be available at:
- Swagger UI: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/api/v1/health`

> **Database Note**: If `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are left blank in `.env`, the backend automatically uses local SQLite (`backend/greenmind_local.db`) with the exact same data model so you can run and demo immediately.

---

### 2. Frontend (React + Vite)

Requires **Node.js 18+**.

```bash
cd GREENMIND-AI/frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

---

### 3. Hardware (ESP32)

See:
- `hardware/esp32_greenmind/esp32_greenmind.ino`
- `documentation/ESP32_WIRING_AND_API.md`

---

## Key Safety & Integrity Guarantees

1. **Real Hardware vs. Demo Data Separation**:
   - Hardware mode NEVER fabricates sensor readings or reports ESP32 as connected unless actual payloads arrive from an authenticated ESP32 (`X-Device-Key`).
   - Demo mode displays a prominent **`DEMO DATA`** banner and tags simulated records clearly.
2. **Smart Irrigation Safety Engine**:
   - Blocks pump activation if `water_level < 15%` (Low-Water Protection) or Emergency Stop is active.
   - Enforces maximum runtime (`180s` default) and cooldown (`300s` default) between cycles.
3. **Honest AI & Voice Capabilities**:
   - If `OPENAI_API_KEY` / `GEMINI_API_KEY` is not set, AI endpoints transparently report `unavailable` / `demo` mode rather than pretending live model inference occurred.
   - Voice AI checks `SpeechRecognition` and `speechSynthesis` support in the browser and asks for explicit confirmation before executing any irrigation/actuator command.
