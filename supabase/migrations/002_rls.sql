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
