---
name: competitor-pricing-research
description: Autonomous browser audit skill for extracting live SaaS/telephony pricing, service tiers, hidden add-on costs, and creating strategic market comparison matrices.
---

# Competitor Pricing & Market Intelligence Skill

## Capabilities
1. Multi-Page Google Search crawling up to 10+ pages using headless Chrome DevTools.
2. Structured link and snippet extraction using in-page DOM execution.
3. Automated navigation to target pricing tables, modal dialog dismissal, and DOM text inspection.
4. Identification of hidden fees (setup costs, pulse rates, user limits, quarterly lock-ins, pass-through charges).
5. Generation of interactive comparison matrices and financial models.

## Standard Execution Workflow
- Step 1: Query Google Search with domain-specific modifiers (`site:`, `pricing`, `plans`, `india`).
- Step 2: Extract top 30-50 competitor URLs using `document.querySelectorAll`.
- Step 3: Visit each pricing URL, capture raw tier text, add-ons, and contract conditions.
- Step 4: Normalize currencies to live exchange rates ($1 = ₹94).
- Step 5: Output normalized comparison tables and calculate profit margins.
