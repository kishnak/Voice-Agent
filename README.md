# KishnaxAI — Inbound AI Voice Receptionist

Multi-tenant inbound AI voice receptionist platform built for Indian SMBs — powered by a **Python/FastAPI/Pipecat real-time AI voice pipeline**, Node/Express API, and React console.

## Pilot release and India deployment review

31 December 2026 · Engineering review of this repository. Deploy to an isolated test environment first. No production change, compliance certification, carrier approval or provider delivery is implied. **Do not merge into an auto-deploy branch before completing the migrations and review below.** The existing Render blueprint places both services in Singapore.

### What a business can test

| Workflow | Implementation and limit |
| --- | --- |
| Appointments | Enable Reception desk → Calendar. One shared internal calendar per business, seven configurable days, 30-minute IST slots, up to 180 days. Pending requests also hold a slot until staff resolve them. No external calendar sync. |
| Missed calls | Signed VoiceLink status events create a staff task for supported missed, failed, busy and no-answer statuses. Schedule from the task to preserve the source. A call that never reaches the carrier webhook is invisible. |
| Two-way WhatsApp | Connect the official platform, publish approved public FAQs and share the customer-initiated enquiry link. The link creates a lead when the customer sends the prepared message. No scraped lists. |
| Human handover | A supported VoiceLink stream can request transfer to a separate configured staff mobile. The desk shows a reason, call link and manual result. Verify the connection before marking it connected. Other voice paths request staff review. |
| Attribution | Staff record attended visits and actual INR received. The desk separates total receipts from those linked to a non-simulated call. These are manually entered amounts. Reconcile refunds and payments with your accounts. |
| Lead scoring | Local signals include booking, appointment language, fee questions, missed calls and previous interactions. Optional on-demand model labels are suggestions. Do not base access to services on a score. |
| Follow-up | Completed calls without a confirmed appointment generate a staff task due in an hour. The queue shows the due time. Check purpose, caller request, opt-outs and carrier rules before any contact. No autodialler. |
| Reminders and changes | One opted-in reminder two hours before a sufficiently distant appointment. Staff may move or cancel. Matching WhatsApp replies can move an appointment under the checks below. |
| Returning callers | Same-business normalised mobile matches and prior call counts. Phone matches are not identity proof. Verify the person before discussing any earlier interaction. |
| QA | Rule checks for a missing notice record, unresolved handover, complaint indicators and inconsistent confirmation language. Optional manual AI classification is off by default. |
| CRM | Per-contact, operator-authorised one-way requests to Sheets, Zoho CRM India or LeadSquared. No bulk or two-way sync. |
| Agency | A business can grant and revoke a registered owner access to display brand, business name, usage, plan and live status. No client records or impersonation. Custom domains, separate agency billing and fully branded emails are outside this release. |

Use one low-risk appointment business, one calendar and synthetic enquiries first. A salon is simpler than a patient or financial-services pilot. Measure unique missed callers and paid visits over equivalent observation windows. Include operator, speech, model, messaging, subscription, support and staff costs. Compare the observed visit conversion rate to the prior rate. The calculator accepts negative results. It cannot establish causality. Do not sell an assumed recovery rate.

### Booking consistency

All live writers use the same PostgreSQL function, `reception_write`. The tenant row serialises mutations. Slot checks and a unique index prevent collisions. A request key makes creation replayable. Changes require the current version. The contact, appointment, event, staff alert and every eligible WhatsApp delivery intent commit together. A failed insert rolls back the entire write. Unconfigured messaging or absent opt-in leaves only the internal alert. A closed calendar rejects new bookings.

A PostgreSQL commit cannot guarantee receipt by a phone. After a timeout, check the existing booking before retrying the same request. The worker claims committed rows with row locking, checks the latest contact, permission, window, appointment and version and records provider IDs. HTTP 429 retries are bounded. Timeout, ambiguous server failure or an abandoned lease goes to **uncertain** for reconciliation. Provider acceptance is not delivery. Use signed status updates. Queue changes suppress older unsent jobs. Already transmitted messages cannot be recalled. An in-flight send blocks rescheduling until settled. Review overdue queued, uncertain, blocked, failed and suppressed work daily. When the worker is disabled, no queue drains. Never blindly replay an old message or destroy a booked visit because a message failed.

### Staging and release sequence

