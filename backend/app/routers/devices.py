import json
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query

from app.config import Settings, get_settings
from app.database import GreenMindDatabase, get_db, utc_now_iso
from app.schemas import DeviceCommandRequest
from app.security import get_current_user_claims
from app.services.irrigation import (
    queue_device_command,
    start_pump,
    stop_pump,
    trigger_emergency_stop,
)

router = APIRouter(prefix="/devices", tags=["Device Management"])


@router.get("")
def list_devices(
    mode: Literal["hardware", "demo"] = Query(default="hardware"),
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    if mode == "demo":
        db.ensure_demo_seeded()
    rows = db.fetch_all("SELECT device_id FROM devices WHERE data_source = ?", (mode,))
    devices = []
    for r in rows:
        dev = db.get_device(r["device_id"])
        if dev:
            try:
                dev["sensor_health"] = json.loads(dev.get("sensor_health") or "{}")
            except Exception:
                dev["sensor_health"] = {}
            devices.append(dev)
    return {"mode": mode, "is_demo_data": mode == "demo", "devices": devices}


@router.post("/{device_id}/command")
def send_device_command(
    device_id: str,
    payload: DeviceCommandRequest,
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    target_device = "GREENMIND_DEMO_01" if payload.mode == "demo" else device_id
    dev = db.get_device(target_device)
    if not dev:
        raise HTTPException(status_code=404, detail=f"Device '{target_device}' not found.")

    cmd = payload.command_type
    reason = payload.reason or f"Dashboard command: {cmd}"

    if cmd == "pump_on":
        return start_pump(db, settings, target_device, "manual", payload.mode, reason)
    if cmd == "pump_off":
        return stop_pump(db, target_device, "manual", payload.mode, reason)
    if cmd == "emergency_stop":
        return trigger_emergency_stop(db, target_device, payload.mode, reason)
    if cmd == "clear_emergency_stop":
        db.execute("UPDATE devices SET emergency_stop = 0 WHERE device_id = ?", (target_device,))
        return {"executed": True, "message": "Emergency Stop cleared."}

    if dev.get("emergency_stop"):
        raise HTTPException(status_code=400, detail="Emergency Stop active. Clear it before running actuators.")
    if payload.mode == "hardware" and dev.get("connection_status") != "connected":
        raise HTTPException(status_code=400, detail="ESP32 hardware is disconnected. Command blocked.")

    actuator_updates = {
        "fan_on": ("UPDATE devices SET fan_status = 'ON' WHERE device_id = ?", "ON"),
        "fan_off": ("UPDATE devices SET fan_status = 'OFF' WHERE device_id = ?", "OFF"),
        "mist_on": ("UPDATE devices SET misting_status = 'ON' WHERE device_id = ?", "ON"),
        "mist_off": ("UPDATE devices SET misting_status = 'OFF' WHERE device_id = ?", "OFF"),
    }
    sql, val = actuator_updates[cmd]
    db.execute(sql, (target_device,))
    cmd_id = queue_device_command(db, target_device, cmd, "user", reason, payload.mode)
    return {"executed": True, "command_id": cmd_id, "command_type": cmd, "status": val, "recorded_at": utc_now_iso()}


@router.get("/{device_id}/history")
def get_device_history(
    device_id: str,
    mode: Literal["hardware", "demo"] = Query(default="hardware"),
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    target_device = "GREENMIND_DEMO_01" if mode == "demo" else device_id
    commands = db.fetch_all(
        "SELECT * FROM device_commands WHERE device_id = ? AND data_source = ? ORDER BY id DESC LIMIT 40",
        (target_device, mode),
    )
    return {"mode": mode, "device_id": target_device, "commands": commands}
