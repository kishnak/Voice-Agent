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
