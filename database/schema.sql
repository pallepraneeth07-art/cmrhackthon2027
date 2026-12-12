-- ==============================================================================
-- GREENMIND AI — Complete Supabase (PostgreSQL) Schema
-- Run this script in the Supabase SQL Editor to initialize all tables & indexes.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    phone TEXT,
    location TEXT,
    preferred_language TEXT NOT NULL DEFAULT 'en',
    role TEXT NOT NULL DEFAULT 'farmer',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Greenhouses
CREATE TABLE IF NOT EXISTS greenhouses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    location TEXT,
    area_sqm NUMERIC(8, 2) DEFAULT 120.00,
    primary_crop TEXT NOT NULL DEFAULT 'Tomato',
    soil_moisture_threshold NUMERIC(5, 2) NOT NULL DEFAULT 35.0,
    target_soil_moisture NUMERIC(5, 2) NOT NULL DEFAULT 55.0,
    auto_irrigation_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    baseline_daily_liters NUMERIC(8, 2) NOT NULL DEFAULT 220.0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Devices (ESP32 Units)
CREATE TABLE IF NOT EXISTS devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    greenhouse_id UUID REFERENCES greenhouses(id) ON DELETE SET NULL,
    device_id TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL DEFAULT 'Main Greenhouse Controller',
    firmware_version TEXT NOT NULL DEFAULT '1.0.0',
    ip_address TEXT,
    connection_status TEXT NOT NULL DEFAULT 'disconnected', -- connected | disconnected | error
    last_heartbeat TIMESTAMPTZ,
    pump_status TEXT NOT NULL DEFAULT 'OFF',   -- ON | OFF
    fan_status TEXT NOT NULL DEFAULT 'OFF',    -- ON | OFF
    misting_status TEXT NOT NULL DEFAULT 'OFF',-- ON | OFF
    auto_mode BOOLEAN NOT NULL DEFAULT TRUE,
    pump_started_at TIMESTAMPTZ,
    last_irrigation_ended_at TIMESTAMPTZ,
    emergency_stop BOOLEAN NOT NULL DEFAULT FALSE,
    sensor_health JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Sensor Readings (Real Hardware vs Demo Tagged)
CREATE TABLE IF NOT EXISTS sensor_readings (
    id BIGSERIAL PRIMARY KEY,
    device_id TEXT NOT NULL,
    greenhouse_id UUID REFERENCES greenhouses(id) ON DELETE SET NULL,
    temperature NUMERIC(5, 2) NOT NULL,
    humidity NUMERIC(5, 2) NOT NULL,
    soil_moisture NUMERIC(5, 2) NOT NULL,
    light_intensity NUMERIC(8, 2) NOT NULL,
    water_level NUMERIC(5, 2) NOT NULL,
    plant_health NUMERIC(5, 2) NOT NULL DEFAULT 90.0,
    data_source TEXT NOT NULL DEFAULT 'hardware', -- hardware | demo
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sensor_readings_device_time
    ON sensor_readings (device_id, recorded_at DESC);

-- 5. Irrigation History
CREATE TABLE IF NOT EXISTS irrigation_history (
    id BIGSERIAL PRIMARY KEY,
    device_id TEXT NOT NULL,
    greenhouse_id UUID REFERENCES greenhouses(id) ON DELETE SET NULL,
    trigger_type TEXT NOT NULL, -- automatic | manual | voice_ai | emergency_stop
    action TEXT NOT NULL,       -- started | stopped | blocked
    soil_moisture_before NUMERIC(5, 2),
    soil_moisture_after NUMERIC(5, 2),
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    water_liters_used NUMERIC(8, 2) NOT NULL DEFAULT 0.0,
    safety_note TEXT,
    data_source TEXT NOT NULL DEFAULT 'hardware', -- hardware | demo
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Crop Details
CREATE TABLE IF NOT EXISTS crop_details (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    scientific_name TEXT,
    growth_stage TEXT NOT NULL DEFAULT 'Vegetative',
    ideal_temp_min NUMERIC(4, 1) NOT NULL,
    ideal_temp_max NUMERIC(4, 1) NOT NULL,
    ideal_humidity_min NUMERIC(4, 1) NOT NULL,
    ideal_humidity_max NUMERIC(4, 1) NOT NULL,
    ideal_soil_moisture_min NUMERIC(4, 1) NOT NULL,
    ideal_soil_moisture_max NUMERIC(4, 1) NOT NULL,
    irrigation_guidance TEXT NOT NULL,
    care_guidance TEXT NOT NULL,
    is_custom BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Plant Diagnoses (AI Plant Doctor)
CREATE TABLE IF NOT EXISTS plant_diagnoses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    crop_name TEXT NOT NULL,
    image_filename TEXT,
    disease_name TEXT NOT NULL,
    confidence NUMERIC(5, 2),
    severity TEXT NOT NULL DEFAULT 'moderate', -- healthy | low | moderate | high | unavailable
    symptoms JSONB NOT NULL DEFAULT '[]'::jsonb,
    treatments JSONB NOT NULL DEFAULT '[]'::jsonb,
    preventive_measures JSONB NOT NULL DEFAULT '[]'::jsonb,
    analysis_mode TEXT NOT NULL DEFAULT 'demo', -- ai_live | demo | unavailable
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Alerts
CREATE TABLE IF NOT EXISTS alerts (
    id BIGSERIAL PRIMARY KEY,
    device_id TEXT NOT NULL,
    alert_type TEXT NOT NULL, -- low_soil_moisture | high_temperature | low_humidity | water_tank_empty | esp32_disconnected | sensor_failure | pump_overrun
    severity TEXT NOT NULL,   -- info | warning | critical
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
    data_source TEXT NOT NULL DEFAULT 'hardware',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_alerts_created_at ON alerts (created_at DESC);

-- 9. Voice Assistant Conversations
CREATE TABLE IF NOT EXISTS voice_conversations (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    language_code TEXT NOT NULL DEFAULT 'en',
    user_message TEXT NOT NULL,
    assistant_reply TEXT NOT NULL,
    detected_intent TEXT,
    action_required_confirmation BOOLEAN NOT NULL DEFAULT FALSE,
    action_executed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Device Commands (ESP32 Command Queue)
CREATE TABLE IF NOT EXISTS device_commands (
    id BIGSERIAL PRIMARY KEY,
    device_id TEXT NOT NULL,
    command_type TEXT NOT NULL, -- pump_on | pump_off | fan_on | fan_off | mist_on | mist_off | emergency_stop
    issued_by TEXT NOT NULL DEFAULT 'system', -- system | user | voice_ai | automation
    status TEXT NOT NULL DEFAULT 'pending',   -- pending | acknowledged | executed | rejected
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    acknowledged_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_device_commands_device_status
    ON device_commands (device_id, status, created_at ASC);

-- 11. Password Reset Tokens (Time-Limited OTP & Token Hashes)
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    otp_hash TEXT NOT NULL,
    token_hash TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_password_reset_email ON password_reset_tokens (email, used, expires_at DESC);
