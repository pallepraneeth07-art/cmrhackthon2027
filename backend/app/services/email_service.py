import smtplib
from email.message import EmailMessage
from typing import Tuple

from app.config import Settings


def send_password_reset_email(
    settings: Settings,
    to_email: str,
    full_name: str,
    otp_code: str,
    reset_token: str,
) -> Tuple[bool, str]:
    """
    Send password reset OTP & link via configured SMTP server.
    Returns (sent_via_smtp, detail_message).
    """
    if not settings.smtp_configured:
        return (
            False,
            "SMTP email credentials are not configured in backend/.env. Generated secure time-limited OTP in development mode.",
        )

    reset_url = f"{settings.frontend_base_url.rstrip('/')}/auth?mode=reset&email={to_email}&token={reset_token}"
    msg = EmailMessage()
    msg["Subject"] = "GREENMIND AI — Password Reset Verification Code"
    msg["From"] = settings.smtp_from_email
    msg["To"] = to_email
    msg.set_content(
        f"Hello {full_name},\n\n"
        f"We received a request to reset your GREENMIND AI account password.\n\n"
        f"Your 6-digit verification code (valid for {settings.password_reset_otp_expire_minutes} minutes): {otp_code}\n\n"
        f"Or use this direct reset link:\n{reset_url}\n\n"
        f"If you did not request a password reset, you can safely ignore this email.\n\n"
        f"— GREENMIND AI Security Team"
    )

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            if settings.smtp_use_tls:
                server.starttls()
            server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(msg)
        return True, "Password reset verification code sent to your email."
    except Exception as exc:
        return False, f"SMTP delivery failed: {exc}"
