import json
import os
import sqlite3
import tempfile
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.config import Settings, get_settings


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


DEFAULT_CROPS: List[Dict[str, Any]] = [
    {
        "id": "crop-tomato",
        "name": "Tomato",
        "scientific_name": "Solanum lycopersicum",
        "growth_stage": "Fruiting & Flowering",
        "ideal_temp_min": 21.0,
        "ideal_temp_max": 29.0,
        "ideal_humidity_min": 55.0,
        "ideal_humidity_max": 75.0,
        "ideal_soil_moisture_min": 45.0,
        "ideal_soil_moisture_max": 68.0,
        "irrigation_guidance": "Deep drip irrigation every morning; avoid wetting foliage to prevent Early Blight. Trigger pump below 42% soil moisture.",
        "care_guidance": "Provide trellising, prune lower suckers, maintain calcium uptake to prevent blossom-end rot, and ensure strong airflow.",
        "is_custom": False,
    },
    {
        "id": "crop-chilli",
        "name": "Chilli",
        "scientific_name": "Capsicum annuum",
        "growth_stage": "Flowering",
        "ideal_temp_min": 22.0,
        "ideal_temp_max": 32.0,
        "ideal_humidity_min": 50.0,
        "ideal_humidity_max": 70.0,
        "ideal_soil_moisture_min": 38.0,
        "ideal_soil_moisture_max": 60.0,
        "irrigation_guidance": "Moderate watering; chilli roots dislike waterlogging. Allow topsoil to dry slightly to 38% before irrigation.",
        "care_guidance": "Watch for thrips and mites under leaves; apply neem-based preventive spray biweekly and keep daytime ventilation steady.",
        "is_custom": False,
    },
    {
        "id": "crop-cucumber",
        "name": "Cucumber",
        "scientific_name": "Cucumis sativus",
        "growth_stage": "Vine Growth",
        "ideal_temp_min": 20.0,
        "ideal_temp_max": 28.0,
        "ideal_humidity_min": 65.0,
        "ideal_humidity_max": 85.0,
        "ideal_soil_moisture_min": 55.0,
        "ideal_soil_moisture_max": 75.0,
        "irrigation_guidance": "Frequent light drip cycles to keep moisture consistently above 55%; prevents bitter fruit formation.",
        "care_guidance": "Train vines vertically, use misting during dry heat spikes, and monitor lower leaves for powdery mildew.",
        "is_custom": False,
    },
    {
        "id": "crop-lettuce",
        "name": "Lettuce",
        "scientific_name": "Lactuca sativa",
        "growth_stage": "Leaf Development",
        "ideal_temp_min": 15.0,
        "ideal_temp_max": 22.0,
        "ideal_humidity_min": 60.0,
        "ideal_humidity_max": 80.0,
        "ideal_soil_moisture_min": 55.0,
        "ideal_soil_moisture_max": 75.0,
        "irrigation_guidance": "Consistent shallow moisture; keep root zone cool and moist without flooding.",
        "care_guidance": "Activate exhaust fans and shade netting above 24°C to prevent bolting and tip burn.",
        "is_custom": False,
    },
    {
        "id": "crop-spinach",
        "name": "Spinach",
        "scientific_name": "Spinacia oleracea",
        "growth_stage": "Vegetative",
        "ideal_temp_min": 14.0,
        "ideal_temp_max": 23.0,
        "ideal_humidity_min": 55.0,
        "ideal_humidity_max": 75.0,
        "ideal_soil_moisture_min": 50.0,
        "ideal_soil_moisture_max": 70.0,
        "irrigation_guidance": "Light morning irrigation to keep topsoil evenly damp; avoid evening misting to prevent downy mildew.",
        "care_guidance": "Maintain nitrogen-rich organic compost and harvest outer leaves progressively.",
        "is_custom": False,
    },
    {
        "id": "crop-capsicum",
        "name": "Capsicum",
        "scientific_name": "Capsicum annuum (Bell)",
        "growth_stage": "Fruit Set",
        "ideal_temp_min": 20.0,
        "ideal_temp_max": 27.0,
        "ideal_humidity_min": 60.0,
        "ideal_humidity_max": 75.0,
        "ideal_soil_moisture_min": 48.0,
        "ideal_soil_moisture_max": 68.0,
        "irrigation_guidance": "Balanced drip scheduling; avoid moisture swings during fruit sizing to prevent cracking.",
        "care_guidance": "Use two-stem pruning, maintain moderate misting in dry afternoons, and inspect for aphids.",
        "is_custom": False,
    },
]


