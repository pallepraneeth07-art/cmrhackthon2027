import uuid
from fastapi import APIRouter, Depends, HTTPException

from app.database import GreenMindDatabase, get_db, utc_now_iso
from app.schemas import CropCreateRequest
from app.security import get_current_user_claims

router = APIRouter(prefix="/crops", tags=["Crop Intelligence"])


@router.get("")
def list_crops(
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    crops = db.fetch_all("SELECT * FROM crop_details ORDER BY is_custom ASC, name ASC")
    return {"crops": crops}


@router.post("", status_code=201)
def create_custom_crop(
    payload: CropCreateRequest,
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    if payload.ideal_temp_min >= payload.ideal_temp_max:
        raise HTTPException(status_code=400, detail="ideal_temp_min must be lower than ideal_temp_max.")
    if payload.ideal_humidity_min >= payload.ideal_humidity_max:
        raise HTTPException(status_code=400, detail="ideal_humidity_min must be lower than ideal_humidity_max.")
    if payload.ideal_soil_moisture_min >= payload.ideal_soil_moisture_max:
        raise HTTPException(status_code=400, detail="ideal_soil_moisture_min must be lower than ideal_soil_moisture_max.")

    crop_id = f"crop-{uuid.uuid4().hex[:8]}"
    db.execute(
        """
        INSERT INTO crop_details (
            id, name, scientific_name, growth_stage,
            ideal_temp_min, ideal_temp_max,
            ideal_humidity_min, ideal_humidity_max,
            ideal_soil_moisture_min, ideal_soil_moisture_max,
            irrigation_guidance, care_guidance, is_custom, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
        """,
        (
            crop_id,
            payload.name.strip(),
            payload.scientific_name,
            payload.growth_stage,
            payload.ideal_temp_min,
            payload.ideal_temp_max,
            payload.ideal_humidity_min,
            payload.ideal_humidity_max,
            payload.ideal_soil_moisture_min,
            payload.ideal_soil_moisture_max,
            payload.irrigation_guidance,
            payload.care_guidance,
            utc_now_iso(),
        ),
    )
    return db.fetch_one("SELECT * FROM crop_details WHERE id = ?", (crop_id,))
