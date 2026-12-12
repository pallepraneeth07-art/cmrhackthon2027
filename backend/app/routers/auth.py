import hashlib
import hmac
import re
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.config import Settings, get_settings
from app.database import GreenMindDatabase, get_db, utc_now_iso
from app.schemas import (
    AuthResponse,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    UserLoginRequest,
    UserProfileUpdate,
    UserRegisterRequest,
    UserResponse,
    VerifyResetOtpRequest,
)
from app.security import (
    create_access_token,
    enforce_rate_limit,
    get_current_user_claims,
    hash_password,
    verify_password,
)
from app.services.email_service import send_password_reset_email

router = APIRouter(prefix="/auth", tags=["Authentication"])

MAX_OTP_ATTEMPTS = 5


def _hash_secret_value(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _validate_password_strength(password: str) -> None:
    if len(password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters long.",
        )
    if not re.search(r"[A-Z]", password) or not re.search(r"[a-z]", password) or not re.search(r"[0-9]", password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must include at least one uppercase letter, one lowercase letter, and one number.",
        )


def _row_to_user(row: dict) -> UserResponse:
    return UserResponse(
        id=row["id"],
        full_name=row["full_name"],
        email=row["email"],
        phone=row.get("phone"),
        location=row.get("location"),
        preferred_language=row.get("preferred_language", "en"),
        role=row.get("role", "farmer"),
        created_at=row["created_at"],
    )


def _find_valid_reset_record(
    db: GreenMindDatabase,
    email_norm: str,
    otp_code: Optional[str],
    reset_token: Optional[str],
) -> dict:
    if not otp_code and not reset_token:
        raise HTTPException(status_code=400, detail="Provide either the 6-digit OTP code or reset token.")

    record = db.fetch_one(
        """
        SELECT * FROM password_reset_tokens
        WHERE email = ? AND used = 0
        ORDER BY created_at DESC
        LIMIT 1
        """,
        (email_norm,),
    )
    if not record:
        raise HTTPException(status_code=400, detail="No active password reset request found. Please request a new code.")

    if int(record.get("attempts", 0)) >= MAX_OTP_ATTEMPTS:
        db.execute("UPDATE password_reset_tokens SET used = 1 WHERE id = ?", (record["id"],))
        raise HTTPException(status_code=429, detail="Too many failed attempts. Please request a new reset code.")

    try:
        expires_dt = datetime.fromisoformat(record["expires_at"])
        if datetime.now(timezone.utc) > expires_dt:
            db.execute("UPDATE password_reset_tokens SET used = 1 WHERE id = ?", (record["id"],))
            raise HTTPException(status_code=400, detail="Reset code has expired. Please request a new one.")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid reset token state.")

    matched = False
    if otp_code:
        matched = hmac.compare_digest(_hash_secret_value(otp_code.strip()), record["otp_hash"])
    elif reset_token:
        matched = hmac.compare_digest(_hash_secret_value(reset_token.strip()), record["token_hash"])

    if not matched:
        new_attempts = int(record.get("attempts", 0)) + 1
        db.execute("UPDATE password_reset_tokens SET attempts = ? WHERE id = ?", (new_attempts, record["id"]))
        remaining = max(0, MAX_OTP_ATTEMPTS - new_attempts)
        raise HTTPException(
            status_code=400,
            detail=f"Invalid verification code. {remaining} attempt(s) remaining.",
        )
    return record


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: UserRegisterRequest,
    request: Request,
    db: GreenMindDatabase = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    enforce_rate_limit(request, "register", max_requests=15, window_seconds=60)
    email_norm = payload.email.strip().lower()
    if payload.confirm_password is not None and payload.password != payload.confirm_password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Passwords do not match.")
    _validate_password_strength(payload.password)

    existing = db.fetch_one("SELECT id FROM users WHERE email = ?", (email_norm,))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")

    user_id = f"usr-{uuid.uuid4().hex[:12]}"
    created_at = utc_now_iso()
    db.execute(
        """
        INSERT INTO users (id, full_name, email, password_hash, phone, location, preferred_language, role, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'farmer', ?)
        """,
        (
            user_id,
            payload.full_name.strip(),
            email_norm,
            hash_password(payload.password),
            payload.phone,
            payload.location,
            payload.preferred_language,
            created_at,
        ),
    )
    user_row = db.fetch_one("SELECT * FROM users WHERE id = ?", (user_id,))
    token = create_access_token(user_id, email_norm, settings)
    return AuthResponse(access_token=token, user=_row_to_user(user_row))


@router.post("/login", response_model=AuthResponse)
def login(
    payload: UserLoginRequest,
    request: Request,
    db: GreenMindDatabase = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    enforce_rate_limit(request, "login", max_requests=25, window_seconds=60)
    email_norm = payload.email.strip().lower()
    user_row = db.fetch_one("SELECT * FROM users WHERE email = ?", (email_norm,))
    if not user_row or not verify_password(payload.password, user_row["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    token = create_access_token(user_row["id"], user_row["email"], settings)
    return AuthResponse(access_token=token, user=_row_to_user(user_row))


@router.post("/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: GreenMindDatabase = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    enforce_rate_limit(request, "forgot_password", max_requests=10, window_seconds=60)
    email_norm = payload.email.strip().lower()
    user_row = db.fetch_one("SELECT id, full_name, email FROM users WHERE email = ?", (email_norm,))

    if not user_row:
        # Uniform response: never expose whether an email is registered
        return {
            "status": "accepted",
            "email_delivery_mode": "smtp_live" if settings.smtp_configured else "smtp_not_configured",
            "message": "If this email is registered, a password reset verification code has been issued.",
        }

    # Invalidate any older active reset tokens for this user
    db.execute("UPDATE password_reset_tokens SET used = 1 WHERE email = ? AND used = 0", (email_norm,))

    otp_code = f"{secrets.randbelow(900000) + 100000}"
    reset_token = secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc)
    expires_at = (now + timedelta(minutes=settings.password_reset_otp_expire_minutes)).isoformat()

    db.execute(
        """
        INSERT INTO password_reset_tokens (id, user_id, email, otp_hash, token_hash, expires_at, used, attempts, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?)
        """,
        (
            f"rst-{uuid.uuid4().hex[:12]}",
            user_row["id"],
            email_norm,
            _hash_secret_value(otp_code),
            _hash_secret_value(reset_token),
            expires_at,
            now.isoformat(),
        ),
    )

    sent, detail = send_password_reset_email(
        settings, email_norm, user_row["full_name"], otp_code, reset_token
    )

    # Never pretend success if SMTP IS configured and delivery actually failed
    if settings.smtp_configured and not sent:
        db.execute("UPDATE password_reset_tokens SET used = 1 WHERE email = ? AND used = 0", (email_norm,))
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to send password reset email. Please verify SMTP settings or try again later.",
        )

    response = {
        "status": "accepted",
        "email_delivery_mode": "smtp_live" if sent else "smtp_not_configured",
        "expires_in_minutes": settings.password_reset_otp_expire_minutes,
        "message": detail if sent else "Reset OTP generated. Configure SMTP in backend/.env to send real emails.",
    }
    # Only expose dev preview OTP in local development when SMTP is unconfigured
    if not sent and settings.app_env == "development":
        response["dev_preview_otp"] = otp_code
    return response


@router.post("/verify-reset-otp")
def verify_reset_otp(
    payload: VerifyResetOtpRequest,
    request: Request,
    db: GreenMindDatabase = Depends(get_db),
):
    enforce_rate_limit(request, "verify_reset_otp", max_requests=15, window_seconds=60)
    email_norm = payload.email.strip().lower()
    _find_valid_reset_record(db, email_norm, payload.otp_code, payload.reset_token)
    return {"valid": True, "message": "Verification code confirmed."}


@router.post("/reset-password")
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: GreenMindDatabase = Depends(get_db),
):
    enforce_rate_limit(request, "reset_password", max_requests=10, window_seconds=60)
    if payload.new_password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")
    _validate_password_strength(payload.new_password)

    email_norm = payload.email.strip().lower()
    record = _find_valid_reset_record(db, email_norm, payload.otp_code, payload.reset_token)

    new_hash = hash_password(payload.new_password)
    db.execute("UPDATE users SET password_hash = ? WHERE id = ?", (new_hash, record["user_id"]))
    # Expire this token and all active tokens for this user immediately
    db.execute("UPDATE password_reset_tokens SET used = 1 WHERE user_id = ?", (record["user_id"],))

    return {"status": "password_reset_success", "message": "Your password has been updated securely. You can now sign in."}


@router.get("/me", response_model=UserResponse)
def get_me(
    claims: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    user_row = db.fetch_one("SELECT * FROM users WHERE id = ?", (claims["sub"],))
    if not user_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    return _row_to_user(user_row)


@router.put("/profile", response_model=UserResponse)
def update_profile(
    payload: UserProfileUpdate,
    claims: dict = Depends(get_current_user_claims),
    db: GreenMindDatabase = Depends(get_db),
):
    user_row = db.fetch_one("SELECT * FROM users WHERE id = ?", (claims["sub"],))
    if not user_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    db.execute(
        """
        UPDATE users
        SET full_name = ?, phone = ?, location = ?, preferred_language = ?
        WHERE id = ?
        """,
        (
            payload.full_name.strip() if payload.full_name else user_row["full_name"],
            payload.phone if payload.phone is not None else user_row.get("phone"),
            payload.location if payload.location is not None else user_row.get("location"),
            payload.preferred_language or user_row.get("preferred_language", "en"),
            claims["sub"],
        ),
    )
    updated = db.fetch_one("SELECT * FROM users WHERE id = ?", (claims["sub"],))
    return _row_to_user(updated)
