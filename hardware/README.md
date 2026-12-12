# GREENMIND AI — Hardware Folder

- `esp32_greenmind/esp32_greenmind.ino`: Production-structured ESP32 Arduino sketch with:
  - DHT22, Capacitive Soil Moisture, LDR, and Tank Water Level telemetry
  - 3-channel relay actuator control (DC Water Pump, Exhaust Fan, Misting System)
  - Local hardware-level low-water safety interlock (`< 15%` tank forces pump OFF)
  - Authenticated communication via `X-Device-Key`

Refer to `../documentation/ESP32_WIRING_AND_API.md` for full wiring diagrams, pinouts, and curl testing instructions.
