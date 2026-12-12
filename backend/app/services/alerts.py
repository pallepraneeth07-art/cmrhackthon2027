from datetime import datetime, timedelta, timezone
from typing import Dict, List

from app.database import GreenMindDatabase, utc_now_iso


def create_alert_if_not_recent(
    db: GreenMindDatabase,
    device_id: str,
    alert_type: str,
    severity: str,
    title: str,
    message: str,
    data_source: str,
    dedup_minutes: int = 10,
) -> None:
    """Create an alert unless an identical unacknowledged alert was created recently."""
    cutoff = (datetime.now(timezone.utc) - timedelta(minutes=dedup_minutes)).isoformat()
    existing = db.fetch_one(
        """
        SELECT id FROM alerts
        WHERE device_id = ? AND alert_type = ? AND data_source = ? AND acknowledged = 0 AND created_at >= ?
        LIMIT 1
        """,
        (device_id, alert_type, data_source, cutoff),
    )
    if existing:
        return
    db.execute(
        """
        INSERT INTO alerts (device_id, alert_type, severity, title, message, acknowledged, data_source, created_at)
        VALUES (?, ?, ?, ?, ?, 0, ?, ?)
        """,
        (device_id, alert_type, severity, title, message, data_source, utc_now_iso()),
    )


def evaluate_sensor_alerts(
    db: GreenMindDatabase,
    device_id: str,
    temperature: float,
    humidity: float,
    soil_moisture: float,
    water_level: float,
    sensor_health: Dict[str, str],
    soil_threshold: float,
    data_source: str,
) -> List[str]:
    """Check thresholds and hardware sensor health to raise actionable alerts."""
    triggered: List[str] = []
    prefix = "DEMO: " if data_source == "demo" else ""

    if soil_moisture < soil_threshold:
        create_alert_if_not_recent(
            db,
            device_id,
            "low_soil_moisture",
            "warning" if soil_moisture >= 20 else "critical",
            f"{prefix}Soil Moisture Too Low ({soil_moisture:.1f}%)",
            f"Soil moisture ({soil_moisture:.1f}%) fell below threshold ({soil_threshold:.1f}%). Check irrigation status.",
            data_source,
        )
        triggered.append("low_soil_moisture")

    if temperature >= 35.0:
        create_alert_if_not_recent(
            db,
            device_id,
            "high_temperature",
            "critical" if temperature >= 39.0 else "warning",
            f"{prefix}High Greenhouse Temperature ({temperature:.1f}°C)",
            f"Temperature reached {temperature:.1f}°C. Exhaust fan ventilation or misting is recommended.",
            data_source,
        )
        triggered.append("high_temperature")

    if humidity < 40.0:
        create_alert_if_not_recent(
            db,
            device_id,
            "low_humidity",
            "warning",
            f"{prefix}Low Air Humidity ({humidity:.1f}%)",
            f"Relative humidity is {humidity:.1f}%. Consider activating the misting system.",
            data_source,
        )
        triggered.append("low_humidity")

    if water_level < 15.0:
        create_alert_if_not_recent(
            db,
            device_id,
            "water_tank_empty",
            "critical",
            f"{prefix}Water Tank Critically Low ({water_level:.1f}%)",
            f"Tank level at {water_level:.1f}%. Low-water safety interlock is blocking irrigation pump activation.",
            data_source,
        )
        triggered.append("water_tank_empty")

    for sensor_name, status in (sensor_health or {}).items():
        if status in ("error", "failed", "fault"):
            create_alert_if_not_recent(
                db,
                device_id,
                "sensor_failure",
                "critical",
                f"{prefix}Sensor Failure: {sensor_name}",
                f"Device {device_id} reported fault on sensor '{sensor_name}'. Inspect wiring and pull-up resistors.",
                data_source,
            )
            triggered.append(f"sensor_failure:{sensor_name}")

    return triggered
