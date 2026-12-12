/*
 * ==============================================================================
 * GREENMIND AI — ESP32 Smart Greenhouse Controller Firmware
 * ==============================================================================
 * Hardware:
 *  - ESP32 DevKit v1
 *  - DHT22 Temperature & Humidity Sensor (GPIO 4)
 *  - Capacitive Soil Moisture Sensor     (GPIO 34, ADC1)
 *  - LDR Light Sensor Module             (GPIO 35, ADC1)
 *  - Water Tank Level Sensor             (GPIO 32, ADC1)
 *  - Relay CH1: DC Water Pump            (GPIO 25, Active LOW)
 *  - Relay CH2: Exhaust Fan              (GPIO 26, Active LOW)
 *  - Relay CH3: Water Misting System     (GPIO 27, Active LOW)
 *
 * Libraries Required (Arduino Library Manager):
 *  - DHT sensor library by Adafruit
 *  - ArduinoJson by Benoit Blanchon (v7+)
 * ==============================================================================
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <DHT.h>

// --- Wi-Fi & Backend Configuration ---
const char* WIFI_SSID       = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD   = "YOUR_WIFI_PASSWORD";
const char* API_BASE_URL    = "http://192.168.1.100:8000/api/v1"; // Replace with backend LAN IP
const char* DEVICE_ID       = "GREENMIND_ESP32_01";
const char* DEVICE_API_KEY  = "replace-with-esp32-device-secret-key"; // Must match backend .env

// --- Pin Definitions ---
#define DHT_PIN         4
#define DHT_TYPE        DHT22
#define SOIL_ADC_PIN    34
#define LDR_ADC_PIN     35
#define TANK_ADC_PIN    32

#define RELAY_PUMP_PIN  25
#define RELAY_FAN_PIN   26
#define RELAY_MIST_PIN  27

// Most 4-channel opto-isolated relay boards are Active LOW
#define RELAY_ON        LOW
#define RELAY_OFF       HIGH

// --- Calibration Constants (adjust with raw serial readings) ---
const int SOIL_DRY_ADC  = 3200; // Sensor in dry air
const int SOIL_WET_ADC  = 1350; // Sensor in water
const int TANK_EMPTY_ADC = 400;
const int TANK_FULL_ADC  = 3400;

// --- Safety & Timing ---
const float MIN_SAFE_WATER_LEVEL_PCT = 15.0;
const unsigned long TELEMETRY_INTERVAL_MS = 10000; // 10s
const unsigned long COMMAND_POLL_MS       = 4000;  // 4s

DHT dht(DHT_PIN, DHT_TYPE);

bool pumpState = false;
bool fanState  = false;
bool mistState = false;

unsigned long lastTelemetryMs = 0;
unsigned long lastCommandPollMs = 0;

void setRelay(int pin, bool on, bool& stateRef) {
  stateRef = on;
  digitalWrite(pin, on ? RELAY_ON : RELAY_OFF);
}

void emergencyShutoffAll() {
  setRelay(RELAY_PUMP_PIN, false, pumpState);
  setRelay(RELAY_FAN_PIN, false, fanState);
  setRelay(RELAY_MIST_PIN, false, mistState);
  Serial.println("[SAFETY] All relays forced OFF.");
}

float readSoilMoisturePct() {
  int raw = analogRead(SOIL_ADC_PIN);
  float pct = map(raw, SOIL_DRY_ADC, SOIL_WET_ADC, 0, 100);
  return constrain(pct, 0.0, 100.0);
}

float readLightLuxApprox() {
  int raw = analogRead(LDR_ADC_PIN);
  // Approximate mapping for indoor/greenhouse LDR divider (0-1200 lux scale)
  float lux = map(raw, 0, 4095, 0, 1200);
  return constrain(lux, 0.0, 1500.0);
}

float readWaterLevelPct() {
  int raw = analogRead(TANK_ADC_PIN);
  float pct = map(raw, TANK_EMPTY_ADC, TANK_FULL_ADC, 0, 100);
  return constrain(pct, 0.0, 100.0);
}

void ensureWiFiConnected() {
  if (WiFi.status() == WL_CONNECTED) return;
  Serial.print("Connecting to Wi-Fi");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  int retries = 0;
  while (WiFi.status() != WL_CONNECTED && retries < 20) {
    delay(500);
    Serial.print(".");
    retries++;
  }
  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("Wi-Fi connected. IP: ");
    Serial.println(WiFi.localIP());
  }
}

void ackCommand(long cmdId, const char* status, const char* note) {
  if (WiFi.status() != WL_CONNECTED) return;
  HTTPClient http;
  String url = String(API_BASE_URL) + "/iot/commands/" + String(cmdId) + "/ack";
  http.begin(url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Key", DEVICE_API_KEY);

  JsonDocument doc;
  doc["status"] = status;
  doc["note"] = note;
  String body;
  serializeJson(doc, body);
  http.POST(body);
  http.end();
}

void executeCommand(long cmdId, const char* cmdType, float currentWaterLevel) {
  String cmd = String(cmdType);
  if (cmd == "pump_on") {
    if (currentWaterLevel < MIN_SAFE_WATER_LEVEL_PCT) {
      Serial.println("[SAFETY] Local tank check blocked pump_on!");
      ackCommand(cmdId, "rejected", "Local ESP32 low-water safety interlock triggered.");
      return;
    }
    setRelay(RELAY_PUMP_PIN, true, pumpState);
    ackCommand(cmdId, "executed", "Pump relay activated.");
  } else if (cmd == "pump_off") {
    setRelay(RELAY_PUMP_PIN, false, pumpState);
    ackCommand(cmdId, "executed", "Pump relay deactivated.");
  } else if (cmd == "fan_on") {
    setRelay(RELAY_FAN_PIN, true, fanState);
    ackCommand(cmdId, "executed", "Exhaust fan activated.");
  } else if (cmd == "fan_off") {
    setRelay(RELAY_FAN_PIN, false, fanState);
    ackCommand(cmdId, "executed", "Exhaust fan deactivated.");
  } else if (cmd == "mist_on") {
    setRelay(RELAY_MIST_PIN, true, mistState);
    ackCommand(cmdId, "executed", "Misting relay activated.");
  } else if (cmd == "mist_off") {
    setRelay(RELAY_MIST_PIN, false, mistState);
    ackCommand(cmdId, "executed", "Misting relay deactivated.");
  } else if (cmd == "emergency_stop") {
    emergencyShutoffAll();
    ackCommand(cmdId, "executed", "Emergency stop executed on ESP32.");
  }
}

void sendTelemetryAndProcessCommands() {
  if (WiFi.status() != WL_CONNECTED) return;

  float temp = dht.readTemperature();
  float hum  = dht.readHumidity();
  bool dhtOk = !isnan(temp) && !isnan(hum);
  if (!dhtOk) {
    temp = 0.0;
    hum  = 0.0;
  }

  float soil  = readSoilMoisturePct();
  float light = readLightLuxApprox();
  float tank  = readWaterLevelPct();

  // Hardware-level local safety interlock
  if (pumpState && tank < MIN_SAFE_WATER_LEVEL_PCT) {
    setRelay(RELAY_PUMP_PIN, false, pumpState);
    Serial.println("[SAFETY] Local pump shutoff due to empty tank.");
  }

  HTTPClient http;
  String url = String(API_BASE_URL) + "/iot/sensor-data";
  http.begin(url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Key", DEVICE_API_KEY);

  JsonDocument doc;
  doc["device_id"] = DEVICE_ID;
  doc["temperature"] = temp;
  doc["humidity"] = hum;
  doc["soil_moisture"] = soil;
  doc["light_intensity"] = light;
  doc["water_level"] = tank;
  doc["sensor_health"]["dht22"] = dhtOk ? "ok" : "error";
  doc["sensor_health"]["soil_moisture"] = "ok";
  doc["sensor_health"]["ldr"] = "ok";
  doc["sensor_health"]["water_level"] = "ok";

  String payload;
  serializeJson(doc, payload);
  int code = http.POST(payload);

  if (code == 200) {
    String respStr = http.getString();
    JsonDocument respDoc;
    if (!deserializeJson(respDoc, respStr)) {
      JsonArray cmds = respDoc["pending_commands"].as<JsonArray>();
      for (JsonObject c : cmds) {
        executeCommand(c["id"].as<long>(), c["command_type"].as<const char*>(), tank);
      }
    }
  } else {
    Serial.printf("[HTTP] Sensor POST failed: %d\n", code);
  }
  http.end();
}

void pollCommandsOnly() {
  if (WiFi.status() != WL_CONNECTED) return;
  float tank = readWaterLevelPct();

  HTTPClient http;
  String url = String(API_BASE_URL) + "/iot/commands/" + String(DEVICE_ID);
  http.begin(url);
  http.addHeader("X-Device-Key", DEVICE_API_KEY);
  int code = http.GET();

  if (code == 200) {
    String respStr = http.getString();
    JsonDocument doc;
    if (!deserializeJson(doc, respStr)) {
      JsonArray cmds = doc["commands"].as<JsonArray>();
      for (JsonObject c : cmds) {
        executeCommand(c["id"].as<long>(), c["command_type"].as<const char*>(), tank);
      }
    }
  }
  http.end();
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PUMP_PIN, OUTPUT);
  pinMode(RELAY_FAN_PIN, OUTPUT);
  pinMode(RELAY_MIST_PIN, OUTPUT);
  emergencyShutoffAll();

  dht.begin();
  ensureWiFiConnected();
}

void loop() {
  ensureWiFiConnected();
  unsigned long now = millis();

  if (now - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryMs = now;
    sendTelemetryAndProcessCommands();
  }

  if (now - lastCommandPollMs >= COMMAND_POLL_MS) {
    lastCommandPollMs = now;
    pollCommandsOnly();
  }

  delay(50);
}
