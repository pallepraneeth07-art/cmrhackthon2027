from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query

from app.config import Settings, get_settings
from app.database import GreenMindDatabase, get_db
from app.schemas import IrrigationConfigUpdate, IrrigationControlRequest
from app.security import get_current_user_claims
from app.services.irrigation import start_pump, stop_pump, trigger_emergency_stop

router = APIRouter(prefix="/irrigation", tags=["Smart Automatic Irrigation"])


@router.get("/status")
def get_irrigation_status(
    mode: Literal["hardware", "demo"] = Query(default="hardware"),
    device_id: str = Query(default="GREENMIND_ESP32_01"),
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    target_device = "GREENMIND_DEMO_01" if mode == "demo" else device_id
    if mode == "demo":
        db.ensure_demo_seeded()
    dev = db.get_device(target_device)
    gh = db.get_greenhouse()
    latest = db.fetch_one(
        "SELECT soil_moisture, water_level, recorded_at FROM sensor_readings WHERE device_id = ? AND data_source = ? ORDER BY id DESC LIMIT 1",
        (target_device, mode),
    )
    history = db.fetch_all(
        "SELECT * FROM irrigation_history WHERE device_id = ? AND data_source = ? ORDER BY id DESC LIMIT 30",
        (target_device, mode),
    )

    return {
        "mode": mode,
        "is_demo_data": mode == "demo",
        "device": dev,
        "config": {
            "soil_moisture_threshold": gh.get("soil_moisture_threshold", 35.0),
            "target_soil_moisture": gh.get("target_soil_moisture", 55.0),
            "auto_irrigation_enabled": bool(gh.get("auto_irrigation_enabled", 1)),
            "primary_crop": gh.get("primary_crop", "Tomato"),
            "min_water_level_pct": settings.irrigation_min_water_level_pct,
            "max_runtime_seconds": settings.irrigation_max_runtime_seconds,
            "cooldown_seconds": settings.irrigation_cooldown_seconds,
        },
        "latest_telemetry": latest,
        "history": history,
    }


@router.put("/config")
def update_irrigation_config(
    payload: IrrigationConfigUpdate,
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    if payload.target_soil_moisture <= payload.soil_moisture_threshold:
        raise HTTPException(
            status_code=400,
            detail="Target soil moisture must be greater than the start threshold.",
        )
    gh = db.get_greenhouse()
    db.execute(
        """
        UPDATE greenhouses
        SET soil_moisture_threshold = ?, target_soil_moisture = ?, auto_irrigation_enabled = ?,
            primary_crop = COALESCE(?, primary_crop)
        WHERE id = ?
        """,
        (
            payload.soil_moisture_threshold,
            payload.target_soil_moisture,
            1 if payload.auto_irrigation_enabled else 0,
            payload.primary_crop,
            gh["id"],
        ),
    )
    return {"status": "updated", "greenhouse": db.get_greenhouse()}


@router.post("/control")
def control_irrigation(
    payload: IrrigationControlRequest,
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    target_device = "GREENMIND_DEMO_01" if payload.mode == "demo" else payload.device_id
    if payload.mode == "demo":
        db.ensure_demo_seeded()

    if payload.action == "start":
        return start_pump(
            db,
            settings,
            target_device,
            "manual",
            payload.mode,
            payload.reason or "Manual irrigation pump activation from dashboard.",
        )
    if payload.action == "stop":
        return stop_pump(
            db,
            target_device,
            "manual",
            payload.mode,
            payload.reason or "Manual irrigation pump stop from dashboard.",
        )
    if payload.action == "emergency_stop":
        return trigger_emergency_stop(
            db,
            target_device,
            payload.mode,
            payload.reason or "Emergency stop triggered from Irrigation Console.",
        )
    if payload.action == "reset_emergency_stop":
        db.execute("UPDATE devices SET emergency_stop = 0 WHERE device_id = ?", (target_device,))
        return {"emergency_stop": False, "message": "Emergency Stop cleared. Normal safety checks remain active."}
    raise HTTPException(status_code=400, detail="Unsupported action.")
