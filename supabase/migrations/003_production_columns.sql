-- =============================================================================
-- Migration: 003_production_columns.sql
-- KishnaxAI — P1 schema additions: KYC, BYOC, DPDP, legal-hold, CDR vault
-- Run AFTER 001_schema.sql and 002_rls.sql
-- =============================================================================

-- Ensure users table exists and drop any legacy auth.users FK on tenants.owner_id
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT,
  name          TEXT,
  role          TEXT NOT NULL DEFAULT 'owner',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users_service_only" ON users;
CREATE POLICY "users_service_only" ON users USING (id = auth.uid());

DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tenants_owner_id_fkey'
  ) THEN
    ALTER TABLE tenants DROP CONSTRAINT tenants_owner_id_fkey;
  END IF;
END $$;

-- ---- Alias: business_name -> name (001 uses both names) ---------------------
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='tenants' AND column_name='business_name'
  ) THEN
    ALTER TABLE tenants ADD COLUMN business_name TEXT;
    UPDATE tenants SET business_name = name WHERE business_name IS NULL;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='tenants' AND column_name='business_hours'
  ) THEN
    ALTER TABLE tenants ADD COLUMN business_hours TEXT;
    UPDATE tenants SET business_hours = hours WHERE business_hours IS NULL;
  END IF;
END $$;

-- ---- Tenants: missing runtime & KYC columns ---------------------------------
ALTER TABLE tenants
  ADD COLUMN IF NOT EXISTS subscription_status     TEXT    NOT NULL DEFAULT 'active',  -- active|cancelled|past_due
  ADD COLUMN IF NOT EXISTS billing_cycle           TEXT    NOT NULL DEFAULT 'monthly', -- monthly|annual
  ADD COLUMN IF NOT EXISTS carrier_balance         NUMERIC          DEFAULT 0,
  ADD COLUMN IF NOT EXISTS overage_enabled         BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS call_recording          INTEGER NOT NULL DEFAULT 1,  -- 1=record, 0=transcript-only
  ADD COLUMN IF NOT EXISTS recording_retention_days INTEGER NOT NULL DEFAULT 90,

  -- VoiceLink provisioning
  ADD COLUMN IF NOT EXISTS voicelink_client_id     TEXT,
  ADD COLUMN IF NOT EXISTS voicelink_did_id        TEXT,
  ADD COLUMN IF NOT EXISTS voicelink_bot_id        TEXT,
  ADD COLUMN IF NOT EXISTS voicelink_channel_count INTEGER          DEFAULT 1,
  ADD COLUMN IF NOT EXISTS public_business_number  TEXT,  -- non-DID customer-facing number if BYOC
  ADD COLUMN IF NOT EXISTS byoc_carrier            TEXT,  -- 'airtel'|'jio'|'vi'|'bsnl'

  -- KYC Gate 2
  ADD COLUMN IF NOT EXISTS kyc_status              TEXT    NOT NULL DEFAULT 'pending',  -- pending|submitted|approved|rejected
  ADD COLUMN IF NOT EXISTS kyc_pan                 TEXT,
  ADD COLUMN IF NOT EXISTS kyc_aadhaar_ref         TEXT,
  ADD COLUMN IF NOT EXISTS kyc_aadhaar_otp_verified BOOLEAN         DEFAULT false,
  ADD COLUMN IF NOT EXISTS kyc_business_proof_type TEXT,
  ADD COLUMN IF NOT EXISTS kyc_business_proof_id   TEXT,
  ADD COLUMN IF NOT EXISTS kyc_website_url         TEXT,
  ADD COLUMN IF NOT EXISTS kyc_gbp_url             TEXT,
  ADD COLUMN IF NOT EXISTS kyc_privacy_policy_url  TEXT,
  ADD COLUMN IF NOT EXISTS kyc_submitted_at        TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS kyc_reviewed_at         TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS kyc_reviewer_id         UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS kyc_reject_reason       TEXT,

  -- AUP / Click-wrap
  ADD COLUMN IF NOT EXISTS accepted_aup_at         TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS accepted_aup_ip         TEXT,

  -- BFSI
  ADD COLUMN IF NOT EXISTS is_bfsi                 BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS bfsi_160_verified       BOOLEAN NOT NULL DEFAULT false,

  -- Admin test sandbox
  ADD COLUMN IF NOT EXISTS internal_test_sandbox   BOOLEAN NOT NULL DEFAULT false,

  -- Multilingual voice config
  ADD COLUMN IF NOT EXISTS speech_pace             TEXT             DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS interruption_sensitivity TEXT            DEFAULT 'medium',
  ADD COLUMN IF NOT EXISTS multilingual_mode       TEXT             DEFAULT 'auto',
  ADD COLUMN IF NOT EXISTS hindi_model             TEXT,
  ADD COLUMN IF NOT EXISTS english_model           TEXT,
  ADD COLUMN IF NOT EXISTS regional_model          TEXT,
  ADD COLUMN IF NOT EXISTS code_switch_sensitivity TEXT             DEFAULT 'medium';

