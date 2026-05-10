# SENTINEL MCP
## Features & Functionality — Hackathon Submission Text

---

## Project Summary

SENTINEL is a **Model Context Protocol (MCP) server** that adds generative AI narrative reasoning to clinical early warning systems. Hospitals today use NEWS2 — a system that adds up vital sign numbers and fires an alert when they cross a threshold. The false alarm rate is ~90%. Clinicians have learned to ignore these alerts, a phenomenon called *alert fatigue* that directly causes patient harm.

SENTINEL's hypothesis: the problem isn't the number, it's the absence of explanation. When a human expert looks at a patient deteriorating silently, they don't just read the NEWS2 score — they read the nurse notes, they think about the medications the patient is on, they look at where the numbers are going over time. Generative AI can do all of this simultaneously and produce a clinical narrative that gives the clinician a reason to act.

---

## Core Features

### 1. AI-Augmented Risk Assessment (`assess_deterioration_risk`)

**What it does:** Accepts current vital signs and a free-text clinical context note (including nurse observations). Computes a standard NEWS2 score, then passes everything to a language model to produce a clinical narrative explanation.

**What makes it novel:** Traditional systems cannot:
- Read and reason over unstructured nurse notes
- Understand that a "normal" heart rate of 78 might be masked by a beta-blocker in a septic patient
- Synthesise medication effects, lab trends, and vital patterns into a coherent clinical picture

SENTINEL does all three in a single tool call.

**Output example:**
```
NEWS2: 3 (LOW) — but SENTINEL flags HIGH urgency.
Narrative: "The heart rate of 78 is deceptively reassuring. This patient is on bisoprolol,
which will blunt the tachycardic response to sepsis. The combination of new confusion
(AVPU=1), oliguria (25 mL/hr), rising CRP (210), and low-grade temperature in the
post-op context raises early sepsis as the primary concern. Traditional scoring
significantly understates risk here. Escalate now."
```

---

### 2. Vital Sign Trajectory Analysis (`analyze_vital_trends`)

**What it does:** Accepts a time-series of vital observations (3–8 readings over hours), computes mathematical deltas, then applies chain-of-thought reasoning to characterise the clinical trajectory.

**What makes it novel:** Threshold-based systems only fire when a single value crosses a line. SENTINEL catches the patient whose vitals are each "just below" the threshold but whose 4-hour trend — gradual tachycardia, slow BP decline, imperceptibly rising respiratory rate — is a classic septic response.

**Trajectory classifications:** IMPROVING / STABLE / SLOW_DETERIORATION / RAPID_DETERIORATION, with clinical pattern labels like "gradual_tachycardia" or "septic_response" and a time-to-concern estimate.

---

### 3. Role-Aware SBAR Alert Generation (`generate_clinical_alert`)

**What it does:** Converts a risk assessment into a structured SBAR (Situation-Background-Assessment-Recommendation) escalation call, with language and recommendations tailored to the specific receiving clinician.

**What makes it novel:** The same alert sent to an ICU fellow vs. a charge nurse should look completely different. An ICU fellow wants differential diagnosis and haemodynamic targets. A charge nurse wants clear action steps and who to call. SENTINEL generates role-specific communication, reducing communication errors at transitions of care — one of the most common causes of serious adverse events.

**Recipient roles:** `rapid_response_team`, `attending_physician`, `charge_nurse`, `icu_fellow`

---

### 4. Evidence-Based Intervention Pathway (`suggest_intervention_pathway`)

**What it does:** Given a detected clinical syndrome and the patient's specific context (including what resources are available on the unit), generates an evidence-based intervention pathway with:
- Immediate actions (within minutes)
- Urgent actions (within 1 hour)
- Monitoring escalation steps
- Investigations to order
- Medications to hold or review
- ICU escalation trigger criteria
- Brief evidence basis (e.g., Surviving Sepsis Campaign)

**What makes it novel:** Generic "call the doctor" alerts are useless. SENTINEL knows the patient has IV access and a portable echo available, and adjusts recommendations accordingly. Syndrome-specific: a sepsis pathway looks nothing like a neurological deterioration pathway.

---

### 5. Shift Handoff Brief (`create_handoff_brief`)

**What it does:** Synthesises a flagged patient's current vitals, active clinical concerns, recent interventions, and pending tasks into a structured brief the oncoming team can absorb in 60 seconds.

**Why it matters:** 80% of serious medical errors involve miscommunication at handoff (JCAHO). Current practice relies on individual clinicians recalling and verbalising the right information under end-of-shift fatigue. SENTINEL produces a consistent, AI-structured brief every time.

---

### 6. Clinical-Status Medication Screening (`screen_medication_conflicts`)

**What it does:** Reviews a patient's active medication list against their current clinical status — not standard drug-drug interaction databases, but clinical-status conflicts that require reasoning.

**Examples of what it catches:**
- Beta-blockers (bisoprolol, metoprolol) in a suspected septic patient — masks compensatory tachycardia
- NSAIDs (ibuprofen, diclofenac) in a hypotensive patient with raised creatinine — AKI risk
- Warfarin in a patient with sudden neurological deterioration — intracranial bleed risk
- Opioids in a patient with falling GCS — respiratory depression compounding neurological event
- Diuretics (furosemide) in a volume-depleted, tachycardic patient

