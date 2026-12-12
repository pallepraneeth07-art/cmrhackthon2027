import json
from fastapi import APIRouter, Depends

from app.config import Settings, get_settings
from app.database import GreenMindDatabase, get_db, utc_now_iso
from app.schemas import CommandAckIn, HeartbeatIn, SensorDataIn
from app.security import verify_esp32_device_key
from app.services.alerts import evaluate_sensor_alerts
from app.services.irrigation import evaluate_automatic_irrigation

router = APIRouter(prefix="/iot", tags=["ESP32 Hardware Integration"])


def _compute_plant_health(temp: float, hum: float, soil: float, light: float) -> float:
    score = 100.0
    if temp < 16 or temp > 34:
        score -= 18.0
    elif temp < 19 or temp > 31:
        score -= 8.0
    if hum < 45 or hum > 85:
        score -= 12.0
    if soil < 30 or soil > 85:
        score -= 22.0
    elif soil < 40:
        score -= 10.0
    if light < 120:
        score -= 6.0
    return round(max(10.0, min(100.0, score)), 1)


@router.post("/sensor-data")
def receive_sensor_data(
    payload: SensorDataIn,
    _: str = Depends(verify_esp32_device_key),
    db: GreenMindDatabase = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    """Receive live telemetry from authenticated ESP32 hardware."""
    now = utc_now_iso()
    device_id = payload.device_id.strip()

    existing_dev = db.fetch_one("SELECT * FROM devices WHERE device_id = ?", (device_id,))
    sensor_health = payload.sensor_health or {
        "dht22": "ok",
        "soil_moisture": "ok",
        "ldr": "ok",
        "water_level": "ok",
    }

    if not existing_dev:
        db.execute(
            """
            INSERT INTO devices (device_id, greenhouse_id, name, firmware_version, connection_status, last_heartbeat, sensor_health, data_source, created_at)
            VALUES (?, 'gh-main-01', ?, '1.0.0', 'connected', ?, ?, 'hardware', ?)
            """,
            (device_id, f"ESP32 Node ({device_id})", now, json.dumps(sensor_health), now),
        )
    else:
        db.execute(
            """
            UPDATE devices
            SET connection_status = 'connected', last_heartbeat = ?, sensor_health = ?
            WHERE device_id = ?
            """,
            (now, json.dumps(sensor_health), device_id),
        )

    plant_health = (
        payload.plant_health
        if payload.plant_health is not None
        else _compute_plant_health(payload.temperature, payload.humidity, payload.soil_moisture, payload.light_intensity)
    )

    reading_id = db.execute(
        """
        INSERT INTO sensor_readings (device_id, temperature, humidity, soil_moisture, light_intensity, water_level, plant_health, data_source, recorded_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'hardware', ?)
        """,
        (
            device_id,
            payload.temperature,
            payload.humidity,
            payload.soil_moisture,
            payload.light_intensity,
            payload.water_level,
            plant_health,
            now,
        ),
    )

    gh = db.get_greenhouse()
    alerts_triggered = evaluate_sensor_alerts(
        db,
        device_id,
        payload.temperature,
        payload.humidity,
        payload.soil_moisture,
        payload.water_level,
        sensor_health,
        float(gh.get("soil_moisture_threshold", 35.0)),
        "hardware",
    )

    irrigation_action = evaluate_automatic_irrigation(
        db, settings, device_id, payload.soil_moisture, "hardware"
    )

    pending_commands = db.fetch_all(
        "SELECT id, command_type, reason, created_at FROM device_commands WHERE device_id = ? AND status = 'pending' ORDER BY id ASC",
        (device_id,),
    )

    return {
        "status": "accepted",
        "reading_id": reading_id,
        "device_id": device_id,
        "plant_health": plant_health,
        "alerts_triggered": alerts_triggered,
        "irrigation_action": irrigation_action,
        "pending_commands": pending_commands,
        "recorded_at": now,
    }


@router.post("/heartbeat")
def receive_heartbeat(
    payload: HeartbeatIn,
    _: str = Depends(verify_esp32_device_key),
    db: GreenMindDatabase = Depends(get_db),
):
    now = utc_now_iso()
    device_id = payload.device_id.strip()
    dev = db.fetch_one("SELECT * FROM devices WHERE device_id = ?", (device_id,))
    sensor_health = payload.sensor_health or {"dht22": "ok", "soil_moisture": "ok", "ldr": "ok", "water_level": "ok"}

    if not dev:
        db.execute(
            """
            INSERT INTO devices (device_id, greenhouse_id, name, firmware_version, ip_address, connection_status, last_heartbeat, pump_status, fan_status, misting_status, sensor_health, data_source, created_at)
            VALUES (?, 'gh-main-01', ?, ?, ?, 'connected', ?, ?, ?, ?, ?, 'hardware', ?)
            """,
            (
                device_id,
                f"ESP32 Node ({device_id})",
                payload.firmware_version,
                payload.ip_address,
                now,
                payload.pump_status or "OFF",
                payload.fan_status or "OFF",
                payload.misting_status or "OFF",
                json.dumps(sensor_health),
                now,
            ),
        )
    else:
        db.execute(
            """
            UPDATE devices
            SET firmware_version = ?, ip_address = COALESCE(?, ip_address), connection_status = 'connected',
                last_heartbeat = ?,
                pump_status = COALESCE(?, pump_status),
                fan_status = COALESCE(?, fan_status),
                misting_status = COALESCE(?, misting_status),
                sensor_health = ?
            WHERE device_id = ?
            """,
            (
                payload.firmware_version,
                payload.ip_address,
                now,
                payload.pump_status,
                payload.fan_status,
                payload.misting_status,
                json.dumps(sensor_health),
                device_id,
            ),
        )

    pending_commands = db.fetch_all(
        "SELECT id, command_type, reason, created_at FROM device_commands WHERE device_id = ? AND status = 'pending' ORDER BY id ASC",
        (device_id,),
    )
    return {"status": "ok", "device_id": device_id, "last_heartbeat": now, "pending_commands": pending_commands}


@router.get("/commands/{device_id}")
def poll_device_commands(
    device_id: str,
    _: str = Depends(verify_esp32_device_key),
    db: GreenMindDatabase = Depends(get_db),
):
    commands = db.fetch_all(
        "SELECT id, command_type, issued_by, reason, created_at FROM device_commands WHERE device_id = ? AND status = 'pending' ORDER BY id ASC",
        (device_id,),
    )
    return {"device_id": device_id, "commands": commands}


@router.post("/commands/{command_id}/ack")
def acknowledge_command(
    command_id: int,
    payload: CommandAckIn,
    _: str = Depends(verify_esp32_device_key),
    db: GreenMindDatabase = Depends(get_db),
):
    now = utc_now_iso()
    db.execute(
        "UPDATE device_commands SET status = ?, acknowledged_at = ?, reason = COALESCE(?, reason) WHERE id = ?",
        (payload.status, now, payload.note, command_id),
    )
    return {"command_id": command_id, "status": payload.status, "acknowledged_at": now}
