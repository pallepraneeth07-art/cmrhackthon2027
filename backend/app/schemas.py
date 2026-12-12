import re
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")


class _EmailValidatedMixin(BaseModel):
    @field_validator("email", check_fields=False)
    @classmethod
    def _check_email(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if not EMAIL_REGEX.match(cleaned):
            raise ValueError("Please enter a valid email address.")
        return cleaned


# --- Auth ---
class UserRegisterRequest(_EmailValidatedMixin):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=180)
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: Optional[str] = Field(default=None, max_length=128)
    phone: Optional[str] = None
    location: Optional[str] = "Hyderabad, India"
    preferred_language: str = "en"


class UserLoginRequest(_EmailValidatedMixin):
    email: str = Field(..., min_length=5, max_length=180)
    password: str = Field(..., min_length=1, max_length=128)


class ForgotPasswordRequest(_EmailValidatedMixin):
    email: str = Field(..., min_length=5, max_length=180)


class VerifyResetOtpRequest(_EmailValidatedMixin):
    email: str = Field(..., min_length=5, max_length=180)
    otp_code: Optional[str] = Field(default=None, min_length=6, max_length=12)
    reset_token: Optional[str] = Field(default=None, min_length=16, max_length=256)


class ResetPasswordRequest(_EmailValidatedMixin):
    email: str = Field(..., min_length=5, max_length=180)
    otp_code: Optional[str] = Field(default=None, min_length=6, max_length=12)
    reset_token: Optional[str] = Field(default=None, min_length=16, max_length=256)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)


class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = None
    location: Optional[str] = None
    preferred_language: Optional[str] = None


class UserResponse(BaseModel):
    id: str
    full_name: str
    email: str
    phone: Optional[str] = None
    location: Optional[str] = None
    preferred_language: str = "en"
    role: str = "farmer"
    created_at: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# --- ESP32 / IoT ---
class SensorDataIn(BaseModel):
    device_id: str = Field(default="GREENMIND_ESP32_01", min_length=3, max_length=64)
    temperature: float = Field(..., ge=-20.0, le=85.0)
    humidity: float = Field(..., ge=0.0, le=100.0)
    soil_moisture: float = Field(..., ge=0.0, le=100.0)
    light_intensity: float = Field(..., ge=0.0, le=150000.0)
    water_level: float = Field(..., ge=0.0, le=100.0)
    plant_health: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    sensor_health: Optional[Dict[str, str]] = None


class HeartbeatIn(BaseModel):
    device_id: str = Field(default="GREENMIND_ESP32_01", min_length=3, max_length=64)
    firmware_version: str = "1.0.0"
    ip_address: Optional[str] = None
    pump_status: Optional[Literal["ON", "OFF"]] = None
    fan_status: Optional[Literal["ON", "OFF"]] = None
    misting_status: Optional[Literal["ON", "OFF"]] = None
    sensor_health: Optional[Dict[str, str]] = None


class CommandAckIn(BaseModel):
    status: Literal["executed", "rejected"]
    note: Optional[str] = None


class DeviceCommandRequest(BaseModel):
    command_type: Literal[
        "pump_on",
        "pump_off",
        "fan_on",
        "fan_off",
        "mist_on",
        "mist_off",
        "emergency_stop",
        "clear_emergency_stop",
    ]
    reason: Optional[str] = None
    mode: Literal["hardware", "demo"] = "hardware"


# --- Irrigation ---
class IrrigationConfigUpdate(BaseModel):
    soil_moisture_threshold: float = Field(..., ge=5.0, le=90.0)
    target_soil_moisture: float = Field(..., ge=10.0, le=95.0)
    auto_irrigation_enabled: bool = True
    primary_crop: Optional[str] = None


class IrrigationControlRequest(BaseModel):
    action: Literal["start", "stop", "emergency_stop", "reset_emergency_stop"]
    device_id: str = "GREENMIND_ESP32_01"
    mode: Literal["hardware", "demo"] = "hardware"
    reason: Optional[str] = None


# --- Crops ---
class CropCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    scientific_name: Optional[str] = None
    growth_stage: str = "Vegetative"
    ideal_temp_min: float = Field(..., ge=0.0, le=50.0)
    ideal_temp_max: float = Field(..., ge=0.0, le=60.0)
    ideal_humidity_min: float = Field(..., ge=0.0, le=100.0)
    ideal_humidity_max: float = Field(..., ge=0.0, le=100.0)
    ideal_soil_moisture_min: float = Field(..., ge=0.0, le=100.0)
    ideal_soil_moisture_max: float = Field(..., ge=0.0, le=100.0)
    irrigation_guidance: str = Field(..., min_length=5)
    care_guidance: str = Field(..., min_length=5)


# --- AI ---
class FarmerChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    language: str = "en"
    mode: Literal["hardware", "demo"] = "hardware"
    device_id: str = "GREENMIND_ESP32_01"
    history: List[Dict[str, str]] = Field(default_factory=list)


class VoiceQueryRequest(BaseModel):
    transcript: str = Field(..., min_length=1, max_length=2000)
    language_code: str = "en"
    mode: Literal["hardware", "demo"] = "hardware"
    device_id: str = "GREENMIND_ESP32_01"


class VoiceCommandConfirmRequest(BaseModel):
    conversation_id: Optional[int] = None
    command_type: Literal["pump_on", "pump_off", "fan_on", "fan_off", "mist_on", "mist_off"]
    language_code: str = "en"
    mode: Literal["hardware", "demo"] = "hardware"
    device_id: str = "GREENMIND_ESP32_01"
    confirmed: bool = True
