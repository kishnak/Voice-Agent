# Mandatory Clauses & Outbound Governance Playbook (FOR FUTURE USE ONLY — DO NOT ENABLE OUTBOUND YET)

> **Status:** Inbound-Only Mode Active. This document archives our outbound legal, financial, and TRAI/DoT technical requirements from the **Elision Technologies (VoiceLink) Service Usage Agreement** (dated 24 Nov 2026) for future reference whenever outbound calling is enabled.

---

## Part 1: Inbound-Only Decision, Cash Flow Lock-in & Data Retention Conflict

### 1. The "No Outbound for Now" Decision — Why This Is a Game-Changer

Choosing to launch **strictly as an Inbound AI Receptionist** eliminates **85% of legal risk, regulatory friction, and operational headaches**:

1. **Zero Spam / UCC (Unsolicited Commercial Communication) Liability**:
   * All strict TRAI regulations, DND (Do Not Disturb) fines, and the 24-hour consent proof burden apply almost exclusively to **cold outbound calls**.
   * When a customer calls a clinic, salon, or business, **they initiated the call**. There is zero question of "spamming" or unconsented calling.
2. **True 24x7 Freedom (No 9 AM – 9 PM Restriction)**:
   * The contract's *"Calling hours: 9 AM to 9 PM only"* rule is a TRAI restriction specifically created for outbound telemarketing.
   * **Inbound reception can run 24 hours a day, 7 days a week, 365 days a year.** If a dental patient calls at 11:30 PM with an emergency toothache, the AI can answer, assist, and book them without violating outbound calling hours.
3. **DND Registry Is Irrelevant**:
   * DND filters only block outgoing promotional calls to registered numbers. An inbound caller who has DND enabled on their phone can call an AI receptionist freely.

---

### 2. Explanation: The "Cash Flow Lock-in" (10 Channels × 6-Month Commitment)

#### What the Contract Actually States:
* **Clause 6 (Page 3)**: *"Client agrees to maintain a minimum initiation of 10 channels for outbound calling services, as a part of this Agreement."*
* **Page 5, Section 4 & 5**:
  * Minimum commitment: **6 months**.
  * Billing: **Quarterly advance payment** (pay 3 months upfront).
  * Minimum balance top-up: **₹10,000**.
  * All payments: **Strictly non-refundable**.

#### The Financial Math:
If VoiceLink charges **₹999 / channel / month**:
* **10 Channels** = ₹9,990 / month (+ 18% GST = **~₹11,788 / month**).
* **Quarterly Advance (3 months upfront)** = ₹11,788 × 3 = **~₹35,364 cash outlay on Day 1**.
* **6-Month Minimum Commitment** = **~₹70,729 total committed liability**.
* Even if in Month 1 or 2 you only have 2 active paying clinics using 2 concurrent lines, **you still pay for all 10 channels**.

#### Action to Negotiate for Inbound-Only:
Notice the exact wording in Clause 6 of the agreement:
> *"Client agrees to maintain a minimum initiation of 10 channels for **outbound calling services**..."*

Since outbound is not enabled yet, clarify via email/WhatsApp with Elision (Mehul Shah) to confirm initial setup is configured for smaller **Inbound concurrent lines** (e.g., 2–4 channels to start) rather than 10 outbound channels.

---

### 3. Explanation: 30-Day Deletion vs. 2-Year Regulatory Obligation

#### The Dangerous Contradiction:
1. **What VoiceLink Does (Page 6, Section 7)**:
   * *"Call Recording if opted will be stored on cloud for 1 month only... Call logs & all reports will remain for 1 month on VoiceLink cloud. All server data permanently deleted after backup period."*
2. **What the Law & Your Agreement Require (Page 6, Schedule 3, Clause 1.10)**:
   * *"The CUSTOMER shall maintain accurate and auditable subscriber consent and call records for a minimum of two (2) years and shall provide such records to the Service Provider, TRAI, or DoT upon request."*
   * Under DoT guidelines, Call Detail Records (CDRs) and call logs must be preserved for **2 years (730 days)** for police investigations, billing disputes, or regulatory audits.

