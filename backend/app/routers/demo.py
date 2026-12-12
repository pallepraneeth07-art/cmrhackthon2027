import random
from fastapi import APIRouter, Depends

from app.config import Settings, get_settings
from app.database import GreenMindDatabase, get_db, utc_now_iso
from app.security import get_current_user_claims
from app.services.alerts import evaluate_sensor_alerts
from app.services.irrigation import evaluate_automatic_irrigation

router = APIRouter(prefix="/demo", tags=["Hackathon Demo Mode"])


@router.post("/seed")
def seed_demo_data(
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    db.ensure_demo_seeded()
    return {"status": "ready", "data_source": "demo", "message": "Demo dataset initialized (strictly separated from hardware data)."}


@router.post("/tick")
def simulate_demo_tick(
    force_dry_soil: bool = False,
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    """Advance simulated ESP32 Demo Node by one step and run real safety/irrigation logic."""
    db.ensure_demo_seeded()
    dev = db.get_device("GREENMIND_DEMO_01")
    latest = db.fetch_one(
        "SELECT * FROM sensor_readings WHERE device_id = 'GREENMIND_DEMO_01' AND data_source = 'demo' ORDER BY id DESC LIMIT 1"
    )
    gh = db.get_greenhouse()

    temp = float(latest["temperature"]) if latest else 27.5
    hum = float(latest["humidity"]) if latest else 64.0
    soil = float(latest["soil_moisture"]) if latest else 48.0
    light = float(latest["light_intensity"]) if latest else 620.0
    tank = float(latest["water_level"]) if latest else 78.0

    if force_dry_soil:
        soil = 26.0
    elif dev and dev.get("pump_status") == "ON":
        soil = min(80.0, round(soil + random.uniform(6.5, 10.5), 1))
        tank = max(5.0, round(tank - random.uniform(1.0, 2.0), 1))
    else:
        soil = max(18.0, round(soil - random.uniform(0.8, 2.2), 1))

    if dev and dev.get("fan_status") == "ON":
        temp = max(21.0, round(temp - random.uniform(0.8, 1.5), 1))
    else:
        temp = round(max(18.0, min(38.0, temp + random.uniform(-0.6, 0.9))), 1)

    if dev and dev.get("misting_status") == "ON":
        hum = min(88.0, round(hum + random.uniform(2.5, 5.0), 1))
    else:
        hum = round(max(32.0, min(85.0, hum + random.uniform(-1.5, 1.5))), 1)

    light = round(max(120.0, min(1100.0, light + random.uniform(-45.0, 45.0))), 0)
    health = round(max(55.0, min(98.0, 95.0 - abs(soil - 52.0) * 0.4 - max(0.0, temp - 31.0) * 1.8)), 1)

    now = utc_now_iso()
    db.execute(
        "UPDATE devices SET connection_status = 'connected', last_heartbeat = ? WHERE device_id = 'GREENMIND_DEMO_01'",
        (now,),
    )
    db.execute(
        """
        INSERT INTO sensor_readings (device_id, temperature, humidity, soil_moisture, light_intensity, water_level, plant_health, data_source, recorded_at)
        VALUES ('GREENMIND_DEMO_01', ?, ?, ?, ?, ?, ?, 'demo', ?)
        """,
        (temp, hum, soil, light, tank, health, now),
    )

    alerts_triggered = evaluate_sensor_alerts(
        db,
        "GREENMIND_DEMO_01",
        temp,
        hum,
        soil,
        tank,
        {"dht22": "ok", "soil_moisture": "ok", "ldr": "ok", "water_level": "ok"},
        float(gh.get("soil_moisture_threshold", 35.0)),
        "demo",
    )
    irrigation_action = evaluate_automatic_irrigation(db, settings, "GREENMIND_DEMO_01", soil, "demo")

    return {
        "data_source": "demo",
        "reading": {
            "temperature": temp,
            "humidity": hum,
            "soil_moisture": soil,
            "light_intensity": light,
            "water_level": tank,
            "plant_health": health,
            "recorded_at": now,
        },
        "alerts_triggered": alerts_triggered,
        "irrigation_action": irrigation_action,
    }


@router.post("/reset")
def reset_demo_data(
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    db.execute("DELETE FROM sensor_readings WHERE data_source = 'demo'")
    db.execute("DELETE FROM irrigation_history WHERE data_source = 'demo'")
    db.execute("DELETE FROM alerts WHERE data_source = 'demo'")
    db.execute("DELETE FROM device_commands WHERE data_source = 'demo'")
    db.execute(
        "UPDATE devices SET pump_status = 'OFF', fan_status = 'OFF', misting_status = 'OFF', emergency_stop = 0, pump_started_at = NULL, last_irrigation_ended_at = NULL WHERE device_id = 'GREENMIND_DEMO_01'"
    )
    db.ensure_demo_seeded()
    return {"status": "reset", "message": "Demo dataset reset cleanly."}
