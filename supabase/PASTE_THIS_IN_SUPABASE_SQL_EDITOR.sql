-- =============================================================================
-- KISHNAXAI — COMPLETE ONE-CLICK SUPABASE SQL SETUP
-- Paste this entire file into Supabase Dashboard -> SQL Editor -> New query -> Run
-- Project URL: https://isxfgbwotfgoenpreozj.supabase.co
-- Safe to re-run (all CREATE/ALTER/POLICY/SEED statements are idempotent).
-- =============================================================================

-- =============================================================================
-- Migration: 001_schema.sql
-- Voice Agent SaaS — Multi-tenant schema with pgvector & DPDP compliance
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Users (Express app owners & platform admins — mirrors server/db/schema.sql)
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT,
  name          TEXT,
  role          TEXT NOT NULL DEFAULT 'owner', -- 'owner' | 'admin'
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tenants (one row per business)
CREATE TABLE IF NOT EXISTS tenants (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                     TEXT NOT NULL,
  slug                     TEXT UNIQUE NOT NULL,
  owner_id                 UUID REFERENCES users(id) ON DELETE CASCADE,
  business_name            TEXT,
  business_type            TEXT,
  address                  TEXT,
  hours                    TEXT,
  agent_name               TEXT DEFAULT 'Riya',
  voice                    TEXT DEFAULT 'sarvam_bulbul_v2',
  primary_language         TEXT DEFAULT 'English',
  secondary_language       TEXT DEFAULT 'Hindi',
  greeting                 TEXT,
  business_hours           TEXT DEFAULT '9am-8pm Monday-Saturday',
  phone_number             TEXT,
  sip_uri                  TEXT,
  escalation_number        TEXT,
  plan                     TEXT DEFAULT 'starter', -- 'starter'|'growth'|'agency'
  minutes_used             NUMERIC DEFAULT 0,
  minutes_limit            INTEGER DEFAULT 300,
  recording_retention_days INTEGER DEFAULT 90,
  is_live                  BOOLEAN DEFAULT false,
  created_at               TIMESTAMPTZ DEFAULT now()
);

-- Knowledge base chunks (RAG per tenant)
CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID REFERENCES tenants(id) ON DELETE CASCADE,
  content     TEXT NOT NULL,
  embedding   VECTOR(1536),
  source_file TEXT,
  created_at  TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_kc_tenant ON knowledge_chunks(tenant_id);
CREATE INDEX IF NOT EXISTS idx_kc_embedding ON knowledge_chunks USING ivfflat (embedding vector_cosine_ops);