#### The Risk If You Don't Store It:
If a dispute or regulatory request happens 4+ months after a call, VoiceLink will cite Page 6 Section 7 (30-day cloud purge) and Clause 1.10 (Customer's 2-year obligation), leaving the Customer (`kishna Kushwaha`) legally liable for missing audit trails.

#### Technical Solution:
* Use VoiceLink's FTP recording push or our post-call pipeline (`pipeline/backend/post_call.py`) to stream audio to **Cloudflare R2** (India/APAC or zero-egress bucket, ~$0.015/GB/mo) and store CDRs/transcripts/consent proofs in **Supabase PostgreSQL** with a **730-day retention policy**.

---

### Summary: Outbound vs. Inbound Comparison

| Area | Outbound Reality | Inbound Reality |
|---|---|---|
| **Spam / DND Risks** | Extremely High (TRAI penalties) | **Zero (Callers dial in voluntarily)** |
| **Calling Hours** | Restricted strictly to 9 AM – 9 PM | **24x7 Round-the-clock availability** |
| **24-Hour Complaint SLA** | Constant threat of rogue leads | **Not applicable for inbound queries** |
| **Channel Costs** | 10 Channels minimum locked | **Ask VoiceLink for 2–4 Inbound lines** |
| **Data Storage** | Need 2-year consent trail | **Auto-archive inbound calls to Cloudflare R2** |

---

## Part 2: Point-Wise Control Framework When Enabling Outbound Under Govt Rules

If and when outbound calling is launched in the future, implement every point below **before** turning it on for any tenant:

### A. Government & Telecom Rules (TRAI / DoT / DLT)

1. **Strict 160 vs. 140 Number Series Separation (Contract Clause 5 & Schedule 3 §1.3–1.4)**
   * **1600XXXX (160 series):** Use *exclusively* for **transactional & service calls** (e.g., appointment confirmations, clinic follow-ups, service updates). Mandatory for BFSI or Govt clients.
   * **140XXXX (140 series):** Use *only* for **promotional/marketing calls**.
   * **Important:** Current VoiceLink agreement (Clause 1.1 & 2.2) permits **transactional calls only**. Do *not* run promotional campaigns unless the agreement is amended and 140-series lines are provisioned.

2. **DLT Registration & PE–TM Chain Binding (Clause 5)**
   * Require every client business (Principal Entity / PE) using outbound to register on a **Telecom DLT Portal** (Jio, Airtel, Vi, or Tata) using their own PAN/GST.
   * Link the **Principal Entity (Tenant) → Telemarketer (Platform) → Carrier (VoiceLink/Elision)** chain on DLT, and get voice call headers and transactional scripts/templates pre-approved.

3. **Transactional-Only Trigger Rule (Schedule 3 §1.5)**
   * An outbound call is valid *only* if:
     * The subscriber **explicitly registered** online/offline to use the client's service, **OR**
     * The subscriber **previously purchased** a product/service from that client and the call is purely transactional (not a cold sales pitch).

4. **Mandatory Pre-Dial DND Scrubbing (Page 5 §2)**
   * Before initiating any call, screen the number against a **DND / NCPR check**. Even on transactional calls, block dialing if the user previously opted out.

5. **Strict 9:00 AM – 9:00 PM IST Window (Page 5 §2)**
   * TRAI prohibits commercial/automated outbound dialing outside **9:00 AM – 9:00 PM IST**. (For healthcare/BFSI reminders under RBI guidelines, 9:00 AM – 7:00 PM is safer.)

---

### B. Software & Platform Controls (Build Before Enabling Outbound)

6. **Enforce the "4-Point Proof Gate" Before Uploading Leads (Contract Clause 5)**
   * Because VoiceLink gives only **24 hours** to submit 4 proofs for any complaint, block tenants from queuing any outbound number unless their payload includes:
     1. **Written/Digital Consent Proof** (checkbox log, OTP timestamp, or form submission URL).
     2. **Tenant's Website Privacy Policy URL** (checked & stored during onboarding).
     3. **CRM Source Record** (lead name, phone, timestamp, and capture source).
     4. *(Generated automatically on call)* **Full Call Audio Recording**.

7. **Hardcode an Outbound Time & Retry Guardrail**
   * Add a server-side `Asia/Kolkata` timezone check in the outbound queue: automatically reject/defer any outbound call outside **09:05 AM – 08:45 PM IST**.
   * Cap retries (max **2 attempts** for unanswered calls, minimum **4-hour gap**, max **1 outbound call per customer per 24h**) so Airtel/Jio AI spam filters do not tag DIDs as spam.

8. **AI Prompt & Script Moderation Lock**
   * Lock outbound agent prompts (`prompt_builder.py`) to approved transactional workflows. Run an automated classifier/keyword blocker so tenants cannot turn an appointment reminder prompt into a cold-calling or spam pitch.

9. **First-Frame Mandatory AI Disclosure + Instant Opt-Out**
   * Start every outbound call with clear identity + DPDP recording notice.
   * Add an opt-out tool call: if the caller says *"Stop calling"* / *"Remove my number"*, immediately write the number to a global + tenant **DND Suppression Table**.

10. **2-Year Immutable Audit Vault (Schedule 3 §1.10)**
    * Since VoiceLink purges cloud recordings and logs after **30 days** (Page 6 §7), stream every outbound recording to **Cloudflare R2 / AWS S3 (India region)** and retain consent proofs + CDR metadata in Supabase for **730 days (2 years)**.

---

### C. Legal & Business Protection (Protecting Founder Personally)

11. **Move Contract Out of Personal PAN (Clause 7 & 11)**
    * The current contract is signed personally under **`kishna Kushwaha` (PAN: FPPPK1148C)**, meaning **personal liability** for TRAI fines caused by a rogue tenant. Incorporate a **Pvt. Ltd. or LLP** and transfer the VoiceLink agreement to the company entity before launching outbound.

12. **Mandatory Tenant KYC + Back-to-Back Indemnity**
    * Require **Business PAN, GST/Shop Act license, Director KYC**, and a signed **Acceptable Use & TRAI Indemnity Clause** shifting 100% of regulatory fines to the tenant.

13. **Manual Outbound Approval & Compliance Deposit**
    * Keep outbound **OFF by default** for all accounts. Unlock only after manual review of lead-capture consent flows, backed by a refundable **compliance security deposit** + daily volume caps for the first 30 days.

---

### D. Existing Codebase Gaps Noted for Future Outbound

* **Retention Mismatch (`pipeline/backend/retention.py`):** Currently purges `recording_url` at 90 days (`timedelta(days=90)`), while `CompliancePage.jsx` cites 30-day default retention. For outbound under Schedule 3 §1.10, call records and consent proofs **must** be retained for **730 days (2 years)**.
* **Webhook & Outbound Controls (`pipeline/backend/webhooks.py` & `app/server/routes/telephony.js`):** Currently handle inbound webhooks only and lack outbound scheduling, DND checking, and 4-point consent validation.