-- ---- Calls: DPDP + legal hold columns ---------------------------------------
ALTER TABLE calls
  ADD COLUMN IF NOT EXISTS dpdp_consent_at   TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS legal_hold        BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_audio_at  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS recording_key     TEXT,       -- S3/R2 object key (after archival)
  ADD COLUMN IF NOT EXISTS voicelink_call_id TEXT,
  ADD COLUMN IF NOT EXISTS language          TEXT,       -- detected: hindi|english|hinglish
  ADD COLUMN IF NOT EXISTS missed           BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS caller_name      TEXT;

-- ---- Invoices: Razorpay fields ----------------------------------------------
ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS razorpay_order_id   TEXT,
  ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS billing_cycle       TEXT DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS gst_applied         BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS topup_minutes       INTEGER DEFAULT 0;

-- ---- New tables: deletion requests, erasure audit, demo bookings ------------
CREATE TABLE IF NOT EXISTS deletion_requests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  call_id         UUID NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
  requested_by    UUID REFERENCES users(id),
  status          TEXT NOT NULL DEFAULT 'pending',  -- pending|approved|rejected
  reject_reason   TEXT,
  reviewed_by     UUID REFERENCES users(id),
  requested_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_del_req_tenant ON deletion_requests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_del_req_status ON deletion_requests(status);

CREATE TABLE IF NOT EXISTS erasure_audit (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID REFERENCES tenants(id) ON DELETE SET NULL,
  call_id         UUID,  -- not FK so the record survives call row deletion
  deletion_request_id UUID REFERENCES deletion_requests(id) ON DELETE SET NULL,
  action          TEXT NOT NULL,  -- 'audio_deleted'|'transcript_scrubbed'|'pii_scrubbed'
  performed_by    UUID REFERENCES users(id),
  s3_key          TEXT,
  note            TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS demo_bookings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT,
  email           TEXT,
  phone           TEXT,
  business_type   TEXT,
  preferred_slot  TEXT,
  source_page     TEXT DEFAULT '/demo',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---- Canonical vector RPC (match_knowledge_chunks) -------------------------
-- Drops old match_knowledge if it exists and replaces/ensures match_knowledge_chunks
DROP FUNCTION IF EXISTS match_knowledge(UUID, vector, int);
CREATE OR REPLACE FUNCTION match_knowledge_chunks(
  query_embedding   VECTOR(1536),
  match_tenant_id   UUID,
  match_count       INT DEFAULT 5
) RETURNS TABLE (id UUID, content TEXT, source_file TEXT, similarity FLOAT)
LANGUAGE sql STABLE AS $$
  SELECT k.id, k.content, k.source_file,
         1 - (k.embedding <=> query_embedding) AS similarity
  FROM knowledge_chunks k
  WHERE k.tenant_id = match_tenant_id
  ORDER BY k.embedding <=> query_embedding
  LIMIT match_count;
$$;

-- ---- RLS for new tables -----------------------------------------------------
ALTER TABLE deletion_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE erasure_audit     ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_bookings     ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_isolation" ON deletion_requests;
CREATE POLICY "tenant_isolation" ON deletion_requests
  USING (tenant_id IN (SELECT id FROM tenants WHERE owner_id = auth.uid()));

-- erasure_audit: admin-only via service key; block direct client access
DROP POLICY IF EXISTS "admin_only" ON erasure_audit;
CREATE POLICY "admin_only" ON erasure_audit USING (false);

-- demo_bookings: insert-only for anon, no select
DROP POLICY IF EXISTS "insert_only" ON demo_bookings;
CREATE POLICY "insert_only" ON demo_bookings FOR INSERT WITH CHECK (true);
