from datetime import datetime, timezone
from typing import Any, Dict, Optional, Tuple

from app.config import Settings
from app.database import GreenMindDatabase, utc_now_iso
from app.services.alerts import create_alert_if_not_recent


# ~0.19 L/sec flow rate for a standard 12V greenhouse drip DC pump
PUMP_FLOW_LITERS_PER_SECOND = 0.19


def _seconds_since(iso_ts: Optional[str]) -> Optional[float]:
    if not iso_ts:
        return None
    try:
        dt = datetime.fromisoformat(iso_ts)
        return max(0.0, (datetime.now(timezone.utc) - dt).total_seconds())
    except Exception:
        return None


def queue_device_command(
    db: GreenMindDatabase,
    device_id: str,
    command_type: str,
    issued_by: str,
    reason: str,
    data_source: str,
) -> int:
    return db.execute(
        """
        INSERT INTO device_commands (device_id, command_type, issued_by, status, reason, data_source, created_at)
        VALUES (?, ?, ?, 'pending', ?, ?, ?)
        """,
        (device_id, command_type, issued_by, reason, data_source, utc_now_iso()),
    )


def check_pump_safety(
    db: GreenMindDatabase,
    settings: Settings,
    device_id: str,
    data_source: str,
    is_automatic: bool,
) -> Tuple[bool, Optional[str], Optional[float]]:
    """
    Verify all irrigation safety interlocks before starting the pump.
    Returns (allowed, rejection_reason, latest_water_level).
    """
    dev = db.get_device(device_id)
    if not dev:
        return False, f"Device '{device_id}' is not registered.", None

    if dev.get("emergency_stop"):
        return False, "Emergency Stop is active. Reset Emergency Stop before operating the pump.", None

    if data_source == "hardware" and dev.get("connection_status") != "connected":
        return False, "ESP32 hardware is disconnected. Real pump commands require an active device heartbeat.", None

    latest = db.fetch_one(
        """
        SELECT * FROM sensor_readings
        WHERE device_id = ? AND data_source = ?
        ORDER BY id DESC LIMIT 1
        """,
        (device_id, data_source),
    )
    if not latest:
        return False, "No sensor telemetry available to verify tank water level.", None

    water_level = float(latest["water_level"])
    if water_level < settings.irrigation_min_water_level_pct:
        create_alert_if_not_recent(
            db,
            device_id,
            "water_tank_empty",
            "critical",
            "Pump Blocked: Low Water Tank",
            f"Pump start blocked because tank level is {water_level:.1f}% (< {settings.irrigation_min_water_level_pct:.0f}% minimum).",
            data_source,
        )
        return (
            False,
            f"Low-water protection triggered: tank level is {water_level:.1f}% (minimum {settings.irrigation_min_water_level_pct:.0f}% required).",
            water_level,
        )

    if is_automatic and dev.get("last_irrigation_ended_at"):
        elapsed = _seconds_since(dev["last_irrigation_ended_at"])
        if elapsed is not None and elapsed < settings.irrigation_cooldown_seconds:
            remaining = int(settings.irrigation_cooldown_seconds - elapsed)
            return (
                False,
                f"Irrigation cooldown active ({remaining}s remaining before next automatic cycle).",
                water_level,
            )

    return True, None, water_level


def start_pump(
    db: GreenMindDatabase,
    settings: Settings,
    device_id: str,
    trigger_type: str,
    data_source: str,
    reason: str,
) -> Dict[str, Any]:
    is_auto = trigger_type == "automatic"
    allowed, rejection_reason, _ = check_pump_safety(db, settings, device_id, data_source, is_auto)

    latest = db.fetch_one(
        "SELECT soil_moisture FROM sensor_readings WHERE device_id = ? AND data_source = ? ORDER BY id DESC LIMIT 1",
        (device_id, data_source),
    )
    soil_before = float(latest["soil_moisture"]) if latest else None

    if not allowed:
        db.execute(
            """
            INSERT INTO irrigation_history (device_id, trigger_type, action, soil_moisture_before, duration_seconds, water_liters_used, safety_note, data_source, created_at)
            VALUES (?, ?, 'blocked', ?, 0, 0.0, ?, ?, ?)
            """,
            (device_id, trigger_type, soil_before, rejection_reason, data_source, utc_now_iso()),
        )
        return {"executed": False, "status": "blocked", "message": rejection_reason}

    dev = db.get_device(device_id)
    if dev and dev.get("pump_status") == "ON":
        return {"executed": True, "status": "already_running", "message": "Water pump is already running."}

    now = utc_now_iso()
    db.execute(
        "UPDATE devices SET pump_status = 'ON', pump_started_at = ? WHERE device_id = ?",
        (now, device_id),
    )
    cmd_id = queue_device_command(db, device_id, "pump_on", trigger_type, reason, data_source)
    db.execute(
        """
        INSERT INTO irrigation_history (device_id, trigger_type, action, soil_moisture_before, duration_seconds, water_liters_used, safety_note, data_source, created_at)
        VALUES (?, ?, 'started', ?, 0, 0.0, ?, ?, ?)
        """,
        (device_id, trigger_type, soil_before, reason, data_source, now),
    )
    return {"executed": True, "status": "ON", "command_id": cmd_id, "message": "Water pump started safely."}


