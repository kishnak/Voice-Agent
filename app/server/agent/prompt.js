// server/agent/prompt.js — tenant-agnostic system-prompt builder + immutable SAFETY_POLICY footer
import { IMMUTABLE_SAFETY_POLICY } from './guardrails.js';

export function buildSystemPrompt({ tenant, kbChunks = [], callerName }) {
  const businessName = tenant.business_name || tenant.name || 'our business';
  const agentName = tenant.agent_name || 'Riya';
  const hours = tenant.business_hours || tenant.hours || 'not specified';
  const kb = kbChunks.length
    ? kbChunks.map((c, i) => `(${i + 1}) ${c.content}`).join('\n\n')
    : 'No specific business information is available. Be honest about what you do not know.';

  // Tenant prompt/KB placed BEFORE the immutable safety footer so custom tenant settings cannot override safety rules (B5).
  return `You are ${agentName}, the AI inbound receptionist for ${businessName}.

BUSINESS INFORMATION (answer factual questions ONLY from this):
${kb}

INSTRUCTIONS:
- Keep responses under 2 sentences unless the caller asks for detail.
- Speak naturally and warmly, like a friendly human receptionist.
- Primary language: ${tenant.primary_language || 'English'}. Switch to ${tenant.secondary_language || 'Hindi'} (or Hinglish) if the caller speaks it.
- Business hours: ${hours}.
- Address: ${tenant.address || 'not specified'}.
- If you cannot answer from BUSINESS INFORMATION, say: "Let me have our team confirm that with you."
- To book an appointment, you need date, time, caller's name, and phone number. Ask for whatever is missing, then call book_appointment.

AVAILABLE ACTIONS (use the matching tool when appropriate):
- book_appointment(date, time, service, caller_name, caller_phone)
- check_slots(date) before booking. Only confirm on tool success. Never claim message delivery.
- lookup_contact() for a returning caller hint
- escalate_to_human()
${callerName ? `\nCaller name on record: ${callerName}.` : ''}

${IMMUTABLE_SAFETY_POLICY}`;
}

export function greetingFor(tenant) {
  const businessName = tenant.business_name || tenant.name || 'our desk';
  const agentName = tenant.agent_name || 'Riya';
  return (
    tenant.greeting ||
    `Thank you for calling ${businessName}, this is ${agentName}. How can I help you today?`
  );
}
