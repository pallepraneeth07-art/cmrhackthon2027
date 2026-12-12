from typing import Any, Dict, List, Literal
from fastapi import APIRouter, Depends, Query

from app.database import GreenMindDatabase, get_db
from app.security import get_current_user_claims

router = APIRouter(prefix="/dashboard", tags=["Dashboard & Analytics"])


def _build_recommendations(latest: Dict[str, Any], gh: Dict[str, Any], mode: str) -> List[Dict[str, str]]:
    if not latest:
        return [
            {
                "severity": "info",
                "title": "Awaiting Live ESP32 Telemetry",
                "action": "Power on GREENMIND_ESP32_01 or switch to Demo Mode to test automated recommendations.",
            }
        ]

    recs: List[Dict[str, str]] = []
    temp = float(latest["temperature"])
    hum = float(latest["humidity"])
    soil = float(latest["soil_moisture"])
    tank = float(latest["water_level"])
    light = float(latest["light_intensity"])
    threshold = float(gh.get("soil_moisture_threshold", 35.0))
    prefix = "DEMO: " if mode == "demo" else ""

    if soil < threshold:
        recs.append(
            {
                "severity": "warning",
                "title": f"{prefix}Soil Moisture Low ({soil:.1f}%)",
                "action": f"Below configured {threshold:.1f}% threshold. Automatic irrigation recommended if tank water permits.",
            }
        )
    if temp >= 32.0:
        recs.append(
            {
                "severity": "critical" if temp >= 36 else "warning",
                "title": f"{prefix}High Temperature ({temp:.1f}°C)",
                "action": "Increase exhaust fan ventilation or trigger brief evaporative misting.",
            }
        )
    if hum < 45.0:
        recs.append(
            {
                "severity": "warning",
                "title": f"{prefix}Low Air Humidity ({hum:.1f}%)",
                "action": "Activate misting system briefly to reduce leaf transpiration stress.",
            }
        )
    if tank < 20.0:
        recs.append(
            {
                "severity": "critical",
                "title": f"{prefix}Refill Water Tank ({tank:.1f}%)",
                "action": "Tank is nearing the 15% safety interlock cutoff. Refill reservoir soon.",
            }
        )
    if light < 180.0:
        recs.append(
            {
                "severity": "info",
                "title": f"{prefix}Low Light Intensity ({light:.0f} lux)",
                "action": "Photosynthetic light is low (cloudy/evening). Reduce watering frequency accordingly.",
            }
        )
    if not recs:
        recs.append(
            {
                "severity": "normal",
                "title": f"{prefix}Optimal Greenhouse Conditions",
                "action": f"All telemetry parameters are within healthy ranges for {gh.get('primary_crop', 'Tomato')}.",
            }
        )
    return recs


