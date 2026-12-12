import csv
import io
from typing import Literal
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse

from app.database import GreenMindDatabase, get_db
from app.security import get_current_user_claims

router = APIRouter(prefix="/reports", tags=["Reports & CSV Export"])


@router.get("/overview")
def get_reports_overview(
    mode: Literal["hardware", "demo"] = Query(default="hardware"),
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    if mode == "demo":
        db.ensure_demo_seeded()
    sensors = db.fetch_all(
        "SELECT * FROM sensor_readings WHERE data_source = ? ORDER BY id DESC LIMIT 100",
        (mode,),
    )
    irrigation = db.fetch_all(
        "SELECT * FROM irrigation_history WHERE data_source = ? ORDER BY id DESC LIMIT 50",
        (mode,),
    )
    diagnoses = db.fetch_all("SELECT * FROM plant_diagnoses ORDER BY created_at DESC LIMIT 20")

    avg_health = round(sum(float(s["plant_health"]) for s in sensors) / len(sensors), 1) if sensors else None
    total_water = round(sum(float(i["water_liters_used"] or 0) for i in irrigation if i["action"] == "stopped"), 2)

    return {
        "mode": mode,
        "is_demo_data": mode == "demo",
        "performance": {
            "total_readings": len(sensors),
            "irrigation_cycles": sum(1 for i in irrigation if i["action"] == "stopped"),
            "average_plant_health": avg_health,
            "total_water_liters": total_water,
        },
        "sensor_history": sensors,
        "irrigation_history": irrigation,
        "diagnoses": diagnoses,
    }


@router.get("/export/csv")
def export_csv(
    report_type: Literal["sensors", "irrigation", "alerts"] = Query(default="sensors"),
    mode: Literal["hardware", "demo"] = Query(default="hardware"),
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    output = io.StringIO()
    writer = csv.writer(output)

    if report_type == "sensors":
        rows = db.fetch_all(
            "SELECT id, device_id, temperature, humidity, soil_moisture, light_intensity, water_level, plant_health, data_source, recorded_at FROM sensor_readings WHERE data_source = ? ORDER BY id DESC",
            (mode,),
        )
        writer.writerow(["id", "device_id", "temperature_c", "humidity_pct", "soil_moisture_pct", "light_lux", "water_level_pct", "plant_health_pct", "data_source", "recorded_at"])
        for r in rows:
            writer.writerow([r["id"], r["device_id"], r["temperature"], r["humidity"], r["soil_moisture"], r["light_intensity"], r["water_level"], r["plant_health"], r["data_source"], r["recorded_at"]])
    elif report_type == "irrigation":
        rows = db.fetch_all(
            "SELECT id, device_id, trigger_type, action, soil_moisture_before, soil_moisture_after, duration_seconds, water_liters_used, safety_note, data_source, created_at FROM irrigation_history WHERE data_source = ? ORDER BY id DESC",
            (mode,),
        )
        writer.writerow(["id", "device_id", "trigger_type", "action", "soil_before_pct", "soil_after_pct", "duration_seconds", "water_liters_used", "safety_note", "data_source", "created_at"])
        for r in rows:
            writer.writerow([r["id"], r["device_id"], r["trigger_type"], r["action"], r["soil_moisture_before"], r["soil_moisture_after"], r["duration_seconds"], r["water_liters_used"], r["safety_note"], r["data_source"], r["created_at"]])
    else:
        rows = db.fetch_all(
            "SELECT id, device_id, alert_type, severity, title, message, acknowledged, data_source, created_at FROM alerts WHERE data_source = ? ORDER BY id DESC",
            (mode,),
        )
        writer.writerow(["id", "device_id", "alert_type", "severity", "title", "message", "acknowledged", "data_source", "created_at"])
        for r in rows:
            writer.writerow([r["id"], r["device_id"], r["alert_type"], r["severity"], r["title"], r["message"], r["acknowledged"], r["data_source"], r["created_at"]])

    output.seek(0)
    filename = f"greenmind_{report_type}_{mode}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
