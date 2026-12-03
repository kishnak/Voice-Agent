-- =============================================================================
--  Voice Agent SaaS — Supabase / Postgres schema
--  Run in the Supabase SQL editor, then set SUPABASE_URL + SUPABASE_KEY in .env.
--  (With no Supabase configured, the app uses an in-memory store instead.)
--
--  Multi-tenant isolation model:
--   - The server talks to Postgres with the service key and enforces tenant
--     scoping in the app layer (server/middleware/tenant.js). Every domain row
--     carries tenant_id and every query filters by it.
--   - The RLS policies below additionally enforce isolation for any client that
--     talks to Supabase directly using Supabase Auth (auth.uid()).  Keeping both
--     layers is the belt-and-suspenders approach from blueprint Part 13.
-- =============================================================================

create extension if not exists vector;
create extension if not exists pgcrypto;

-- ---- users (owners + platform admins) --------------------------------------
-- If you migrate to Supabase Auth, drop this and reference auth.users instead.
create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text unique not null,
  password_hash text,
  name          text,
  role          text not null default 'owner',   -- 'owner' | 'admin'
  created_at    timestamptz not null default now()
);

-- ---- tenants (one row per business) ----------------------------------------
create table if not exists tenants (
  id                       uuid primary key default gen_random_uuid(),
  owner_id                 uuid references users(id) on delete cascade,
  name                     text not null,
  business_name            text,
  slug                     text unique not null,
  business_type            text,
  address                  text,
  hours                    text,
  business_hours           text,
  agent_name               text default 'Riya',
  voice                    text default 'sarvam_bulbul_v2', -- canonical UI preset (maps server-side to Sarvam bulbul:v3 / priya)
  primary_language         text default 'English',
  secondary_language       text default 'Hindi',
  greeting                 text,
  escalation_number        text,
  phone_number             text,
  sip_uri                  text,
  public_business_number   text,
  byoc_carrier             text,
  plan                     text not null default 'starter',   -- starter | growth | agency
  billing_cycle            text not null default 'monthly',   -- monthly | annual
  subscription_status      text not null default 'active',    -- active | cancelled | past_due
  minutes_used             numeric not null default 0,
  minutes_limit            integer not null default 300,
  carrier_balance          numeric default 0,
  overage_enabled          boolean not null default true,
  call_recording           integer not null default 1,        -- 1=standard, 0=privacy transcript-only
  recording_retention_days integer not null default 90,
  speech_pace              text default '1.0',              -- numeric [0.5-2.0] or 'slow'|'normal'|'fast'
  interruption_sensitivity text default 'medium',
  multilingual_mode        text default 'auto',
  hindi_model              text,
  english_model            text,
  regional_model           text,
  code_switch_sensitivity  text default 'medium',
  voicelink_client_id      text,
  voicelink_did_id         text,
  voicelink_bot_id         text,
  voicelink_channel_count  integer default 1,
  kyc_status               text not null default 'pending',   -- pending | submitted | approved | rejected
  kyc_pan                  text,
  kyc_aadhaar_ref          text,
  kyc_aadhaar_otp_verified boolean default false,
  kyc_business_proof_type  text,
  kyc_business_proof_id    text,
  kyc_website_url          text,
  kyc_gbp_url              text,
  kyc_privacy_policy_url   text,
  kyc_submitted_at         timestamptz,
  kyc_reviewed_at          timestamptz,
  kyc_reviewer_id          uuid references users(id),
  kyc_reject_reason        text,
  accepted_aup_at          timestamptz,
  accepted_aup_ip          text,
  is_bfsi                  boolean not null default false,
  bfsi_160_verified        boolean not null default false,
  internal_test_sandbox    boolean not null default false,
  is_live                  boolean not null default false,
  created_at               timestamptz not null default now()
);
create index if not exists idx_tenants_owner on tenants(owner_id);

