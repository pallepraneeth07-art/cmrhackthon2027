import json
import uuid
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from app.config import Settings, get_settings
from app.database import GreenMindDatabase, get_db, utc_now_iso
from app.schemas import FarmerChatRequest, VoiceCommandConfirmRequest, VoiceQueryRequest
from app.security import get_current_user_claims
from app.services.ai_service import (
    SUPPORTED_LANGUAGES,
    run_farmer_chat,
    run_plant_doctor,
    run_voice_assistant,
)
from app.services.irrigation import queue_device_command, start_pump, stop_pump

router = APIRouter(prefix="/ai", tags=["AI Plant Doctor, Farmer Assistant & Voice AI"])


@router.get("/capabilities")
def get_ai_capabilities(settings: Settings = Depends(get_settings)):
    return {
        "ai_configured": settings.ai_configured,
        "ai_provider": settings.ai_provider if settings.ai_configured else "none",
        "supported_languages": [
            {"code": code, **meta} for code, meta in SUPPORTED_LANGUAGES.items()
        ],
    }


@router.post("/plant-doctor")
async def analyze_plant_image(
    crop_name: str = Form(default="Tomato"),
    use_demo_sample: bool = Form(default=False),
    image: UploadFile = File(...),
    claims: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    if not image.content_type or not image.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Please upload a valid image file (JPEG, PNG, or WEBP).")

    image_bytes = await image.read()
    if len(image_bytes) > 8 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image size exceeds 8 MB limit.")

    result = await run_plant_doctor(
        settings=settings,
        crop_name=crop_name,
        filename=image.filename or "leaf.jpg",
        image_bytes=image_bytes,
        image_mime=image.content_type,
        use_demo_sample=use_demo_sample,
    )

    diag_id = f"diag-{uuid.uuid4().hex[:8]}"
    created_at = utc_now_iso()

    if result["analysis_mode"] != "unavailable":
        db.execute(
            """
            INSERT INTO plant_diagnoses (id, user_id, crop_name, image_filename, disease_name, confidence, severity, symptoms, treatments, preventive_measures, analysis_mode, notes, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                diag_id,
                claims["sub"],
                crop_name,
                image.filename,
                result.get("disease_name", "Unknown"),
                result.get("confidence"),
                result.get("severity", "moderate"),
                json.dumps(result.get("symptoms", [])),
                json.dumps(result.get("treatments", [])),
                json.dumps(result.get("preventive_measures", [])),
                result["analysis_mode"],
                result.get("notes", ""),
                created_at,
            ),
        )

    return {"id": diag_id, "crop_name": crop_name, "image_filename": image.filename, "created_at": created_at, **result}


@router.get("/diagnoses")
def list_diagnoses(
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    db.ensure_demo_seeded()
    rows = db.fetch_all("SELECT * FROM plant_diagnoses ORDER BY created_at DESC LIMIT 30")
    for r in rows:
        for col in ("symptoms", "treatments", "preventive_measures"):
            try:
                r[col] = json.loads(r[col] or "[]")
            except Exception:
                r[col] = []
    return {"diagnoses": rows}


@router.post("/farmer-chat")
async def farmer_chat(
    payload: FarmerChatRequest,
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    return await run_farmer_chat(
        db=db,
        settings=settings,
        message=payload.message,
        language=payload.language,
        mode=payload.mode,
        device_id=payload.device_id,
    )


@router.post("/voice")
async def voice_query(
    payload: VoiceQueryRequest,
    claims: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    res = await run_voice_assistant(
        db=db,
        settings=settings,
        transcript=payload.transcript,
        language_code=payload.language_code,
        mode=payload.mode,
        device_id=payload.device_id,
    )
    conv_id = db.execute(
        """
        INSERT INTO voice_conversations (user_id, language_code, user_message, assistant_reply, detected_intent, action_required_confirmation, action_executed, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 0, ?)
        """,
        (
            claims["sub"],
            res["language_code"],
            payload.transcript,
            res["reply"],
            res["detected_intent"],
            1 if res["requires_confirmation"] else 0,
            utc_now_iso(),
        ),
    )
    return {"conversation_id": conv_id, **res}


@router.post("/voice/confirm-command")
def confirm_voice_command(
    payload: VoiceCommandConfirmRequest,
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    target_device = "GREENMIND_DEMO_01" if payload.mode == "demo" else payload.device_id
    if not payload.confirmed:
        return {"executed": False, "message": "Voice hardware command cancelled by farmer."}

    cmd = payload.command_type
    if cmd == "pump_on":
        result = start_pump(db, settings, target_device, "voice_ai", payload.mode, "Confirmed via GREENMIND VOICE AI.")
    elif cmd == "pump_off":
        result = stop_pump(db, target_device, "voice_ai", payload.mode, "Confirmed via GREENMIND VOICE AI.")
    else:
        dev = db.get_device(target_device)
        if not dev:
            raise HTTPException(status_code=404, detail="Device not found.")
        if dev.get("emergency_stop"):
            return {"executed": False, "message": "Emergency Stop is active. Command blocked."}
        if payload.mode == "hardware" and dev.get("connection_status") != "connected":
            return {"executed": False, "message": "ESP32 hardware is disconnected. Command blocked."}
        actuator_updates = {
            "fan_on": ("UPDATE devices SET fan_status = 'ON' WHERE device_id = ?", "ON"),
            "fan_off": ("UPDATE devices SET fan_status = 'OFF' WHERE device_id = ?", "OFF"),
            "mist_on": ("UPDATE devices SET misting_status = 'ON' WHERE device_id = ?", "ON"),
            "mist_off": ("UPDATE devices SET misting_status = 'OFF' WHERE device_id = ?", "OFF"),
        }
        sql, val = actuator_updates[cmd]
        db.execute(sql, (target_device,))
        queue_device_command(db, target_device, cmd, "voice_ai", "Confirmed via GREENMIND VOICE AI.", payload.mode)
        result = {"executed": True, "status": val, "message": f"Command {cmd} executed safely."}

    if payload.conversation_id and result.get("executed"):
        db.execute(
            "UPDATE voice_conversations SET action_executed = 1 WHERE id = ?",
            (payload.conversation_id,),
        )
    return result


@router.get("/voice/history")
def get_voice_history(
    claims: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    rows = db.fetch_all(
        "SELECT * FROM voice_conversations WHERE user_id = ? ORDER BY id DESC LIMIT 30",
        (claims["sub"],),
    )
    return {"conversations": rows}