class GreenMindDatabase:
    """
    Unified persistence layer.
    Uses local SQLite (`greenmind_local.db`) out of the box so the full app works
    immediately, and also exposes Supabase connection status / client when
    SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided.
    """

    def __init__(self, settings: Settings):
        self.settings = settings
        raw_path = Path(settings.sqlite_db_path)
        if os.getenv("VERCEL") or os.getenv("VERCEL_ENV"):
            self.db_path = str(Path(tempfile.gettempdir()) / raw_path.name)
        else:
            parent = raw_path.resolve().parent
            if os.access(parent, os.W_OK):
                self.db_path = str(raw_path)
            else:
                self.db_path = str(Path(tempfile.gettempdir()) / raw_path.name)
        self.supabase_client = None
        if settings.supabase_enabled:
            try:
                from supabase import create_client

                self.supabase_client = create_client(
                    settings.supabase_url,
                    settings.supabase_service_role_key,
                )
            except Exception:
                self.supabase_client = None
        self._init_sqlite()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_sqlite(self) -> None:
        conn = self._connect()
        try:
            cur = conn.cursor()
            cur.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    full_name TEXT NOT NULL,
                    email TEXT UNIQUE NOT NULL,
                    password_hash TEXT NOT NULL,
                    phone TEXT,
                    location TEXT,
                    preferred_language TEXT NOT NULL DEFAULT 'en',
                    role TEXT NOT NULL DEFAULT 'farmer',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS greenhouses (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    name TEXT NOT NULL,
                    location TEXT,
                    area_sqm REAL DEFAULT 120.0,
                    primary_crop TEXT NOT NULL DEFAULT 'Tomato',
                    soil_moisture_threshold REAL NOT NULL DEFAULT 35.0,
                    target_soil_moisture REAL NOT NULL DEFAULT 55.0,
                    auto_irrigation_enabled INTEGER NOT NULL DEFAULT 1,
                    baseline_daily_liters REAL NOT NULL DEFAULT 220.0,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS devices (
                    device_id TEXT PRIMARY KEY,
                    greenhouse_id TEXT,
                    name TEXT NOT NULL,
                    firmware_version TEXT NOT NULL DEFAULT '1.0.0',
                    ip_address TEXT,
                    connection_status TEXT NOT NULL DEFAULT 'disconnected',
                    last_heartbeat TEXT,
                    pump_status TEXT NOT NULL DEFAULT 'OFF',
                    fan_status TEXT NOT NULL DEFAULT 'OFF',
                    misting_status TEXT NOT NULL DEFAULT 'OFF',
                    auto_mode INTEGER NOT NULL DEFAULT 1,
                    pump_started_at TEXT,
                    last_irrigation_ended_at TEXT,
                    emergency_stop INTEGER NOT NULL DEFAULT 0,
                    sensor_health TEXT NOT NULL DEFAULT '{}',
                    data_source TEXT NOT NULL DEFAULT 'hardware',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS sensor_readings (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    device_id TEXT NOT NULL,
                    temperature REAL NOT NULL,
                    humidity REAL NOT NULL,
                    soil_moisture REAL NOT NULL,
                    light_intensity REAL NOT NULL,
                    water_level REAL NOT NULL,
                    plant_health REAL NOT NULL,
                    data_source TEXT NOT NULL DEFAULT 'hardware',
                    recorded_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS irrigation_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    device_id TEXT NOT NULL,
                    trigger_type TEXT NOT NULL,
                    action TEXT NOT NULL,
                    soil_moisture_before REAL,
                    soil_moisture_after REAL,
                    duration_seconds INTEGER NOT NULL DEFAULT 0,
                    water_liters_used REAL NOT NULL DEFAULT 0.0,
                    safety_note TEXT,
                    data_source TEXT NOT NULL DEFAULT 'hardware',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS crop_details (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    scientific_name TEXT,
                    growth_stage TEXT NOT NULL,
                    ideal_temp_min REAL NOT NULL,
                    ideal_temp_max REAL NOT NULL,
                    ideal_humidity_min REAL NOT NULL,
                    ideal_humidity_max REAL NOT NULL,
                    ideal_soil_moisture_min REAL NOT NULL,
                    ideal_soil_moisture_max REAL NOT NULL,
                    irrigation_guidance TEXT NOT NULL,
                    care_guidance TEXT NOT NULL,
                    is_custom INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS plant_diagnoses (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    crop_name TEXT NOT NULL,
                    image_filename TEXT,
                    disease_name TEXT NOT NULL,
                    confidence REAL,
                    severity TEXT NOT NULL,
                    symptoms TEXT NOT NULL,
                    treatments TEXT NOT NULL,
                    preventive_measures TEXT NOT NULL,
                    analysis_mode TEXT NOT NULL,
                    notes TEXT,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS alerts (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    device_id TEXT NOT NULL,
                    alert_type TEXT NOT NULL,
                    severity TEXT NOT NULL,
                    title TEXT NOT NULL,
                    message TEXT NOT NULL,
                    acknowledged INTEGER NOT NULL DEFAULT 0,
                    data_source TEXT NOT NULL DEFAULT 'hardware',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS voice_conversations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id TEXT,
                    language_code TEXT NOT NULL,
                    user_message TEXT NOT NULL,
                    assistant_reply TEXT NOT NULL,
                    detected_intent TEXT,
                    action_required_confirmation INTEGER NOT NULL DEFAULT 0,
                    action_executed INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS device_commands (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    device_id TEXT NOT NULL,
                    command_type TEXT NOT NULL,
                    issued_by TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'pending',
                    reason TEXT,
                    data_source TEXT NOT NULL DEFAULT 'hardware',
                    created_at TEXT NOT NULL,
                    acknowledged_at TEXT
                );

                CREATE TABLE IF NOT EXISTS password_reset_tokens (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    email TEXT NOT NULL,
                    otp_hash TEXT NOT NULL,
                    token_hash TEXT NOT NULL,
                    expires_at TEXT NOT NULL,
                    used INTEGER NOT NULL DEFAULT 0,
                    attempts INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );
                """
            )

            # Seed default greenhouse
            existing_gh = cur.execute("SELECT id FROM greenhouses LIMIT 1").fetchone()
            if not existing_gh:
                cur.execute(
                    """
                    INSERT INTO greenhouses (id, name, location, area_sqm, primary_crop, soil_moisture_threshold, target_soil_moisture, auto_irrigation_enabled, baseline_daily_liters, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        "gh-main-01",
                        "GreenMind Polyhouse #1",
                        "AgriTech Innovation Hub",
                        150.0,
                        "Tomato",
                        35.0,
                        55.0,
                        1,
                        220.0,
                        utc_now_iso(),
                    ),
                )

            # Seed default hardware device (strictly disconnected until real ESP32 calls in)
            existing_dev = cur.execute(
                "SELECT device_id FROM devices WHERE device_id = ?",
                ("GREENMIND_ESP32_01",),
            ).fetchone()
            if not existing_dev:
                cur.execute(
                    """
                    INSERT INTO devices (device_id, greenhouse_id, name, firmware_version, connection_status, pump_status, fan_status, misting_status, auto_mode, emergency_stop, sensor_health, data_source, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        "GREENMIND_ESP32_01",
                        "gh-main-01",
                        "ESP32 Main Controller",
                        "1.0.0",
                        "disconnected",
                        "OFF",
                        "OFF",
                        "OFF",
                        1,
                        0,
                        json.dumps(
                            {
                                "dht22": "awaiting_data",
                                "soil_moisture": "awaiting_data",
                                "ldr": "awaiting_data",
                                "water_level": "awaiting_data",
                            }
                        ),
                        "hardware",
                        utc_now_iso(),
                    ),
                )

            # Seed default demo device (used strictly in Demo Mode)
            existing_demo_dev = cur.execute(
                "SELECT device_id FROM devices WHERE device_id = ?",
                ("GREENMIND_DEMO_01",),
            ).fetchone()
            if not existing_demo_dev:
                cur.execute(
                    """
                    INSERT INTO devices (device_id, greenhouse_id, name, firmware_version, ip_address, connection_status, last_heartbeat, pump_status, fan_status, misting_status, auto_mode, emergency_stop, sensor_health, data_source, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        "GREENMIND_DEMO_01",
                        "gh-main-01",
                        "Simulated ESP32 Demo Node",
                        "1.0.0-demo",
                        "192.168.1.142 (DEMO)",
                        "connected",
                        utc_now_iso(),
                        "OFF",
                        "OFF",
                        "OFF",
                        1,
                        0,
                        json.dumps(
                            {
                                "dht22": "ok",
                                "soil_moisture": "ok",
                                "ldr": "ok",
                                "water_level": "ok",
                            }
                        ),
                        "demo",
                        utc_now_iso(),
                    ),
                )

            # Seed default crops
            for crop in DEFAULT_CROPS:
                exists = cur.execute("SELECT id FROM crop_details WHERE id = ?", (crop["id"],)).fetchone()
                if not exists:
                    cur.execute(
                        """
                        INSERT INTO crop_details (
                            id, name, scientific_name, growth_stage,
                            ideal_temp_min, ideal_temp_max,
                            ideal_humidity_min, ideal_humidity_max,
                            ideal_soil_moisture_min, ideal_soil_moisture_max,
                            irrigation_guidance, care_guidance, is_custom, created_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            crop["id"],
                            crop["name"],
                            crop["scientific_name"],
                            crop["growth_stage"],
                            crop["ideal_temp_min"],
                            crop["ideal_temp_max"],
                            crop["ideal_humidity_min"],
                            crop["ideal_humidity_max"],
                            crop["ideal_soil_moisture_min"],
                            crop["ideal_soil_moisture_max"],
                            crop["irrigation_guidance"],
                            crop["care_guidance"],
                            0,
                            utc_now_iso(),
                        ),
                    )
            conn.commit()
        finally:
            conn.close()

    # --- Generic helpers ---
    def fetch_all(self, query: str, params: tuple = ()) -> List[Dict[str, Any]]:
        conn = self._connect()
        try:
            rows = conn.execute(query, params).fetchall()
            return [dict(r) for r in rows]
        finally:
            conn.close()

    def fetch_one(self, query: str, params: tuple = ()) -> Optional[Dict[str, Any]]:
        conn = self._connect()
        try:
            row = conn.execute(query, params).fetchone()
            return dict(row) if row else None
        finally:
            conn.close()

    def execute(self, query: str, params: tuple = ()) -> int:
        conn = self._connect()
        try:
            cur = conn.execute(query, params)
            conn.commit()
            return cur.lastrowid
        finally:
            conn.close()

    def get_greenhouse(self) -> Dict[str, Any]:
        gh = self.fetch_one("SELECT * FROM greenhouses LIMIT 1")
        return gh or {
            "id": "gh-main-01",
            "name": "GreenMind Polyhouse #1",
            "primary_crop": "Tomato",
            "soil_moisture_threshold": 35.0,
            "target_soil_moisture": 55.0,
            "auto_irrigation_enabled": 1,
            "baseline_daily_liters": 220.0,
        }

    def get_device(self, device_id: str) -> Optional[Dict[str, Any]]:
        dev = self.fetch_one("SELECT * FROM devices WHERE device_id = ?", (device_id,))
        if not dev:
            return None
        # Compute real-time timeout for hardware devices
        if dev["data_source"] == "hardware":
            if not dev.get("last_heartbeat"):
                dev["connection_status"] = "disconnected"
            else:
                try:
                    last_hb = datetime.fromisoformat(dev["last_heartbeat"])
                    age = (datetime.now(timezone.utc) - last_hb).total_seconds()
                    dev["connection_status"] = (
                        "connected" if age <= self.settings.device_heartbeat_timeout_seconds else "disconnected"
                    )
                except Exception:
                    dev["connection_status"] = "disconnected"
        return dev

    def ensure_demo_seeded(self) -> None:
        """Seed rich realistic DEMO DATA only under data_source='demo' if empty."""
        count_row = self.fetch_one(
            "SELECT COUNT(*) AS cnt FROM sensor_readings WHERE data_source = 'demo'"
        )
        if count_row and count_row["cnt"] > 0:
            return

        now = datetime.now(timezone.utc)
        demo_series = [
            (24.2, 69.0, 52.0, 320.0, 84.0, 92.0),
            (25.1, 67.5, 49.0, 480.0, 83.0, 92.0),
            (26.4, 65.0, 45.0, 640.0, 82.0, 91.0),
            (27.8, 62.0, 41.0, 780.0, 81.0, 91.0),
            (29.1, 59.0, 37.0, 850.0, 80.0, 90.0),
            (30.4, 56.0, 32.0, 910.0, 78.0, 89.0),
            (28.9, 61.0, 48.0, 720.0, 74.0, 91.0),
            (27.5, 64.0, 51.0, 560.0, 74.0, 92.0),
        ]
        for idx, (temp, hum, soil, light, tank, health) in enumerate(demo_series):
            ts = (now - timedelta(hours=(len(demo_series) - 1 - idx) * 2)).isoformat()
            self.execute(
                """
                INSERT INTO sensor_readings (device_id, temperature, humidity, soil_moisture, light_intensity, water_level, plant_health, data_source, recorded_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'demo', ?)
                """,
                ("GREENMIND_DEMO_01", temp, hum, soil, light, tank, health, ts),
            )

        # Sample demo irrigation cycles
        self.execute(
            """
            INSERT INTO irrigation_history (device_id, trigger_type, action, soil_moisture_before, soil_moisture_after, duration_seconds, water_liters_used, safety_note, data_source, created_at)
            VALUES (?, 'automatic', 'stopped', 31.5, 52.0, 95, 18.5, 'Demo automatic watering cycle completed safely.', 'demo', ?)
            """,
            ("GREENMIND_DEMO_01", (now - timedelta(hours=4)).isoformat()),
        )
        self.execute(
            """
            INSERT INTO irrigation_history (device_id, trigger_type, action, soil_moisture_before, soil_moisture_after, duration_seconds, water_liters_used, safety_note, data_source, created_at)
            VALUES (?, 'automatic', 'stopped', 33.0, 51.0, 80, 15.2, 'Demo morning drip cycle completed.', 'demo', ?)
            """,
            ("GREENMIND_DEMO_01", (now - timedelta(hours=28)).isoformat()),
        )

        # Sample demo alert
        self.execute(
            """
            INSERT INTO alerts (device_id, alert_type, severity, title, message, acknowledged, data_source, created_at)
            VALUES (?, 'low_soil_moisture', 'warning', 'DEMO: Soil Moisture Dropped Below 35%', 'Simulated reading dropped to 32.0%. Automatic irrigation cycle ran and restored moisture.', 0, 'demo', ?)
            """,
            ("GREENMIND_DEMO_01", (now - timedelta(hours=4)).isoformat()),
        )

        # Sample demo plant diagnosis
        diag_exists = self.fetch_one("SELECT id FROM plant_diagnoses WHERE analysis_mode = 'demo' LIMIT 1")
        if not diag_exists:
            self.execute(
                """
                INSERT INTO plant_diagnoses (id, crop_name, image_filename, disease_name, confidence, severity, symptoms, treatments, preventive_measures, analysis_mode, notes, created_at)
                VALUES (?, 'Tomato', 'sample_tomato_leaf.jpg', 'Early Blight (Alternaria solani) — DEMO', 88.5, 'moderate', ?, ?, ?, 'demo', 'Sample hackathon demonstration diagnosis.', ?)
                """,
                (
                    f"diag-{uuid.uuid4().hex[:8]}",
                    json.dumps([
                        "Concentric dark brown rings ('bulls-eye' spots) on older lower leaves",
                        "Yellowing halo surrounding necrotic leaf lesions",
                    ]),
                    json.dumps([
                        "Prune heavily infected lower leaves cleanly and dispose outside greenhouse",
                        "Apply copper-based organic fungicide or Bacillus subtilis bio-fungicide",
                    ]),
                    json.dumps([
                        "Switch strictly to root-level drip irrigation so leaves stay dry",
                        "Maintain greenhouse relative humidity below 75% via exhaust ventilation",
                    ]),
                    (now - timedelta(hours=6)).isoformat(),
                ),
            )


def get_db() -> GreenMindDatabase:
    return GreenMindDatabase(get_settings())
