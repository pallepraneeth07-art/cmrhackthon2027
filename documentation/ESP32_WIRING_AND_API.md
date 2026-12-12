# GREENMIND AI — ESP32 Wiring, Firmware & API Documentation

## 1. Bill of Materials

| Component | Purpose | ESP32 Pin |
|---|---|---|
| ESP32 DevKit v1 | Wi-Fi MCU Controller | — |
| DHT22 Sensor | Air Temperature (°C) & Humidity (%) | `GPIO 4` (with 10kΩ pull-up) |
| Capacitive Soil Moisture v1.2 | Soil Moisture (%) | `GPIO 34` (ADC1_CH6) |
| LDR + 10kΩ Voltage Divider | Light Intensity (lux approx) | `GPIO 35` (ADC1_CH7) |
| Water Level Sensor (Analog/Float) | Tank Water Level (%) | `GPIO 32` (ADC1_CH4) |
| 4-Channel Relay Module (Active LOW) | Relay CH1: DC Water Pump | `GPIO 25` |
| 4-Channel Relay Module (Active LOW) | Relay CH2: Exhaust Fan | `GPIO 26` |
| 4-Channel Relay Module (Active LOW) | Relay CH3: Water Misting System | `GPIO 27` |
| 12V DC Power Supply + Buck Converter | Pump/Fan 12V + ESP32 5V | Common GND |

> **Important Hardware Safety Note**: Use opto-isolated relays and flyback diodes across inductive DC pump and fan loads. Never power a 12V DC pump directly from ESP32 GPIO pins.

---

## 2. Authentication & Security

- The ESP32 authenticates to the FastAPI backend using the HTTP header:
  ```http
  X-Device-Key: <ESP32_DEVICE_API_KEY>
  ```
- This key is stored only in `backend/.env` and inside the ESP32 firmware (`secrets.h` / sketch constant). It is **never** exposed to the React frontend.

---

## 3. ESP32 API Endpoints

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/iot/sensor-data` | `X-Device-Key` | Push temperature, humidity, soil_moisture, light_intensity, water_level |
| `POST` | `/api/v1/iot/heartbeat` | `X-Device-Key` | Update device online status, IP, firmware & sensor health |
| `GET` | `/api/v1/iot/commands/{device_id}` | `X-Device-Key` | Poll pending pump/fan/mist/emergency_stop commands |
| `POST` | `/api/v1/iot/commands/{command_id}/ack` | `X-Device-Key` | Acknowledge command execution back to backend |

### Example Sensor Payload

```json
{
  "device_id": "GREENMIND_ESP32_01",
  "temperature": 28.5,
  "humidity": 65.0,
  "soil_moisture": 32.0,
  "light_intensity": 450.0,
  "water_level": 75.0
}
```

---

## 4. Testing ESP32 Flow Without Physical Hardware

You can simulate a real ESP32 device pushing live telemetry using `curl`:

```bash
curl -X POST http://localhost:8000/api/v1/iot/sensor-data \
  -H "Content-Type: application/json" \
  -H "X-Device-Key: replace-with-esp32-device-secret-key" \
  -d '{
    "device_id": "GREENMIND_ESP32_01",
    "temperature": 28.5,
    "humidity": 65,
    "soil_moisture": 26,
    "light_intensity": 450,
    "water_level": 75
  }'
```

Notice that because `soil_moisture` is `26%` (below the default `35%` threshold) and `water_level` is `75%` (above `15%`), the backend's Smart Irrigation Safety Engine automatically queues a `pump_on` command and records the watering event!
