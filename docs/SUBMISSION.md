# SENTINEL MCP
## Proactive Clinical Deterioration Intelligence
### Hackathon Submission — AGENTS ASSEMBLE: THE HEALTHCARE AI ENDGAME
### Path A: MCP Server

---

## One-Line Pitch

SENTINEL adds AI narrative reasoning to early warning scores — telling clinicians not just *that* a patient is deteriorating, but *why*, in clinical language that cuts through alert fatigue.

---

## The Problem: Alert Fatigue Kills

Hospital early warning systems (NEWS2, MEWS, SOFA) are pure arithmetic: add up numbers, cross a threshold, fire an alert. The false alarm rate in US hospitals is **~90%**. Clinicians learn to ignore these alerts — a phenomenon called *alert fatigue* — and patients die from real deterioration that got lost in the noise.

The deeper problem: rule-based systems are blind to *context*. They don't know that a heart rate of 78 is actually masked by a beta-blocker. They don't know that an SpO2 of 91% is "normal" for this COPD patient — but the *trend* is down 3% in 4 hours with rising respiratory rate. They can't read the nurse's note saying "he just doesn't seem right today."

**Generative AI can reason over all of this simultaneously.** That's the SENTINEL hypothesis.

---

## What SENTINEL Does

SENTINEL is an MCP Server exposing **6 AI-powered clinical tools** that work together in a multi-agent workflow on the Prompt Opinion platform:

### Tool 1: `assess_deterioration_risk`
The core tool. Takes current vital signs + free-text clinical context, computes a standard NEWS2 score, then sends everything to Claude for narrative clinical reasoning. Returns:
- Risk band and score
- **AI narrative**: *"This patient's NEWS2 of 3 understates risk. The bisoprolol is likely masking tachycardia — an occult sepsis presentation in this post-op context is high on the differential. The new confusion and oliguria are the real alarm signals."*
- Suspected syndrome (early_sepsis, respiratory_failure, hemodynamic_instability, neurological_change)
- Silent danger flag
- Urgency classification

**Why GenAI can't be replaced by rules here**: This requires simultaneous reasoning over unstructured text (nurse notes), medication effects, vital sign patterns, and clinical syndrome recognition. No decision tree can do this.

### Tool 2: `generate_clinical_alert`
Converts the risk assessment into a structured **SBAR alert** (Situation-Background-Assessment-Recommendation) tailored to the specific recipient — a rapid response team gets different language than a charge nurse. Reduces communication errors at escalation.

### Tool 3: `analyze_vital_trends`
Takes a time-series of vitals (last 3–8 readings) and characterizes the trajectory in clinical language:
*"Gradual tachycardia with concurrent systolic BP decline over 4 hours — velocity consistent with early distributive shock rather than fluid-responsive hypotension."*
Catches slow-burn deterioration that threshold-based systems miss entirely.

### Tool 4: `suggest_intervention_pathway`
Given a detected syndrome, generates an evidence-based intervention pathway specific to the patient's resources and clinical situation. Includes immediate actions, investigations, medications to hold, and ICU escalation triggers. Always framed as clinician-review suggestions.

### Tool 5: `create_handoff_brief`
Synthesizes vitals, concerns, recent interventions, and pending tasks into a 60-second handoff brief for shift change. Information loss at handoff is one of the top causes of adverse events — this tool directly addresses it.

### Tool 6: `screen_medication_conflicts`
Screens active medications against *current clinical status* — not just drug-drug interactions. Examples:
- Bisoprolol masking septic tachycardia
- NSAIDs worsening AKI in a hemodynamically compromised patient
- Anticoagulants in suspected intracranial bleeding

---

## The AI Factor: What Rules Can't Do

| Task | Traditional CDSS | SENTINEL |
|---|---|---|
| Score vitals | ✅ Arithmetic | ✅ Same, plus context |
| Explain *why* concerning | ❌ | ✅ Narrative reasoning |
| Read nurse notes | ❌ | ✅ NLP + reasoning |
| Detect masked vitals (e.g., beta-blockers) | ❌ | ✅ Medication-aware |
| Characterize trajectory | ❌ Threshold only | ✅ Pattern + velocity |
| Role-specific communication | ❌ | ✅ Audience-adapted SBAR |
| Clinical-status drug screening | ❌ | ✅ Full-picture reasoning |