None of these appear in standard drug interaction checkers. They require clinical context reasoning.

---

## Technical Architecture

### MCP Server (Path A)
- Protocol: Model Context Protocol (MCP), JSON-RPC 2.0 over stdio
- Transport: stdio (standard for Prompt Opinion integration)
- Language: Python 3.11+
- Framework: `mcp` Python SDK

### AI Backends (configurable)
- **Cloud**: Anthropic Claude Sonnet 4 via API
- **Local (HIPAA)**: Ollama local inference — data never leaves the hospital network
- **Auto**: Ollama first, Anthropic fallback

### Tool → Model Routing (Ollama mode)
Each tool is routed to the best-fit local model based on what that tool actually needs:
- `assess_deterioration_risk` → `llama3.3:70b` (best open-source clinical accuracy: 65.7% on clinical benchmarks)
- `analyze_vital_trends` → `deepseek-r1:14b` (best open-source chain-of-thought reasoning)
- `generate_clinical_alert` → `medllama3:8b` preferred, with `llama3:8b` fallback on this Windows/Ollama setup
- `suggest_intervention_pathway` → `llama3.3:70b` (evidence recall)
- `create_handoff_brief` → `qwen2.5:14b` (long-context, 128k token window)
- `screen_medication_conflicts` → `phi4:14b` (efficient, validated in clinical extraction tasks)

### Stateless Design
No patient data is persisted between calls. Each tool call is fully self-contained. This is architecturally required for HIPAA-compatible deployment.

---

## Synthetic Data

All testing and demonstration uses **100% synthetic data** generated by `scripts/synthetic_data_ollama.py`. This script:
- Generates physiologically realistic vital signs for 5 clinical syndromes
- Optionally uses a local Ollama model to write richer, more realistic nurse observation notes
- Produces time-series data for trend analysis testing
- Names all synthetic patients with explicitly fake names (e.g., "Alex Synthetic")
- Prefixes all patient IDs with `SYN-` to make synthetic origin unambiguous

**No real Protected Health Information (PHI) is used, referenced, or stored at any point.**

---

## How to Publish to Prompt Opinion Marketplace

1. **Package the server:**
   ```bash
   pip install -r requirements.txt
   # Test locally:
   SENTINEL_BACKEND=auto python src/sentinel_ollama_server.py
   ```

2. **Submit the manifest:**
   - Upload `marketplace/prompt_opinion_manifest.json` to the Prompt Opinion Marketplace submission portal
   - This file defines tool schemas, environment variables, example workflows, and data safety declarations

3. **Configure in Prompt Opinion:**
   ```json
   {
     "mcpServers": {
       "sentinel-mcp": {
         "command": "python",
        "args": ["src/sentinel_ollama_server.py"],
         "env": {
           "SENTINEL_BACKEND": "auto",
           "ANTHROPIC_API_KEY": "${ANTHROPIC_API_KEY}"
         }
       }
     }
   }
   ```

4. **Verify discoverability:**
   - The server responds to `tools/list` with all 6 tool definitions
   - Each tool has a complete JSON Schema input definition
   - Test with an MCP client against `python src/sentinel_ollama_server.py`

---

## Judging Criteria — Self-Assessment

### The AI Factor ★★★★★
Traditional NEWS2 is arithmetic. SENTINEL adds contextual narrative reasoning over unstructured free text (nurse notes), medication side-effect profiles, and multi-variate vital sign patterns simultaneously. No decision tree or rule-based system can replicate this. The generative narrative explanation is the core product.

### Potential Impact ★★★★★
The problem is massive and well-documented: ~90% EWS false alarm rate, 270,000 US sepsis deaths per year (80% survivable with early intervention), 80% of serious errors at handoff. SENTINEL attacks all three with a single platform. Quantified: every 1-hour delay in sepsis antibiotics = 7% mortality increase. SENTINEL catches the patients rule-based systems miss.

### Feasibility ★★★★☆
- Stateless architecture is deployable today
- HIPAA-compatible via Ollama offline mode
- Decision-support-only framing aligns with FDA CDS guidance (21st Century Cures Act)
- No autonomous clinical actions — all outputs require clinician review
- Synthetic data throughout — no PHI risk
- Proven models: clinical benchmark accuracy 51–65% for open-source, 74–82% for proprietary

---

## Files in This Submission

| File | Purpose |
|---|---|
| `src/sentinel_ollama_server.py` | Main MCP server with Ollama + Anthropic backends |
| `scripts/synthetic_data_ollama.py` | Synthetic patient generator (template + Ollama modes) |
| `marketplace/README.md` | Public-facing marketplace listing |
| `marketplace/prompt_opinion_manifest.json` | Marketplace registration config |
| `Dockerfile` | Container for hosted deployment |
| `docker-compose.yml` | Full stack (Ollama + SENTINEL) |
| `requirements.txt` | Python dependencies |
| `FEATURES_AND_FUNCTIONALITY.md` | This document |