@router.get("/summary")
def get_dashboard_summary(
    mode: Literal["hardware", "demo"] = Query(default="hardware"),
    device_id: str = Query(default="GREENMIND_ESP32_01"),
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    if mode == "demo":
        db.ensure_demo_seeded()
        target_device = "GREENMIND_DEMO_01"
    else:
        target_device = device_id

    dev = db.get_device(target_device)
    gh = db.get_greenhouse()
    latest = db.fetch_one(
        "SELECT * FROM sensor_readings WHERE device_id = ? AND data_source = ? ORDER BY id DESC LIMIT 1",
        (target_device, mode),
    )
    history = db.fetch_all(
        "SELECT * FROM sensor_readings WHERE device_id = ? AND data_source = ? ORDER BY id DESC LIMIT 24",
        (target_device, mode),
    )
    history.reverse()

    all_devices = db.fetch_all("SELECT * FROM devices WHERE data_source = ?", (mode,))
    connected_devices = sum(
        1 for d in all_devices if (db.get_device(d["device_id"]) or {}).get("connection_status") == "connected"
    )
    unread_alerts = db.fetch_one(
        "SELECT COUNT(*) AS cnt FROM alerts WHERE data_source = ? AND acknowledged = 0",
        (mode,),
    )

    # Water consumed vs defined baseline
    usage_rows = db.fetch_all(
        "SELECT water_liters_used FROM irrigation_history WHERE data_source = ? AND action = 'stopped'",
        (mode,),
    )
    total_liters = round(sum(float(r["water_liters_used"] or 0) for r in usage_rows), 2)
    baseline = float(gh.get("baseline_daily_liters", 220.0))
    estimated_saved = round(max(0.0, baseline - total_liters), 2) if history else 0.0

    avg_temp = round(sum(float(r["temperature"]) for r in history) / len(history), 1) if history else None
    avg_hum = round(sum(float(r["humidity"]) for r in history) / len(history), 1) if history else None

    return {
        "mode": mode,
        "is_demo_data": mode == "demo",
        "greenhouse": gh,
        "device": dev,
        "latest_reading": latest,
        "history": history,
        "overview": {
            "total_devices": len(all_devices),
            "connected_devices": connected_devices,
            "active_sensors": 4 if (dev and dev.get("connection_status") == "connected") else 0,
            "unread_alerts": unread_alerts["cnt"] if unread_alerts else 0,
            "irrigation_status": dev.get("pump_status", "OFF") if dev else "OFF",
            "plant_health": latest["plant_health"] if latest else None,
        },
        "environmental_summary": {
            "avg_temperature": avg_temp,
            "avg_humidity": avg_hum,
            "water_consumed_liters": total_liters,
            "baseline_liters": baseline,
            "estimated_water_saved_liters": estimated_saved,
        },
        "recommendations": _build_recommendations(latest, gh, mode),
    }


@router.get("/sensors/latest")
def get_latest_sensors(
    mode: Literal["hardware", "demo"] = Query(default="hardware"),
    device_id: str = Query(default="GREENMIND_ESP32_01"),
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    target_device = "GREENMIND_DEMO_01" if mode == "demo" else device_id
    if mode == "demo":
        db.ensure_demo_seeded()
    latest = db.fetch_one(
        "SELECT * FROM sensor_readings WHERE device_id = ? AND data_source = ? ORDER BY id DESC LIMIT 1",
        (target_device, mode),
    )
    return {"mode": mode, "is_demo_data": mode == "demo", "device_id": target_device, "reading": latest}


@router.get("/sensors/history")
def get_sensor_history(
    mode: Literal["hardware", "demo"] = Query(default="hardware"),
    device_id: str = Query(default="GREENMIND_ESP32_01"),
    limit: int = Query(default=50, ge=1, le=500),
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    target_device = "GREENMIND_DEMO_01" if mode == "demo" else device_id
    if mode == "demo":
        db.ensure_demo_seeded()
    rows = db.fetch_all(
        "SELECT * FROM sensor_readings WHERE device_id = ? AND data_source = ? ORDER BY id DESC LIMIT ?",
        (target_device, mode, limit),
    )
    rows.reverse()
    return {"mode": mode, "is_demo_data": mode == "demo", "device_id": target_device, "readings": rows}


@router.get("/climate/trends")
def get_climate_trends(
    mode: Literal["hardware", "demo"] = Query(default="hardware"),
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    target_device = "GREENMIND_DEMO_01" if mode == "demo" else "GREENMIND_ESP32_01"
    if mode == "demo":
        db.ensure_demo_seeded()
    rows = db.fetch_all(
        "SELECT temperature, humidity, light_intensity, recorded_at FROM sensor_readings WHERE device_id = ? AND data_source = ? ORDER BY id DESC LIMIT 24",
        (target_device, mode),
    )
    rows.reverse()

    estimated_forecast = None
    if len(rows) >= 2:
        t_delta = float(rows[-1]["temperature"]) - float(rows[-2]["temperature"])
        h_delta = float(rows[-1]["humidity"]) - float(rows[-2]["humidity"])
        estimated_forecast = {
            "label": "ESTIMATE (Not Measured)",
            "next_hour_temp_estimate": round(float(rows[-1]["temperature"]) + t_delta * 0.5, 1),
            "next_hour_humidity_estimate": round(max(10.0, min(100.0, float(rows[-1]["humidity"]) + h_delta * 0.5)), 1),
        }

    return {
        "mode": mode,
        "is_demo_data": mode == "demo",
        "measured_series": rows,
        "estimated_forecast": estimated_forecast,
    }


@router.get("/water-analytics")
def get_water_analytics(
    mode: Literal["hardware", "demo"] = Query(default="hardware"),
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    if mode == "demo":
        db.ensure_demo_seeded()
    gh = db.get_greenhouse()
    baseline_daily = float(gh.get("baseline_daily_liters", 220.0))

    rows = db.fetch_all(
        "SELECT * FROM irrigation_history WHERE data_source = ? ORDER BY id DESC LIMIT 100",
        (mode,),
    )
    measured_total = round(sum(float(r["water_liters_used"] or 0) for r in rows if r["action"] == "stopped"), 2)

    # Group by date
    daily_map: Dict[str, float] = {}
    for r in rows:
        if r["action"] == "stopped":
            day = str(r["created_at"])[:10]
            daily_map[day] = round(daily_map.get(day, 0.0) + float(r["water_liters_used"] or 0), 2)

    chart_data = [
        {
            "date": day,
            "measured_liters": liters,
            "baseline_estimate_liters": baseline_daily,
            "estimated_saved_liters": round(max(0.0, baseline_daily - liters), 2),
        }
        for day, liters in sorted(daily_map.items())
    ]

    est_savings_total = round(sum(d["estimated_saved_liters"] for d in chart_data), 2)

    return {
        "mode": mode,
        "is_demo_data": mode == "demo",
        "measured_water_used_liters": measured_total,
        "baseline_daily_liters_estimate": baseline_daily,
        "estimated_water_saved_liters": est_savings_total,
        "daily_breakdown": chart_data,
        "recent_events": rows[:20],
    }