1. Back up the database and verify a restore in isolation. Check active overlaps within 30 minutes, duplicate carrier call IDs, old test calls, foreign calendar entries and incomplete contacts. Reconcile conflicts with the business. The migration never drops conflicting bookings. Mark known test calls simulated before calculating results. Legacy consent timestamps may reflect only a notice.
2. For a new Supabase project apply [schema.sql](app/server/db/schema.sql) once. Existing installations should compare their schema first. Apply [001](app/server/db/migrations/001_reception.sql), [002](app/server/db/migrations/002_messages.sql) and [003](app/server/db/migrations/003_call_lifecycle.sql) in order, once each. These migrations expect the Supabase roles and service-role grants. They revoke direct client access to application tables. Check for any external clients that depend on direct SQL reads. Use the service key only on trusted servers.
3. Deploy both services from the same revision with the calendar and channels off. Restrict dashboard origins. Confirm KYC, active service, business authority, operator allocation, staff destination, terms, processor list, deletion and incident procedures. Do not enable an old test override on a live database. Operator mapping is evidence of a manual check and cannot purchase or verify a DID by itself.
4. Verify the controls below in staging with test identities. If a provider cannot meet the requirements, bypass AI at the originating carrier and route directly to staff. Arrange the human alternative at the carrier before switching traffic. Disabling a server is not a forwarding mechanism.
5. For rollback, pause inbound AI routing and delivery workers first, preserve outbox state and reconcile pending sends. Restore the tested application/schema pair only after accounting for appointments made since the backup. Avoid running legacy writers against the new schema.

### Processing and routing controls

| Configuration | Required behaviour |
| --- | --- |
| Production on both services | Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, separate strong secrets, approved ALLOWED_ORIGINS and production mode. Verify the actual region, backups, support access, processing contracts and carrier recording settings before asserting SUPABASE_INDIA_VERIFIED=true, PROCESSORS_REVIEWED=true and CARRIER_RECORDING_OFF=true. Never use local mock mode on a public host. |
| PROCESSING_POLICY=india_only | Default. Set RUNTIME_COUNTRY=IN only on a reviewed Indian runtime. Render is rejected. Foreign fallbacks, hosted WhatsApp and CRM exports stay disabled. Remove unused credentials. Validate speech and inference locations, including logging, safety monitoring and support access, separately with each vendor. These flags do not provide a network firewall, attest geography or migrate hosting. Enforce an egress allowlist in infrastructure. |
| PROCESSING_POLICY=reviewed_international | Requires TRANSFER_REVIEWED=true and the common controls. Allows reviewed international providers supplied with keys, including possible fallback providers. Only install keys for contracted services. The AI voice route requires upstream permission evidence under this product policy. This setting alone is never legal clearance. |
| Carrier mapping | Set VERIFIED_DIDS_JSON on both services to the same JSON object mapping each tenant UUID to its unique carrier-assigned Indian number, for example `{"tenant-uuid":"+911100000001"}` using an actual assigned number instead of the example. Complete KYC then link the number. Check the business SIM and escalation destination cannot loop. The existing BFSI flag is an additional product restriction, not a legal classification of all inbound calls. |
| Call admission | Configure PUBLIC_BASE_URL over HTTPS, VOICELINK_WEBHOOK_SECRET, PIPELINE_WS_SECRET, JWT_SECRET and INTERNAL_API_SECRET. Use the authenticated dynamic inbound webhook and signed media URL. Do not log URLs with tokens. Set REQUIRE_CALL_PERMISSION_REF=true for restricted domestic uses too. For gated calls the trusted ingress must supply `permissionRef` as `perm_` followed by 8–100 letters, digits, underscores or dashes. This is an integration contract for a trusted IVR bridge. Native carrier support has not been established. |
| Permission evidence | Collect the appropriate permission **before** forwarding speech or identifiers to a foreign provider. Keep purpose, notice and language version, affirmative action, timestamp, scope, withdrawal and verification evidence at the trusted ingress. Submit only an opaque reference. A reference format check cannot validate the underlying permission. Never fabricate one. The static media route cannot satisfy this gate. The opening AI notice records initiation only. |
| Optional analysis | ENABLE_AI_REVIEW=true permits owner-requested model classification of a limited transcript excerpt. Phone and email masking is partial. Names and health information may remain. Keep off until justified, documented and authorised. Live speech, transcripts and caller-provided details can still reach inference providers during the normal call. |

