from typing import Literal
from fastapi import APIRouter, Depends, Query

from app.database import GreenMindDatabase, get_db
from app.security import get_current_user_claims

router = APIRouter(prefix="/alerts", tags=["Alerts & Notifications"])


@router.get("")
def list_alerts(
    mode: Literal["hardware", "demo"] = Query(default="hardware"),
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    if mode == "demo":
        db.ensure_demo_seeded()
    alerts = db.fetch_all(
        "SELECT * FROM alerts WHERE data_source = ? ORDER BY id DESC LIMIT 50",
        (mode,),
    )
    return {"mode": mode, "is_demo_data": mode == "demo", "alerts": alerts}


@router.post("/{alert_id}/acknowledge")
def acknowledge_alert(
    alert_id: int,
    _: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    db.execute("UPDATE alerts SET acknowledged = 1 WHERE id = ?", (alert_id,))
    return {"id": alert_id, "acknowledged": True}
