from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import get_db
from app.routers import (
    ai,
    alerts,
    auth,
    crops,
    dashboard,
    demo,
    devices,
    iot,
    irrigation,
    reports,
)

settings = get_settings()

app = FastAPI(
    title="GREENMIND AI — Smart Greenhouse Automation API",
    description="Backend API for ESP32 IoT Telemetry, Smart Irrigation Safety Engine, AI Plant Doctor, Farmer Assistant & 12-Language Voice AI.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


@app.on_event("startup")
def on_startup() -> None:
    get_db()


@app.get("/api/v1/health", tags=["System"])
def health_check():
    db = get_db()
    return {
        "status": "ok",
        "service": "GREENMIND AI API",
        "database_backend": "supabase" if db.supabase_client is not None else "sqlite_local",
        "ai_configured": settings.ai_configured,
        "ai_provider": settings.ai_provider if settings.ai_configured else "none",
    }


app.include_router(auth.router, prefix="/api/v1")
app.include_router(iot.router, prefix="/api/v1")
app.include_router(dashboard.router, prefix="/api/v1")
app.include_router(irrigation.router, prefix="/api/v1")
app.include_router(devices.router, prefix="/api/v1")
app.include_router(crops.router, prefix="/api/v1")
app.include_router(ai.router, prefix="/api/v1")
app.include_router(alerts.router, prefix="/api/v1")
app.include_router(reports.router, prefix="/api/v1")
app.include_router(demo.router, prefix="/api/v1")