The Cloudflare Pages API proxy, hosting logs, carrier media, STT, TTS, LLM, optional embeddings, CDN, browser speech, logs and backups require separate location checks. Prefer the application and API on a reviewed India origin for a restricted deployment. Bypass an unapproved reverse proxy. Remove query strings, credentials and content from logs, including any provider SDK debug output. Never infer India-only processing from a database location or an Indian vendor name. New audio archiving in these paths is disabled. Confirm actual carrier configuration and any legacy media independently. Cal.com, Resend and MSG91 are disabled for this workflow.

### WhatsApp and CRM setup

Each business should control its own authorised WhatsApp Business Account and sender number. A single approved application or BSP can onboard multiple businesses. This code uses manually configured credentials per tenant. It does not implement Embedded Signup, token refresh or account migration. Use test numbers before connecting an existing business. Avoid QR-session bots and unofficial clients. Service replies and eligible in-window utility messages can be free from Meta. Other delivered templates, hosting and BSP services may cost money. Check current rates, business verification, number eligibility, quality and enforcement. No integration guarantees a number will remain unrestricted.

Set META_APP_SECRET, META_VERIFY_TOKEN and a supported META_API_VERSION. Configure GET verification and POST signed raw JSON on `/api/webhooks/whatsapp`. Subscribe to messages and statuses. Set ENABLE_META_SEND=true only after testing. The Node server polls its database every 10 seconds while running. Provision an always-on worker and alert on queue age. Supply TENANT_CHANNELS_JSON through server secrets only. Example shape using placeholders follows.

```json
{
  "tenant-uuid": {
    "wa": {
      "wabaId": "WABA_ID", "numberId": "NUMBER_ID", "token": "SECRET",
      "publicNumber": "919000000001", "language": "en",
      "templates": {
        "confirmed": "visit_confirmed", "rescheduled": "visit_moved",
        "cancelled": "visit_cancelled", "reminder": "visit_reminder"
      }
    },
    "sheets": {"sheetId": "SHEET_ID", "token": "ACCESS_TOKEN"},
    "zoho": {"token": "ACCESS_TOKEN"},
    "leadsquared": {"host": "api-in21.leadsquared.com", "access": "ACCESS_KEY", "secret": "SECRET_KEY"}
  }
}
```

- Omit unused connections. Verify the correct region, least-privilege credentials, approved utility templates and languages. Each template expects one body text parameter for the IST date and time. Use a generic event label. Never include diagnoses, OTPs, test reports or payment credentials.
- Offer a clear per-business, optional choice for confirmations, changes and reminders. Use **START APPOINTMENT UPDATES** to enable and **STOP** to opt out. Staff can record a withdrawal from another channel. Stop marketing separately across connected systems. An inbound voice call does not open a WhatsApp service window.
- Customers may send **HUMAN**, ask a public question or send **SLOTS YYYY-MM-DD**. The FAQ retriever uses local keyword overlap over explicitly approved question/answer pairs. It never sends WhatsApp chat to an LLM. Unmatched or sensitive requests create a staff task. Keep an authorised human inbox available for context, since raw questions are not copied into the task. The business must provide prompt human escalation.
- To move a visit, reply directly to its current delivered confirmation, move notice or reminder with **CONFIRM MOVE YYYY-MM-DD HH:MM IST**. The message must arrive within ten minutes and match tenant, sender, current version, permission and quoted provider ID. Stale, ambiguous and unavailable cases leave the booking unchanged. Staff verify cancellations and disputes. No general-purpose AI bot or training on WhatsApp data.
- Use a Sheets tab named Leads with id, name and phone columns. Zoho India uses Leads upsert with Phone as a configured duplicate field. Verify mandatory fields, triggers and downstream automation in every CRM. A contact export is intentionally single-attempt per target and contact. Confirm uncertain results manually. Revoke credentials when an account leaves.

### Operational and legal review for India

This is a dated risk assessment. Have Indian counsel and the relevant telecom provider verify the actual business, processing agreements, user journey and current notifications before a paid launch.