def stop_pump(
    db: GreenMindDatabase,
    device_id: str,
    trigger_type: str,
    data_source: str,
    reason: str,
) -> Dict[str, Any]:
    dev = db.get_device(device_id)
    if not dev:
        return {"executed": False, "status": "error", "message": f"Device '{device_id}' not found."}

    now = utc_now_iso()
    elapsed = _seconds_since(dev.get("pump_started_at")) or 30.0
    duration_sec = max(1, int(round(elapsed)))
    liters_used = round(duration_sec * PUMP_FLOW_LITERS_PER_SECOND, 2)

    latest = db.fetch_one(
        "SELECT soil_moisture FROM sensor_readings WHERE device_id = ? AND data_source = ? ORDER BY id DESC LIMIT 1",
        (device_id, data_source),
    )
    soil_after = float(latest["soil_moisture"]) if latest else None

    last_start = db.fetch_one(
        """
        SELECT soil_moisture_before FROM irrigation_history
        WHERE device_id = ? AND data_source = ? AND action = 'started'
        ORDER BY id DESC LIMIT 1
        """,
        (device_id, data_source),
    )
    soil_before = float(last_start["soil_moisture_before"]) if last_start and last_start["soil_moisture_before"] is not None else soil_after

    db.execute(
        "UPDATE devices SET pump_status = 'OFF', pump_started_at = NULL, last_irrigation_ended_at = ? WHERE device_id = ?",
        (now, device_id),
    )
    cmd_id = queue_device_command(db, device_id, "pump_off", trigger_type, reason, data_source)
    db.execute(
        """
        INSERT INTO irrigation_history (device_id, trigger_type, action, soil_moisture_before, soil_moisture_after, duration_seconds, water_liters_used, safety_note, data_source, created_at)
        VALUES (?, ?, 'stopped', ?, ?, ?, ?, ?, ?, ?)
        """,
        (device_id, trigger_type, soil_before, soil_after, duration_sec, liters_used, reason, data_source, now),
    )
    return {
        "executed": True,
        "status": "OFF",
        "command_id": cmd_id,
        "duration_seconds": duration_sec,
        "water_liters_used": liters_used,
        "message": f"Water pump stopped ({duration_sec}s, {liters_used} L used).",
    }


def trigger_emergency_stop(
    db: GreenMindDatabase,
    device_id: str,
    data_source: str,
    reason: str = "Emergency stop triggered by operator.",
) -> Dict[str, Any]:
    now = utc_now_iso()
    db.execute(
        "UPDATE devices SET emergency_stop = 1, pump_status = 'OFF', fan_status = 'OFF', misting_status = 'OFF', pump_started_at = NULL, last_irrigation_ended_at = ? WHERE device_id = ?",
        (now, device_id),
    )
    queue_device_command(db, device_id, "emergency_stop", "user", reason, data_source)
    db.execute(
        """
        INSERT INTO irrigation_history (device_id, trigger_type, action, duration_seconds, water_liters_used, safety_note, data_source, created_at)
        VALUES (?, 'emergency_stop', 'stopped', 0, 0.0, ?, ?, ?)
        """,
        (device_id, reason, data_source, now),
    )
    create_alert_if_not_recent(
        db,
        device_id,
        "emergency_stop",
        "critical",
        "Emergency Stop Activated",
        reason,
        data_source,
        dedup_minutes=1,
    )
    return {"emergency_stop": True, "message": "Emergency stop engaged. All relays forced OFF."}


def evaluate_automatic_irrigation(
    db: GreenMindDatabase,
    settings: Settings,
    device_id: str,
    soil_moisture: float,
    data_source: str,
) -> Optional[Dict[str, Any]]:
    """Run closed-loop soil moisture automation & max-runtime watchdog."""
    dev = db.get_device(device_id)
    gh = db.get_greenhouse()
    if not dev:
        return None

    # Watchdog: enforce maximum pump runtime even in manual mode
    if dev.get("pump_status") == "ON":
        runtime = _seconds_since(dev.get("pump_started_at"))
        if runtime is not None and runtime >= settings.irrigation_max_runtime_seconds:
            create_alert_if_not_recent(
                db,
                device_id,
                "pump_overrun",
                "critical",
                "Pump Safety Cutoff: Max Runtime Reached",
                f"Pump exceeded {settings.irrigation_max_runtime_seconds}s maximum runtime and was automatically shut down.",
                data_source,
            )
            return stop_pump(
                db,
                device_id,
                "automatic",
                data_source,
                f"Max runtime safety cutoff ({settings.irrigation_max_runtime_seconds}s) reached.",
            )

    if not gh.get("auto_irrigation_enabled") or not dev.get("auto_mode"):
        return None

    threshold = float(gh.get("soil_moisture_threshold", 35.0))
    target = float(gh.get("target_soil_moisture", 55.0))

    if soil_moisture < threshold and dev.get("pump_status") == "OFF":
        return start_pump(
            db,
            settings,
            device_id,
            "automatic",
            data_source,
            f"Auto-irrigation: soil moisture {soil_moisture:.1f}% < {threshold:.1f}% threshold.",
        )

    if soil_moisture >= target and dev.get("pump_status") == "ON":
        return stop_pump(
            db,
            device_id,
            "automatic",
            data_source,
            f"Target soil moisture {target:.1f}% reached (current {soil_moisture:.1f}%).",
        )

    return None
