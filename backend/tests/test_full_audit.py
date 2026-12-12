import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.database import get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.security import clear_rate_limits  # noqa: E402


class GreenMindAuditTestSuite(unittest.TestCase):
    TEST_EMAIL = "audit.qa.tester@greenmind.ai"
    TEST_DEVICE = "GREENMIND_AUDIT_ESP32"

    def setUp(self):
        clear_rate_limits()
        self.client = TestClient(app)
        self.db = get_db()
        self.settings = get_settings()
        self._cleanup_test_records()

    def tearDown(self):
        self._cleanup_test_records()
        clear_rate_limits()

    def _cleanup_test_records(self):
        self.db.execute("DELETE FROM password_reset_tokens WHERE email = ?", (self.TEST_EMAIL,))
        user = self.db.fetch_one("SELECT id FROM users WHERE email = ?", (self.TEST_EMAIL,))
        if user:
            self.db.execute("DELETE FROM voice_conversations WHERE user_id = ?", (user["id"],))
        self.db.execute("DELETE FROM users WHERE email = ?", (self.TEST_EMAIL,))
        self.db.execute("DELETE FROM sensor_readings WHERE device_id = ?", (self.TEST_DEVICE,))
        self.db.execute("DELETE FROM irrigation_history WHERE device_id = ?", (self.TEST_DEVICE,))
        self.db.execute("DELETE FROM alerts WHERE device_id = ?", (self.TEST_DEVICE,))
        self.db.execute("DELETE FROM device_commands WHERE device_id = ?", (self.TEST_DEVICE,))
        self.db.execute("DELETE FROM devices WHERE device_id = ?", (self.TEST_DEVICE,))

    def _register_user(self):
        resp = self.client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Audit QA Farmer",
                "email": self.TEST_EMAIL,
                "password": "StrongPass123",
                "confirm_password": "StrongPass123",
                "preferred_language": "te",
            },
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        return resp.json()["access_token"]

    def test_security_headers_and_health(self):
        r = self.client.get("/api/v1/health")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.headers.get("x-content-type-options"), "nosniff")
        self.assertEqual(r.headers.get("x-frame-options"), "DENY")
        self.assertEqual(r.headers.get("referrer-policy"), "strict-origin-when-cross-origin")

    def test_auth_validation_duplicate_sqli_and_protected_routes(self):
        # Unauthenticated access blocked
        self.assertEqual(self.client.get("/api/v1/auth/me").status_code, 401)
        self.assertEqual(self.client.get("/api/v1/dashboard/summary?mode=demo").status_code, 401)

        # Invalid email format rejected
        bad_email = self.client.post(
            "/api/v1/auth/register",
            json={"full_name": "Test", "email": "not-an-email", "password": "StrongPass123", "confirm_password": "StrongPass123"},
        )
        self.assertEqual(bad_email.status_code, 422)

        # Weak password rejected
        weak_pw = self.client.post(
            "/api/v1/auth/register",
            json={"full_name": "Test", "email": self.TEST_EMAIL, "password": "weak", "confirm_password": "weak"},
        )
        self.assertIn(weak_pw.status_code, (400, 422))

        # Mismatched confirm_password rejected
        mismatch = self.client.post(
            "/api/v1/auth/register",
            json={"full_name": "Test", "email": self.TEST_EMAIL, "password": "StrongPass123", "confirm_password": "OtherPass123"},
        )
        self.assertEqual(mismatch.status_code, 400)

        # Successful registration + duplicate blocked
        token = self._register_user()
        dup = self.client.post(
            "/api/v1/auth/register",
            json={"full_name": "Dup", "email": self.TEST_EMAIL, "password": "StrongPass123", "confirm_password": "StrongPass123"},
        )
        self.assertEqual(dup.status_code, 409)

        # SQL injection attempt rejected cleanly
        sqli = self.client.post(
            "/api/v1/auth/login",
            json={"email": "admin@greenmind.ai", "password": "' OR '1'='1"},
        )
        self.assertEqual(sqli.status_code, 401)

        # Valid login + /me
        login = self.client.post(
            "/api/v1/auth/login",
            json={"email": self.TEST_EMAIL, "password": "StrongPass123"},
        )
        self.assertEqual(login.status_code, 200)
        me = self.client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["email"], self.TEST_EMAIL)

    def test_forgot_and_reset_password_security_and_expiry(self):
        self._register_user()

        # Unknown email returns uniform 200 without revealing registration
        unk = self.client.post("/api/v1/auth/forgot-password", json={"email": "unknown.person@greenmind.ai"})
        self.assertEqual(unk.status_code, 200)
        self.assertNotIn("dev_preview_otp", unk.json())

        # Request OTP
        fp = self.client.post("/api/v1/auth/forgot-password", json={"email": self.TEST_EMAIL})
        self.assertEqual(fp.status_code, 200)
        otp = fp.json()["dev_preview_otp"]
        self.assertEqual(len(otp), 6)

        # Bad OTP increments attempts and locks out on 5th failure
        for _ in range(4):
            r_bad = self.client.post("/api/v1/auth/verify-reset-otp", json={"email": self.TEST_EMAIL, "otp_code": "000000"})
            self.assertEqual(r_bad.status_code, 400)
        r_5th = self.client.post("/api/v1/auth/verify-reset-otp", json={"email": self.TEST_EMAIL, "otp_code": "000000"})
        self.assertEqual(r_5th.status_code, 400)
        r_locked = self.client.post("/api/v1/auth/verify-reset-otp", json={"email": self.TEST_EMAIL, "otp_code": otp})
        self.assertEqual(r_locked.status_code, 429)

        # Request fresh OTP and expire it in DB to test expiry check
        fp2 = self.client.post("/api/v1/auth/forgot-password", json={"email": self.TEST_EMAIL})
        otp2 = fp2.json()["dev_preview_otp"]
        past = (datetime.now(timezone.utc) - timedelta(minutes=20)).isoformat()
        self.db.execute("UPDATE password_reset_tokens SET expires_at = ? WHERE email = ? AND used = 0", (past, self.TEST_EMAIL))
        expired = self.client.post("/api/v1/auth/verify-reset-otp", json={"email": self.TEST_EMAIL, "otp_code": otp2})
        self.assertEqual(expired.status_code, 400)
        self.assertIn("expired", expired.json()["detail"].lower())

        # Fresh OTP -> valid reset -> token reuse rejected -> new password login works
        fp3 = self.client.post("/api/v1/auth/forgot-password", json={"email": self.TEST_EMAIL})
        otp3 = fp3.json()["dev_preview_otp"]
        rst_ok = self.client.post(
            "/api/v1/auth/reset-password",
            json={"email": self.TEST_EMAIL, "otp_code": otp3, "new_password": "ResetPass789", "confirm_password": "ResetPass789"},
        )
        self.assertEqual(rst_ok.status_code, 200)
        reuse = self.client.post(
            "/api/v1/auth/reset-password",
            json={"email": self.TEST_EMAIL, "otp_code": otp3, "new_password": "AnotherPass999", "confirm_password": "AnotherPass999"},
        )
        self.assertEqual(reuse.status_code, 400)
        self.assertEqual(self.client.post("/api/v1/auth/login", json={"email": self.TEST_EMAIL, "password": "StrongPass123"}).status_code, 401)
        self.assertEqual(self.client.post("/api/v1/auth/login", json={"email": self.TEST_EMAIL, "password": "ResetPass789"}).status_code, 200)

    def test_smtp_failure_does_not_return_fake_success(self):
        self._register_user()
        with patch.object(type(self.settings), "smtp_configured", property(lambda self_: True)), patch(
            "app.routers.auth.send_password_reset_email", return_value=(False, "SMTP error")
        ):
            resp = self.client.post("/api/v1/auth/forgot-password", json={"email": self.TEST_EMAIL})
            self.assertEqual(resp.status_code, 502)

    def test_rate_limiting_on_login(self):
        for _ in range(25):
            self.client.post("/api/v1/auth/login", json={"email": "nobody@greenmind.ai", "password": "wrong"})
        blocked = self.client.post("/api/v1/auth/login", json={"email": "nobody@greenmind.ai", "password": "wrong"})
        self.assertEqual(blocked.status_code, 429)

    def test_all_22_indian_languages_and_english_voice(self):
        token = self._register_user()
        headers = {"Authorization": f"Bearer {token}"}
        caps = self.client.get("/api/v1/ai/capabilities").json()
        codes = [item["code"] for item in caps["supported_languages"]]
        self.assertEqual(len(codes), 23)
        for code in codes:
            res = self.client.post(
                "/api/v1/ai/voice",
                json={"transcript": "Turn on irrigation", "language_code": code, "mode": "demo"},
                headers=headers,
            )
            self.assertEqual(res.status_code, 200, f"Failed for {code}: {res.text}")
            body = res.json()
            self.assertTrue(body["requires_confirmation"])
            self.assertEqual(body["detected_intent"], "pump_on")
            self.assertGreater(len(body["reply"]), 10)

    def test_esp32_auth_and_irrigation_safety_interlocks(self):
        token = self._register_user()
        auth_h = {"Authorization": f"Bearer {token}"}
        dev_h = {"X-Device-Key": self.settings.esp32_device_api_key}

        # Missing/wrong device key rejected
        no_key = self.client.post(
            "/api/v1/iot/sensor-data",
            json={"device_id": self.TEST_DEVICE, "temperature": 27.0, "humidity": 65.0, "soil_moisture": 25.0, "light_intensity": 500.0, "water_level": 80.0},
        )
        self.assertEqual(no_key.status_code, 401)

        # Low-water tank (<15%) blocks automatic pump
        low_tank = self.client.post(
            "/api/v1/iot/sensor-data",
            headers=dev_h,
            json={"device_id": self.TEST_DEVICE, "temperature": 27.0, "humidity": 65.0, "soil_moisture": 20.0, "light_intensity": 500.0, "water_level": 10.0},
        )
        self.assertEqual(low_tank.status_code, 200)
        self.assertEqual(low_tank.json()["irrigation_action"]["status"], "blocked")

        # Safe tank (>=15%) with dry soil (<35%) starts pump
        safe_dry = self.client.post(
            "/api/v1/iot/sensor-data",
            headers=dev_h,
            json={"device_id": self.TEST_DEVICE, "temperature": 27.0, "humidity": 65.0, "soil_moisture": 22.0, "light_intensity": 500.0, "water_level": 80.0},
        )
        self.assertEqual(safe_dry.status_code, 200)
        self.assertEqual(safe_dry.json()["irrigation_action"]["status"], "ON")

        # Emergency stop forces pump OFF and blocks manual start
        estop = self.client.post(
            "/api/v1/irrigation/control",
            headers=auth_h,
            json={"action": "emergency_stop", "device_id": self.TEST_DEVICE, "mode": "hardware"},
        )
        self.assertTrue(estop.json()["emergency_stop"])
        blocked_start = self.client.post(
            "/api/v1/irrigation/control",
            headers=auth_h,
            json={"action": "start", "device_id": self.TEST_DEVICE, "mode": "hardware"},
        )
        self.assertEqual(blocked_start.json()["status"], "blocked")

        # CSV export works
        csv_resp = self.client.get("/api/v1/reports/export/csv?report_type=sensors&mode=demo", headers=auth_h)
        self.assertEqual(csv_resp.status_code, 200)
        self.assertIn("temperature_c", csv_resp.text)


if __name__ == "__main__":
    unittest.main(verbosity=2)