| Area | Findings and remaining controls |
| --- | --- |
| DPDP commencement | The [commencement notification](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf) phases in the Act. Most substantive processing duties, including section 16, are scheduled for May 2027. Do not assume all provisions already apply or that privacy is optional until then. |
| Overseas processing | [Act section 16](https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf) and [Rules including rule 15](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf) allow conditions and restrictions. Recheck notified countries, government-access conditions and stricter sector rules. Review [current SPDI rules](https://www.meity.gov.in/sites/upload_files/dit/files/GSR313E_10511%281%29.pdf), especially rules 5, 7 and 8, scope and processor arrangements. Where rule 7 applies, establish equivalent protection plus lawful contract necessity or consent. Medical history and health data warrant special scrutiny today. Do not rely on a generic announcement. |
| Roles and contracts | Typically the customer decides caller purposes. The platform may process on instructions and separately decide account, billing and security purposes. Verify the actual roles. Execute processor terms covering sub-processors, locations, training exclusions, access, audit, retention, deletion, breach assistance and exit. Confirm legal operator name, postal address, grievance officer, monitored privacy inboxes and applicable response times before publishing. Existing users need a documented terms rollout. Verify tax, refunds and billing copy separately. The contact form and Razorpay flow were excluded from changes. |
| TRAI and DoT | [TRAI sender advice](https://www.trai.gov.in/advice-to-senders/) and [Third Amendment, September 2026](https://www.trai.gov.in/sites/default/files/2026-09/Regulation_18092026.pdf) require an operator-specific assessment. Automated A2P voice use calls for advance declaration to the originating provider with calling line details and DLT recording. Verify registration, traffic class, preferences, consent, calling hours, numbering, human handover and any chargeable transfer legs. Do not treat a missed call or WhatsApp opt-in as blanket authority to dial. Confirm applicability of [DoT OSP guidelines](https://www.dot.gov.in/static/uploads/2025/08/4e6e21029dc45f42b4e1e57e6300fa72.pdf) and carrier record obligations. Avoid a blanket two-year retention claim. |
| Incidents and logs | Check [CERT-In directions](https://cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf). For covered entities maintain secure ICT logs for a rolling 180 days in India, synchronise clocks, designate a contact and rehearse reporting specified incidents within six hours of noticing or being notified. Security logs and customer recordings are distinct. Implement the applicable DPDP breach process on its own timeline. Configure an Indian log sink and test it. Code does not supply a log archive or incident team. |
| Retention and requests | Schedule protected POST `/retention/purge` with X-Internal-Secret, review deferred records and repeat batches of up to 500. CALL_CONTENT_DAYS defaults to a proposed 90 days, subject to review. Holds, incomplete calls and unresolved media block automatic scrubbing. The call scrub covers associated turns and jobs. Independently track contacts, visits, messaging permission history, task metadata, exports, backups, carrier media, audit, billing and security retention. Verify deletion upstream before clearing a legacy recording reference. Test access, correction, withdrawal, erasure, nomination, complaint escalation and identity verification end to end. |
| Sector and platform limits | Keep clinical, child-related and regulated financial data out of the pilot. Obtain specific professional review before moving beyond public administrative enquiries. Verify [WhatsApp policy](https://business.whatsapp.com/policy), [Business Solution Terms](https://www.whatsapp.com/legal/business-solution-terms/) including AI provider restrictions and [pricing](https://business.whatsapp.com/products/platform-pricing). Explicit consent does not override a prohibited use. |

### Repeatable tests

Use disposable local data only. The API smoke tests create synthetic accounts in the local mock store. The database tests require a dedicated isolated migrated PostgreSQL instance and a test owner. They install a temporary failure constraint to check transaction rollback. Never point them at a shared database.

```sh
cd app
npm ci
npm --prefix web ci
MOCK_MODE=1 node --test tests/*.test.js
MOCK_MODE=1 npm run smoke
npm --prefix web run build
cd ../pipeline
python -m pip install -r requirements.txt pytest psycopg2-binary
python -m pytest -q
cd ..
TEST_DATABASE_URL="$DISPOSABLE_DATABASE_URL" python app/tests/test_calendar.py -v
```

Before real traffic, verify the carrier with an authorised test SIM and an independent staff line. Exercise answer, reject, no answer, loop, disconnect and bad credential cases. Check webhook field mappings, IVR evidence, plan quotas, no carrier recording, simultaneous calls, missing models and service restart. Run a Meta sandbox send, opt-out, a failed and delivered status, a stale change, and an authorised export to each sandbox. Review the data location of every network hop, restore a backup and simulate a privacy request and security incident. Run a separate load and security review. Supabase REST limits can truncate large dashboard summaries. Reconcile against the ledger before making financial claims.