---

## Potential Impact

- **Alert fatigue**: US hospitals generate ~44 million EHR alerts/year. >90% are dismissed. SENTINEL's narrative explanations give clinicians *reason to act*, not just numbers to ignore.
- **Sepsis**: 270,000 US deaths/year. 80% survivable with early intervention. Every hour of delay in sepsis antibiotics = 7% mortality increase. SENTINEL detects masked presentations.
- **Handoff errors**: 80% of serious medical errors involve miscommunication at transitions of care. The handoff brief tool directly attacks this.
- **Medication-related deterioration**: 125,000 deaths/year from medication errors in the US. SENTINEL's clinical-status drug screening catches what interaction checkers miss.

---

## Architecture

```
Prompt Opinion Platform
        │
        ▼
   AI Orchestrator (A2A)
        │
   ┌────▼────┐
   │SENTINEL │  ← MCP Server (stdio transport)
   │ MCP     │
   └────┬────┘
        │
   6 Tools (see above)
        │
   ┌────▼────┐
   │ Claude  │  ← Anthropic API (clinical reasoning)
   │ Sonnet  │
   └─────────┘
        │
   Synthetic Patient Data
   (generated locally, no PHI)
```

The server is stateless — no patient data is persisted. Each tool call is self-contained.

---

## Feasibility & Compliance

**Could this exist in a real healthcare system today?**

Yes — with these constraints respected by design:

1. **Decision support only**: Every tool output is explicitly framed as a suggestion for clinician review. SENTINEL never makes autonomous decisions.
2. **No PHI storage**: The server is stateless. Data passes through in the API call and is not persisted.
3. **Synthetic data only**: All testing uses generated synthetic data. No real patient records.
4. **Audit trail**: Every tool response includes a timestamp for logging.
5. **Regulatory alignment**: Designed to align with FDA guidance on Clinical Decision Support Software (21st Century Cures Act distinction: clinician-facing, not autonomous).

---

## Data Safety

All data used in development and demonstration is **100% synthetic**, generated by `scripts/synthetic_data_generator.py`. Patient names are clearly fictitious (e.g., "Alex Synthetic", "Morgan Testsworth"). All patient IDs are prefixed `SYN-`. No real Protected Health Information (PHI) is used, referenced, or stored at any point.

---

## Setup Instructions

```bash
# 1. Clone / download project
cd sentinel_mcp/

# 2. Install dependencies
pip install -r requirements.txt

# 3. Set Anthropic API key
export ANTHROPIC_API_KEY=sk-...

# 4. Generate synthetic test data
python scripts/synthetic_data_generator.py

# 5. Run MCP server (stdio mode — used by Prompt Opinion)
python src/sentinel_ollama_server.py

# 6. Register in Prompt Opinion Marketplace
# Upload marketplace/mcp_config.json to Prompt Opinion marketplace configuration
```

---

## Test Scenarios (from scripts/synthetic_data_generator.py)

| ID | Label | Key Insight |
|---|---|---|
| SCN-001 | Silent Sepsis — Beta-blocker Masking | NEWS2 = 3, but it's actually sepsis |
| SCN-002 | Slow-burn Respiratory Failure | Normal-for-them SpO2, but falling trajectory |
| SCN-003 | Post-CABG Hemodynamic Instability | Classic low-output state |
| SCN-004 | Subtle Neurological Decline | Cushing pattern + supratherapeutic anticoagulation |
| SCN-005 | Improving Patient (specificity test) | Should NOT escalate |
| SCN-006 | Complex Handoff Patient | Tests create_handoff_brief |

---

## Third-Party Integrations

| Dependency | Use | License |
|---|---|---|
| Anthropic Python SDK | Clinical reasoning in tools | Anthropic Terms of Service |
| MCP Python SDK | MCP server framework | MIT |
| Python stdlib (json, asyncio, datetime, math) | Data processing | Python Software Foundation |

No external healthcare APIs, EHR systems, or third-party medical databases are used.

---

## Intellectual Property

All code, architecture, tool designs, and documentation in this submission are original work created for this hackathon. No financial or preferential support from the Sponsor or Administrator was received.
