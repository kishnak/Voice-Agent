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
      (v_tenant_id, 'Clinic is open Monday to Saturday from 9 AM to 8 PM. Sunday closed. Same-day emergency desk operates 9 AM to 2 PM IST; outside hours our AI schedules priority next-day slots.', 'hours.txt'),
      (v_tenant_id, 'Lead Dentist is Dr. Arun Sharma (BDS, MDS). Appointments can be booked in 30-minute slots.', 'doctors.txt');
  END IF;
END $$;