-- ---- knowledge_chunks (RAG source, pgvector) -------------------------------
create table if not exists knowledge_chunks (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  content     text not null,
  embedding   vector(1536),
  source_file text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_kc_tenant on knowledge_chunks(tenant_id);
create index if not exists idx_kc_embedding on knowledge_chunks
  using ivfflat (embedding vector_cosine_ops) with (lists = 100);

-- ---- calls -----------------------------------------------------------------
create table if not exists calls (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null references tenants(id) on delete cascade,
  caller_number     text,
  caller_name       text,
  started_at        timestamptz,
  ended_at          timestamptz,
  duration_sec      integer default 0,
  language          text,
  recording_url     text,
  recording_key     text,
  voicelink_call_id text,
  transcript        text,
  summary           text,
  sentiment         text,               -- 'positive' | 'neutral' | 'negative'
  resolved          boolean default false,
  escalated         boolean default false,
  missed            boolean default false,
  dpdp_consent_at   timestamptz,
  legal_hold        boolean not null default false,
  deleted_audio_at  timestamptz,
  status            text default 'in-progress',  -- 'in-progress' | 'completed'
  created_at        timestamptz not null default now()
);
create index if not exists idx_calls_tenant on calls(tenant_id);

-- ---- messages (per-call transcript turns) ----------------------------------
create table if not exists messages (
  id         uuid primary key default gen_random_uuid(),
  call_id    uuid not null references calls(id) on delete cascade,
  tenant_id  uuid not null references tenants(id) on delete cascade,
  role       text not null,          -- 'caller' | 'assistant' | 'tool' | 'system'
  content    text,
  tool_name  text,
  created_at timestamptz not null default now()
);
create index if not exists idx_messages_call on messages(call_id);

-- ---- contacts (CRM) --------------------------------------------------------
create table if not exists contacts (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  phone       text,
  name        text,
  email       text,
  notes       text,
  last_called timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists idx_contacts_tenant on contacts(tenant_id);

-- ---- appointments ----------------------------------------------------------
create table if not exists appointments (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants(id) on delete cascade,
  contact_id   uuid references contacts(id) on delete set null,
  call_id      uuid references calls(id) on delete set null,
  datetime     timestamptz,
  service      text,
  status       text default 'confirmed',   -- confirmed | cancelled | no-show
  cal_event_id text,
  created_at   timestamptz not null default now()
);
create index if not exists idx_appts_tenant on appointments(tenant_id);

-- ---- usage_logs (billing) --------------------------------------------------
create table if not exists usage_logs (
  id        uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  call_id   uuid references calls(id) on delete set null,
  minutes   numeric not null default 0,
  cost_inr  numeric not null default 0,
  billed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists idx_usage_tenant on usage_logs(tenant_id);

-- ---- invoices --------------------------------------------------------------
create table if not exists invoices (
  id                  uuid primary key default gen_random_uuid(),
  tenant_id           uuid not null references tenants(id) on delete cascade,
  plan                text,
  amount_inr          numeric,
  period              text,
  status              text default 'paid',        -- paid | due | failed
  razorpay_order_id   text,
  razorpay_payment_id text unique,
  billing_cycle       text default 'monthly',
  gst_applied         boolean default false,
  topup_minutes       integer default 0,
  created_at          timestamptz not null default now()
);

-- ---- events (activity feed: sms/email/escalation/go-live) ------------------
create table if not exists events (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid references tenants(id) on delete cascade,
  type       text,
  message    text,
  meta       jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_events_tenant on events(tenant_id);

-- ---- deletion_requests & erasure_audit (DPDP + 2-year CDR vault) -----------
create table if not exists deletion_requests (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references tenants(id) on delete cascade,
  call_id       uuid not null references calls(id) on delete cascade,
  requested_by  uuid references users(id),
  status        text not null default 'pending',
  reject_reason text,
  reviewed_by   uuid references users(id),
  requested_at  timestamptz not null default now(),
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists idx_del_req_tenant on deletion_requests(tenant_id);

create table if not exists erasure_audit (
  id                  uuid primary key default gen_random_uuid(),
  tenant_id           uuid references tenants(id) on delete set null,
  call_id             uuid,
  deletion_request_id uuid references deletion_requests(id) on delete set null,
  action              text not null,
  performed_by        uuid references users(id),
  s3_key              text,
  note                text,
  created_at          timestamptz not null default now()
);

create table if not exists demo_bookings (
  id             uuid primary key default gen_random_uuid(),
  name           text,
  email          text,
  phone          text,
  business_type  text,
  preferred_slot text,
  source_page    text default '/demo',
  created_at     timestamptz not null default now()
);

-- ---- Canonical pgvector similarity search RPC (used by rag.js & rag.py) ----
drop function if exists match_knowledge(uuid, vector, int);
create or replace function match_knowledge_chunks(
  query_embedding vector(1536),
  match_tenant_id uuid,
  match_count     int default 5
) returns table (id uuid, content text, source_file text, similarity float)
language sql stable as $$
  select k.id, k.content, k.source_file,
         1 - (k.embedding <=> query_embedding) as similarity
  from knowledge_chunks k
  where k.tenant_id = match_tenant_id
  order by k.embedding <=> query_embedding
  limit match_count;
$$;

-- =============================================================================
--  ROW LEVEL SECURITY — tenant isolation (blueprint Part 13)
--  Applies when clients use Supabase Auth. The server (service key) bypasses
--  RLS and relies on app-layer scoping; keep both.
-- =============================================================================
alter table tenants           enable row level security;
alter table knowledge_chunks  enable row level security;
alter table calls             enable row level security;
alter table messages          enable row level security;
alter table contacts          enable row level security;
alter table appointments      enable row level security;
alter table usage_logs        enable row level security;
alter table invoices          enable row level security;
alter table events            enable row level security;
alter table deletion_requests enable row level security;
alter table erasure_audit     enable row level security;
alter table demo_bookings     enable row level security;

-- Owner sees only their own tenant row.
drop policy if exists tenant_owner on tenants;
create policy tenant_owner on tenants
  using (owner_id = auth.uid());

-- Every domain table: row visible only if its tenant belongs to the caller.
do $$
declare t text;
begin
  foreach t in array array[
    'knowledge_chunks','calls','messages','contacts',
    'appointments','usage_logs','invoices','events','deletion_requests'
  ] loop
    execute format($f$
      drop policy if exists tenant_isolation on %1$s;
      create policy tenant_isolation on %1$s
        using (tenant_id in (select id from tenants where owner_id = auth.uid()));
    $f$, t);
  end loop;
end $$;

drop policy if exists erasure_admin_only on erasure_audit;
create policy erasure_admin_only on erasure_audit using (false);

drop policy if exists demo_bookings_insert on demo_bookings;
create policy demo_bookings_insert on demo_bookings for insert with check (true);