-- Calls (every call logged)
CREATE TABLE IF NOT EXISTS calls (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID REFERENCES tenants(id) ON DELETE CASCADE,
  caller_number   TEXT,
  started_at      TIMESTAMPTZ,
  ended_at        TIMESTAMPTZ,
  duration_sec    INTEGER DEFAULT 0,
  language        TEXT, -- detected language ('hindi'|'english'|'hinglish')
  recording_url   TEXT, -- Cloudflare R2 URL
  transcript      TEXT,
  summary         TEXT, -- Groq-generated 3-bullet summary
  sentiment       TEXT, -- 'positive'|'neutral'|'negative'
  resolved        BOOLEAN DEFAULT false,
  escalated       BOOLEAN DEFAULT false,
  missed          BOOLEAN DEFAULT false,
  status          TEXT DEFAULT 'in-progress',
  created_at      TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_calls_tenant ON calls(tenant_id);

-- Messages (turn-by-turn conversation messages)
CREATE TABLE IF NOT EXISTS messages (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  call_id    UUID REFERENCES calls(id) ON DELETE CASCADE,
  tenant_id  UUID REFERENCES tenants(id) ON DELETE CASCADE,
  role       TEXT NOT NULL,
  content    TEXT,
  tool_name  TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_messages_call ON messages(call_id);

-- Contacts (CRM per tenant)
CREATE TABLE IF NOT EXISTS contacts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID REFERENCES tenants(id) ON DELETE CASCADE,
  phone       TEXT NOT NULL,
  name        TEXT,
  email       TEXT,
  notes       TEXT,
  last_called TIMESTAMPTZ,
  created_at  TIMESTAMPTZ DEFAULT now(),
  UNIQUE(tenant_id, phone)
);
CREATE INDEX IF NOT EXISTS idx_contacts_tenant ON contacts(tenant_id);

-- Appointments (booked via agent)
CREATE TABLE IF NOT EXISTS appointments (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    UUID REFERENCES tenants(id) ON DELETE CASCADE,
  contact_id   UUID REFERENCES contacts(id) ON DELETE SET NULL,
  call_id      UUID REFERENCES calls(id) ON DELETE SET NULL,
  datetime     TIMESTAMPTZ NOT NULL,
  service      TEXT,
  status       TEXT DEFAULT 'confirmed', -- 'confirmed'|'cancelled'|'no-show'
  cal_event_id TEXT,
  created_at   TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_appointments_tenant ON appointments(tenant_id);

-- Usage logs (billing)
CREATE TABLE IF NOT EXISTS usage_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID REFERENCES tenants(id) ON DELETE CASCADE,
  call_id     UUID REFERENCES calls(id) ON DELETE SET NULL,
  minutes     NUMERIC NOT NULL,
  cost_inr    NUMERIC,
  billed_at   TIMESTAMPTZ DEFAULT now(),
  created_at  TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_usage_tenant ON usage_logs(tenant_id);

-- Invoices & activity events (required by Express billing/events routes)
CREATE TABLE IF NOT EXISTS invoices (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  UUID REFERENCES tenants(id) ON DELETE CASCADE,
  plan       TEXT,
  amount_inr NUMERIC,
  period     TEXT,
  status     TEXT DEFAULT 'paid',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS events (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  UUID REFERENCES tenants(id) ON DELETE CASCADE,
  type       TEXT,
  message    TEXT,
  meta       JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_events_tenant ON events(tenant_id);

-- Vector similarity search RPC
CREATE OR REPLACE FUNCTION match_knowledge_chunks(
  query_embedding VECTOR(1536),
  match_tenant_id UUID,
  match_count INT DEFAULT 5
) RETURNS TABLE (id UUID, content TEXT, source_file TEXT, similarity FLOAT)
LANGUAGE sql STABLE AS $$
  SELECT k.id, k.content, k.source_file,
         1 - (k.embedding <=> query_embedding) AS similarity
  FROM knowledge_chunks k
  WHERE k.tenant_id = match_tenant_id
  ORDER BY k.embedding <=> query_embedding
  LIMIT match_count;
$$;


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


-- =============================================================================
-- Migration: 002_rls.sql
-- Voice Agent SaaS — Row Level Security (RLS) Policies
-- =============================================================================

-- Enable RLS on ALL tables
ALTER TABLE users            ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants          ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE calls            ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages         ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts         ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments     ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_logs       ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices         ENABLE ROW LEVEL SECURITY;
ALTER TABLE events           ENABLE ROW LEVEL SECURITY;

-- Users: deny direct anon access (server service_role bypasses RLS)
DROP POLICY IF EXISTS "users_service_only" ON users;
CREATE POLICY "users_service_only" ON users USING (id = auth.uid());

-- Helper: get current user's tenant_id
CREATE OR REPLACE FUNCTION current_tenant_id()
RETURNS UUID AS $$
  SELECT id FROM tenants WHERE owner_id = auth.uid() LIMIT 1;
$$ LANGUAGE SQL SECURITY DEFINER;

-- Tenants: owner can only access their own
DROP POLICY IF EXISTS "own_tenant_only" ON tenants;
CREATE POLICY "own_tenant_only" ON tenants
  USING (owner_id = auth.uid());

-- Knowledge chunks isolation
DROP POLICY IF EXISTS "tenant_isolation" ON knowledge_chunks;
CREATE POLICY "tenant_isolation" ON knowledge_chunks
  USING (tenant_id = current_tenant_id());

-- Calls isolation
DROP POLICY IF EXISTS "tenant_isolation" ON calls;
CREATE POLICY "tenant_isolation" ON calls
  USING (tenant_id = current_tenant_id());

-- Messages isolation
DROP POLICY IF EXISTS "tenant_isolation" ON messages;
CREATE POLICY "tenant_isolation" ON messages
  USING (tenant_id = current_tenant_id());

-- Contacts isolation
DROP POLICY IF EXISTS "tenant_isolation" ON contacts;
CREATE POLICY "tenant_isolation" ON contacts
  USING (tenant_id = current_tenant_id());

-- Appointments isolation
DROP POLICY IF EXISTS "tenant_isolation" ON appointments;
CREATE POLICY "tenant_isolation" ON appointments
  USING (tenant_id = current_tenant_id());

-- Usage logs isolation
DROP POLICY IF EXISTS "tenant_isolation" ON usage_logs;
CREATE POLICY "tenant_isolation" ON usage_logs
  USING (tenant_id = current_tenant_id());

-- Invoices isolation
DROP POLICY IF EXISTS "tenant_isolation" ON invoices;
CREATE POLICY "tenant_isolation" ON invoices
  USING (tenant_id = current_tenant_id());

-- Events isolation
DROP POLICY IF EXISTS "tenant_isolation" ON events;
CREATE POLICY "tenant_isolation" ON events
  USING (tenant_id = current_tenant_id());


-- =============================================================================
-- Seed Data: Platform Admin + VoiceLink Test Tenant (+919429493007)
-- Idempotent even if Sep 30 demo tenant ('apollo-dental') already exists.
-- =============================================================================

INSERT INTO users (id, email, password_hash, name, role) VALUES
  (
    '10000000-0000-0000-0000-000000000001',
    'admin@voiceagent.in',
    'scrypt$a8913f9e6940df4a40c22f89e088e1b7$ccc58c14b3f80812a451ef2e1bb93ab77112212871d2a00f61f73a79cb4e6dcdd5a9ac0a43464cbe2069dc80c46618420923b2c63b6c0c99092a14587ab1eece',
    'Platform Admin',
    'admin'
  ),
  (
    '10000000-0000-0000-0000-000000000002',
    'demo@apollodental.in',
    'scrypt$75612a019d2db73e5939acfa9ed42394$7fad5da012d0835eb0a971e8f4def6a8e15448711644ba166a41d765fedbd3c3c524da6cc7305cfd8c691e3fc867f380526100d81c4bb79867f20cd13cb4fa93',
    'Dr. Meera Nair',
    'owner'
  )
ON CONFLICT (email) DO NOTHING;

DO $$
DECLARE
  v_owner_id  UUID;
  v_tenant_id UUID;
BEGIN
  SELECT id INTO v_owner_id FROM users WHERE email = 'demo@apollodental.in' LIMIT 1;
  SELECT id INTO v_tenant_id FROM tenants WHERE slug = 'apollo-dental' LIMIT 1;

  IF v_tenant_id IS NULL THEN
    v_tenant_id := '00000000-0000-0000-0000-000000000001';
    INSERT INTO tenants (
      id, owner_id, name, slug, business_name, agent_name, voice, primary_language,
      hours, business_hours, phone_number, plan, minutes_limit,
      kyc_status, internal_test_sandbox, overage_enabled, call_recording,
      accepted_aup_at, is_live
    ) VALUES (
      v_tenant_id,
      v_owner_id,
      'Apollo Dental Clinic',
      'apollo-dental',
      'Apollo Dental Clinic',
      'Riya',
      'sarvam_bulbul_v2',
      'English',
      'Mon-Sat, 9:00 AM - 8:00 PM',
      'Mon-Sat, 9:00 AM - 8:00 PM',
      '+919429493007',
      'growth',
      800,
      'approved',
      true,
      true,
      1,
      now(),
      true
    );
  ELSE
    UPDATE tenants SET
      phone_number = COALESCE(NULLIF(phone_number, ''), '+919429493007'),
      business_name = COALESCE(business_name, name),
      business_hours = COALESCE(business_hours, hours),
      kyc_status = 'approved',
      internal_test_sandbox = true,
      overage_enabled = true,
      is_live = true
    WHERE id = v_tenant_id;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM knowledge_chunks WHERE tenant_id = v_tenant_id) THEN
    INSERT INTO knowledge_chunks (tenant_id, content, source_file) VALUES
      (v_tenant_id, 'Apollo Dental Clinic offers dental cleaning (Rs. 1,200), root canal treatment (from Rs. 3,500), laser teeth whitening (Rs. 4,500), and braces/aligners consultation (Rs. 500).', 'pricing-list.txt'),
      (v_tenant_id, 'Clinic is open Monday to Saturday from 9 AM to 8 PM. Sunday closed. Same-day emergency desk assistance available before 2 PM.', 'hours.txt'),
      (v_tenant_id, 'Lead Dentist is Dr. Arun Sharma (BDS, MDS). Appointments can be booked in 30-minute slots.', 'doctors.txt');
  END IF;
END $$;
