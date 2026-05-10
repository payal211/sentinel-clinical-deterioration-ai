#!/usr/bin/env python3
"""
SENTINEL MCP Server — Proactive Clinical Deterioration Intelligence
============================================================
An MCP (Model Context Protocol) server exposing AI-powered clinical
early warning tools for the Prompt Opinion multi-agent platform.

Hackathon: AGENTS ASSEMBLE - THE HEALTHCARE AI ENDGAME
Path: A — MCP Server

All data used is strictly synthetic / de-identified. No real PHI.
"""

import asyncio
import json
import math
import os
from datetime import datetime, timedelta
from typing import Any

import anthropic
import mcp.server.stdio
import mcp.types as types
from mcp.server import NotificationOptions, Server
from mcp.server.models import InitializationOptions

# ── Anthropic client for in-tool AI reasoning ────────────────────────────────
_client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY", ""))

# ── MCP Server instance ───────────────────────────────────────────────────────
server = Server("sentinel-mcp")


# ═════════════════════════════════════════════════════════════════════════════
# HELPER: call Claude for clinical reasoning inside a tool
# ═════════════════════════════════════════════════════════════════════════════
def _ai_reason(system: str, user: str, max_tokens: int = 600) -> str:
    """Thin wrapper around Anthropic chat for clinical reasoning."""
    msg = _client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=max_tokens,
        system=system,
        messages=[{"role": "user", "content": user}],
    )
    return msg.content[0].text.strip()


# ═════════════════════════════════════════════════════════════════════════════
# HELPER: Traditional NEWS2 scoring (rule-based baseline)
# ═════════════════════════════════════════════════════════════════════════════
def _news2_score(vitals: dict) -> dict:
    """
    Calculate a National Early Warning Score 2 (NEWS2).
    Returns sub-scores and total. Reference: RCP London 2017.
    """
    score = 0
    breakdown = {}

    # Respiration rate (breaths/min)
    rr = vitals.get("resp_rate", 16)
    if rr <= 8:
        s = 3
    elif rr <= 11:
        s = 1
    elif rr <= 20:
        s = 0
    elif rr <= 24:
        s = 2
    else:
        s = 3
    score += s
    breakdown["resp_rate"] = s

    # SpO2 Scale 1 (non-hypercapnic)
    spo2 = vitals.get("spo2", 97)
    if spo2 <= 91:
        s = 3
    elif spo2 <= 93:
        s = 2
    elif spo2 <= 95:
        s = 1
    else:
        s = 0
    score += s
    breakdown["spo2"] = s

    # Systolic BP (mmHg)
    sbp = vitals.get("systolic_bp", 120)
    if sbp <= 90:
        s = 3
    elif sbp <= 100:
        s = 2
    elif sbp <= 110:
        s = 1
    elif sbp <= 219:
        s = 0
    else:
        s = 3
    score += s
    breakdown["systolic_bp"] = s

    # Pulse (bpm)
    hr = vitals.get("heart_rate", 72)
    if hr <= 40:
        s = 3
    elif hr <= 50:
        s = 1
    elif hr <= 90:
        s = 0
    elif hr <= 110:
        s = 1
    elif hr <= 130:
        s = 2
    else:
        s = 3
    score += s
    breakdown["heart_rate"] = s

    # Temperature (°C)
    temp = vitals.get("temperature", 37.0)
    if temp <= 35.0:
        s = 3
    elif temp <= 36.0:
        s = 1
    elif temp <= 38.0:
        s = 0
    elif temp <= 39.0:
        s = 1
    else:
        s = 2
    score += s
    breakdown["temperature"] = s

    # Level of consciousness: 0=Alert, 3=CVPU
    avpu = vitals.get("avpu", 0)
    s = 3 if avpu > 0 else 0
    score += s
    breakdown["consciousness"] = s

    # Supplemental O2: 2 points if on O2
    on_o2 = vitals.get("on_supplemental_o2", False)
    s = 2 if on_o2 else 0
    score += s
    breakdown["on_o2"] = s

    # Risk band
    if score <= 4:
        band = "LOW"
        frequency = "Minimum 12-hourly monitoring"
    elif score <= 6:
        band = "MEDIUM"
        frequency = "Minimum 1-hourly monitoring"
    else:
        band = "HIGH"
        frequency = "Continuous monitoring — consider ICU/HDU transfer"

    return {
        "total": score,
        "band": band,
        "recommended_monitoring": frequency,
        "sub_scores": breakdown,
    }


# ═════════════════════════════════════════════════════════════════════════════
# TOOL DEFINITIONS
# ═════════════════════════════════════════════════════════════════════════════

TOOL_DEFINITIONS = [
    types.Tool(
        name="assess_deterioration_risk",
        description=(
            "Core SENTINEL tool. Accepts current patient vitals and a free-text "
            "clinical context note, computes a NEWS2 score, then uses AI clinical "
            "reasoning to produce a narrative risk assessment explaining *why* the "
            "patient may be deteriorating — going beyond numbers to identify patterns "
            "that traditional rules miss (e.g., subtle sepsis, post-op complications). "
            "Returns risk band, score breakdown, AI narrative, and recommended actions."
        ),
        inputSchema={
            "type": "object",
            "properties": {
                "patient_id": {"type": "string", "description": "Synthetic patient identifier"},
                "vitals": {
                    "type": "object",
                    "description": "Current vital signs",
                    "properties": {
                        "resp_rate": {"type": "number", "description": "Breaths per minute"},
                        "spo2": {"type": "number", "description": "Oxygen saturation %"},
                        "systolic_bp": {"type": "number", "description": "Systolic BP mmHg"},
                        "heart_rate": {"type": "number", "description": "Heart rate bpm"},
                        "temperature": {"type": "number", "description": "Temperature °C"},
                        "avpu": {"type": "integer", "description": "AVPU: 0=Alert,1=Voice,2=Pain,3=Unresponsive"},
                        "on_supplemental_o2": {"type": "boolean"},
                    },
                    "required": ["resp_rate", "spo2", "systolic_bp", "heart_rate", "temperature"],
                },
                "clinical_context": {
                    "type": "string",
                    "description": (
                        "Free-text clinical context: reason for admission, post-op day, "
                        "recent medications, nurse observations, comorbidities, etc."
                    ),
                },
                "trend_data": {
                    "type": "array",
                    "description": "Optional: last 3–6 vital sets [{timestamp, vitals}] for trend analysis",
                    "items": {
                        "type": "object",
                        "properties": {
                            "timestamp": {"type": "string"},
                            "vitals": {"type": "object"},
                        },
                    },
                },
            },
            "required": ["patient_id", "vitals", "clinical_context"],
        },
    ),
    types.Tool(
        name="generate_clinical_alert",
        description=(
            "Generates a structured SBAR (Situation-Background-Assessment-Recommendation) "
            "clinical alert ready for handoff or escalation. Takes the output of "
            "assess_deterioration_risk and produces a formatted alert message tailored "
            "to the receiving clinician (e.g., rapid response team, ICU, attending). "
            "Reduces communication errors at transitions of care."
        ),
        inputSchema={
            "type": "object",
            "properties": {
                "patient_id": {"type": "string"},
                "assessment_summary": {
                    "type": "string",
                    "description": "AI narrative from assess_deterioration_risk",
                },
                "news2_score": {"type": "integer"},
                "risk_band": {"type": "string", "enum": ["LOW", "MEDIUM", "HIGH"]},
                "clinical_context": {"type": "string"},
                "recipient_role": {
                    "type": "string",
                    "description": "Who receives this alert: 'rapid_response_team', 'attending_physician', 'charge_nurse', 'icu_fellow'",
                    "enum": ["rapid_response_team", "attending_physician", "charge_nurse", "icu_fellow"],
                },
            },
            "required": ["patient_id", "assessment_summary", "news2_score", "risk_band", "clinical_context", "recipient_role"],
        },
    ),
    types.Tool(
        name="analyze_vital_trends",
        description=(
            "Analyzes a time-series of vital signs to detect trajectory — are things "
            "improving, stable, or worsening? Uses AI to characterize the pattern in "
            "clinical language (e.g., 'gradual tachycardia with concurrent BP decline "
            "over 4 hours consistent with early distributive shock'). Traditional "
            "threshold-based alerts miss slow-moving deterioration; this tool catches it."
        ),
        inputSchema={
            "type": "object",
            "properties": {
                "patient_id": {"type": "string"},
                "vital_series": {
                    "type": "array",
                    "description": "Chronological list of vital-sign observations",
                    "items": {
                        "type": "object",
                        "properties": {
                            "timestamp": {"type": "string", "description": "ISO 8601"},
                            "vitals": {"type": "object"},
                        },
                        "required": ["timestamp", "vitals"],
                    },
                    "minItems": 2,
                },
                "clinical_context": {"type": "string"},
            },
            "required": ["patient_id", "vital_series", "clinical_context"],
        },
    ),
    types.Tool(
        name="suggest_intervention_pathway",
        description=(
            "Given a risk assessment, suggests an evidence-based intervention pathway. "
            "Goes beyond generic 'call the doctor' to provide condition-specific actions: "
            "fluid resuscitation protocols, antibiotic timing for sepsis, positioning, "
            "monitoring escalation, and order set suggestions. Outputs are always framed "
            "as suggestions for clinician review — never autonomous orders."
        ),
        inputSchema={
            "type": "object",
            "properties": {
                "patient_id": {"type": "string"},
                "suspected_syndrome": {
                    "type": "string",
                    "description": "AI-identified syndrome, e.g. 'early_sepsis', 'respiratory_failure', 'hemodynamic_instability', 'neurological_change', 'general_deterioration'",
                },
                "news2_score": {"type": "integer"},
                "risk_band": {"type": "string"},
                "clinical_context": {"type": "string"},
                "available_resources": {
                    "type": "array",
                    "description": "Resources on the unit: e.g. ['iv_access', 'portable_echo', 'lactate_draw', 'arterial_line']",
                    "items": {"type": "string"},
                },
            },
            "required": ["patient_id", "suspected_syndrome", "news2_score", "risk_band", "clinical_context"],
        },
    ),
    types.Tool(
        name="create_handoff_brief",
        description=(
            "Creates a concise, AI-generated shift handoff brief for a patient flagged "
            "by SENTINEL. Synthesizes vitals trend, clinical context, recent interventions, "
            "and pending tasks into a structured brief that the oncoming team can absorb in "
            "under 60 seconds. Reduces information loss at shift change — one of the top "
            "causes of adverse events."
        ),
        inputSchema={
            "type": "object",
            "properties": {
                "patient_id": {"type": "string"},
                "patient_summary": {
                    "type": "object",
                    "description": "Patient info: age, sex, admission_reason, post_op_day, allergies",
                    "properties": {
                        "age": {"type": "integer"},
                        "sex": {"type": "string"},
                        "admission_reason": {"type": "string"},
                        "post_op_day": {"type": "integer"},
                        "allergies": {"type": "array", "items": {"type": "string"}},
                    },
                },
                "current_vitals": {"type": "object"},
                "news2_score": {"type": "integer"},
                "risk_band": {"type": "string"},
                "active_concerns": {
                    "type": "array",
                    "description": "Active clinical concerns identified",
                    "items": {"type": "string"},
                },
                "recent_interventions": {
                    "type": "array",
                    "description": "Interventions in last 8 hours",
                    "items": {"type": "string"},
                },
                "pending_tasks": {
                    "type": "array",
                    "description": "Pending tasks for oncoming team",
                    "items": {"type": "string"},
                },
            },
            "required": ["patient_id", "patient_summary", "current_vitals", "news2_score", "risk_band"],
        },
    ),
    types.Tool(
        name="screen_medication_conflicts",
        description=(
            "Screens a patient's active medication list against their current clinical "
            "status (vitals, organ function indicators) to flag medications that may be "
            "contributing to or worsening deterioration. Examples: beta-blockers masking "
            "tachycardia in sepsis, NSAIDs in AKI, anticoagulants in GI bleeding. "
            "Traditional drug-drug interaction checkers miss clinical-status interactions — "
            "this tool reasons over the full picture."
        ),
        inputSchema={
            "type": "object",
            "properties": {
                "patient_id": {"type": "string"},
                "medication_list": {
                    "type": "array",
                    "description": "Active medications",
                    "items": {
                        "type": "object",
                        "properties": {
                            "name": {"type": "string"},
                            "dose": {"type": "string"},
                            "route": {"type": "string"},
                            "frequency": {"type": "string"},
                        },
                        "required": ["name", "dose"],
                    },
                },
                "current_vitals": {"type": "object"},
                "clinical_context": {"type": "string"},
                "lab_flags": {
                    "type": "array",
                    "description": "Abnormal labs relevant to medication safety: e.g. ['elevated_creatinine', 'low_platelets', 'prolonged_inr']",
                    "items": {"type": "string"},
                },
            },
            "required": ["patient_id", "medication_list", "current_vitals", "clinical_context"],
        },
    ),
]


# ═════════════════════════════════════════════════════════════════════════════
# TOOL REGISTRATION
# ═════════════════════════════════════════════════════════════════════════════

@server.list_tools()
async def list_tools() -> list[types.Tool]:
    return TOOL_DEFINITIONS


# ═════════════════════════════════════════════════════════════════════════════
# TOOL IMPLEMENTATIONS
# ═════════════════════════════════════════════════════════════════════════════

@server.call_tool()
async def call_tool(name: str, arguments: dict[str, Any]) -> list[types.TextContent]:

    # ── 1. assess_deterioration_risk ─────────────────────────────────────────
    if name == "assess_deterioration_risk":
        patient_id = arguments["patient_id"]
        vitals = arguments["vitals"]
        clinical_context = arguments["clinical_context"]
        trend_data = arguments.get("trend_data", [])

        news2 = _news2_score(vitals)

        # Build trend summary if provided
        trend_summary = ""
        if trend_data:
            entries = []
            for t in trend_data[-4:]:  # last 4 readings
                v = t.get("vitals", {})
                entries.append(
                    f"  {t.get('timestamp','?')}: HR={v.get('heart_rate','?')}, "
                    f"BP={v.get('systolic_bp','?')}, RR={v.get('resp_rate','?')}, "
                    f"SpO2={v.get('spo2','?')}%, Temp={v.get('temperature','?')}°C"
                )
            trend_summary = "\n".join(entries)

        prompt = f"""You are a senior ICU clinician reviewing a patient flagged by an early warning system.

PATIENT ID: {patient_id} (synthetic)
CURRENT VITALS:
  Resp Rate: {vitals.get('resp_rate')} breaths/min
  SpO2: {vitals.get('spo2')}%  (on O2: {vitals.get('on_supplemental_o2', False)})
  Systolic BP: {vitals.get('systolic_bp')} mmHg
  Heart Rate: {vitals.get('heart_rate')} bpm
  Temperature: {vitals.get('temperature')}°C
  AVPU: {vitals.get('avpu', 0)} (0=Alert)

NEWS2 SCORE: {news2['total']} — {news2['band']} risk band

VITAL TREND (recent readings):
{trend_summary if trend_summary else '  Not provided'}

CLINICAL CONTEXT:
{clinical_context}

Your task:
1. Identify the most likely clinical syndrome driving deterioration (if any).
2. Explain WHY these vitals are concerning in THIS specific context — go beyond the number.
3. Flag any "silent danger" pattern that a rule-based system would miss.
4. Rate urgency: Immediate (minutes), Urgent (1 hour), or Monitor (next assessment).
5. Keep your response under 200 words. Be direct, clinical, actionable.

Respond in JSON with keys: syndrome, urgency, narrative_reasoning, silent_danger_flag (bool), confidence_note."""

        ai_text = _ai_reason(
            system="You are a clinical AI assistant. Respond ONLY with valid JSON, no markdown fences.",
            user=prompt,
            max_tokens=400,
        )

        try:
            ai_result = json.loads(ai_text)
        except Exception:
            ai_result = {"narrative_reasoning": ai_text, "syndrome": "unknown", "urgency": "Urgent"}

        result = {
            "patient_id": patient_id,
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "news2": news2,
            "ai_assessment": ai_result,
            "sentinel_summary": {
                "risk_band": news2["band"],
                "score": news2["total"],
                "urgency": ai_result.get("urgency", "Urgent"),
                "suspected_syndrome": ai_result.get("syndrome", "general_deterioration"),
                "narrative": ai_result.get("narrative_reasoning", ""),
                "silent_danger": ai_result.get("silent_danger_flag", False),
                "monitoring_recommendation": news2["recommended_monitoring"],
            },
        }
        return [types.TextContent(type="text", text=json.dumps(result, indent=2))]

    # ── 2. generate_clinical_alert ────────────────────────────────────────────
    elif name == "generate_clinical_alert":
        pid = arguments["patient_id"]
        summary = arguments["assessment_summary"]
        score = arguments["news2_score"]
        band = arguments["risk_band"]
        context = arguments["clinical_context"]
        recipient = arguments["recipient_role"]

        prompt = f"""Generate an SBAR clinical alert for {recipient.replace('_', ' ')}.

Patient ID: {pid} (synthetic)
NEWS2 Score: {score} ({band} risk)
AI Assessment: {summary}
Clinical Context: {context}

Format as:
SITUATION: (1-2 sentences: who, what, why calling)
BACKGROUND: (2-3 sentences: relevant history, vitals)
ASSESSMENT: (1-2 sentences: what you think is happening)
RECOMMENDATION: (2-4 bullet points: specific asks tailored to {recipient.replace('_',' ')})

Be specific, concise, and clinically precise. Under 150 words total."""

        sbar = _ai_reason(
            system="You are a senior nurse generating a clinical escalation call. Be precise and professional.",
            user=prompt,
            max_tokens=350,
        )

        urgency_colors = {"LOW": "green", "MEDIUM": "amber", "HIGH": "red"}
        result = {
            "patient_id": pid,
            "alert_type": "SENTINEL_DETERIORATION",
            "generated_at": datetime.utcnow().isoformat() + "Z",
            "recipient_role": recipient,
            "news2_score": score,
            "risk_band": band,
            "urgency_color": urgency_colors.get(band, "red"),
            "sbar_alert": sbar,
        }
        return [types.TextContent(type="text", text=json.dumps(result, indent=2))]

    # ── 3. analyze_vital_trends ───────────────────────────────────────────────
    elif name == "analyze_vital_trends":
        pid = arguments["patient_id"]
        series = arguments["vital_series"]
        context = arguments["clinical_context"]

        # Compute delta between first and last
        first = series[0]["vitals"]
        last = series[-1]["vitals"]
        span_hrs = len(series)  # proxy for hours

        def delta(key):
            f = first.get(key)
            l = last.get(key)
            if f is not None and l is not None:
                return round(l - f, 1)
            return None

        deltas = {
            "heart_rate_delta": delta("heart_rate"),
            "systolic_bp_delta": delta("systolic_bp"),
            "resp_rate_delta": delta("resp_rate"),
            "spo2_delta": delta("spo2"),
            "temp_delta": delta("temperature"),
        }

        series_text = "\n".join(
            f"  {s['timestamp']}: HR={s['vitals'].get('heart_rate','?')}, "
            f"BP={s['vitals'].get('systolic_bp','?')}, RR={s['vitals'].get('resp_rate','?')}, "
            f"SpO2={s['vitals'].get('spo2','?')}%, T={s['vitals'].get('temperature','?')}°C"
            for s in series
        )

        prompt = f"""Analyze this patient's vital sign trajectory.

Time series ({len(series)} readings):
{series_text}

Computed deltas (last minus first):
{json.dumps(deltas, indent=2)}

Clinical context: {context}

Provide:
1. Trajectory classification: IMPROVING / STABLE / SLOW_DETERIORATION / RAPID_DETERIORATION
2. Key trend narrative (2-3 sentences, clinical language)
3. Any inflection points or alarming velocity changes
4. Time-to-concern estimate if trajectory continues

Respond in JSON: trajectory, narrative, inflection_points (list), time_to_concern_hours (int or null), pattern_label (e.g. 'gradual_tachycardia', 'septic_response', 'improving_post_intervention')"""

        ai_text = _ai_reason(
            system="Clinical trend analyst. Respond ONLY valid JSON, no markdown fences.",
            user=prompt,
            max_tokens=350,
        )

        try:
            ai_result = json.loads(ai_text)
        except Exception:
            ai_result = {"trajectory": "UNKNOWN", "narrative": ai_text}

        result = {
            "patient_id": pid,
            "analysis_timestamp": datetime.utcnow().isoformat() + "Z",
            "readings_analyzed": len(series),
            "time_span_readings": span_hrs,
            "computed_deltas": deltas,
            "trend_analysis": ai_result,
        }
        return [types.TextContent(type="text", text=json.dumps(result, indent=2))]

    # ── 4. suggest_intervention_pathway ──────────────────────────────────────
    elif name == "suggest_intervention_pathway":
        pid = arguments["patient_id"]
        syndrome = arguments["suspected_syndrome"]
        score = arguments["news2_score"]
        band = arguments["risk_band"]
        context = arguments["clinical_context"]
        resources = arguments.get("available_resources", ["iv_access"])

        prompt = f"""You are a senior hospitalist. A patient has been flagged by SENTINEL.

Patient ID: {pid} (synthetic)
Suspected syndrome: {syndrome}
NEWS2: {score} ({band})
Available resources on unit: {', '.join(resources)}
Clinical context: {context}

Provide an evidence-based intervention pathway. Structure as JSON:
{{
  "immediate_actions": [...],    // Do NOW (minutes)
  "urgent_actions": [...],       // Do within 1 hour
  "monitoring_escalation": [...],// Monitoring to add
  "investigations_to_order": [...],
  "hold_or_review_medications": [...],
  "escalation_trigger": "...",   // Criteria that should trigger ICU consult/transfer
  "evidence_basis": "...",       // Brief citation of guideline (e.g. Surviving Sepsis Campaign)
  "caution_notes": [...]         // Things to avoid or watch for
}}

All suggestions are for clinician review only. Be specific and practical.
Limit to 10 items per array. No markdown fences."""

        ai_text = _ai_reason(
            system="Senior clinician. Respond ONLY valid JSON.",
            user=prompt,
            max_tokens=600,
        )

        try:
            pathway = json.loads(ai_text)
        except Exception:
            pathway = {"immediate_actions": [ai_text]}

        result = {
            "patient_id": pid,
            "generated_at": datetime.utcnow().isoformat() + "Z",
            "suspected_syndrome": syndrome,
            "news2_score": score,
            "risk_band": band,
            "disclaimer": "SENTINEL suggestions are decision-support only. All clinical decisions must be made by a licensed clinician.",
            "intervention_pathway": pathway,
        }
        return [types.TextContent(type="text", text=json.dumps(result, indent=2))]

    # ── 5. create_handoff_brief ───────────────────────────────────────────────
    elif name == "create_handoff_brief":
        pid = arguments["patient_id"]
        pt = arguments["patient_summary"]
        vitals = arguments["current_vitals"]
        score = arguments["news2_score"]
        band = arguments["risk_band"]
        concerns = arguments.get("active_concerns", [])
        interventions = arguments.get("recent_interventions", [])
        pending = arguments.get("pending_tasks", [])

        prompt = f"""Create a shift handoff brief for a SENTINEL-flagged patient.
Use only the synthetic patient ID ({pid}); do not invent names, initials, room numbers, MRNs, dates of birth, addresses, or other identifiers.

Patient: {pt.get('age','?')}y/o {pt.get('sex','?')}, {pt.get('admission_reason','unknown reason')}
Post-op day: {pt.get('post_op_day', 'N/A')}  |  Allergies: {', '.join(pt.get('allergies', ['NKDA']))}

Current vitals: HR {vitals.get('heart_rate','?')}, BP {vitals.get('systolic_bp','?')}/{vitals.get('diastolic_bp','?')}, 
RR {vitals.get('resp_rate','?')}, SpO2 {vitals.get('spo2','?')}%, T {vitals.get('temperature','?')}°C
NEWS2: {score} ({band})

Active concerns: {', '.join(concerns) if concerns else 'None documented'}
Recent interventions: {', '.join(interventions) if interventions else 'None'}
Pending tasks: {', '.join(pending) if pending else 'None'}

Write a professional shift handoff brief. Include:
- One-line "headline" summarising this patient's status
- Clinical narrative (3-4 sentences)
- Watch-for items (2-3 bullets)
- Pending tasks checklist

Keep it under 200 words. Oncoming team should be fully briefed in 60 seconds."""

        brief_text = _ai_reason(
            system="Experienced charge nurse writing a handoff. Clear, precise, professional.",
            user=prompt,
            max_tokens=400,
        )

        result = {
            "patient_id": pid,
            "generated_at": datetime.utcnow().isoformat() + "Z",
            "shift_handoff_brief": brief_text,
            "news2_at_handoff": score,
            "risk_band": band,
        }
        return [types.TextContent(type="text", text=json.dumps(result, indent=2))]

    # ── 6. screen_medication_conflicts ───────────────────────────────────────
    elif name == "screen_medication_conflicts":
        pid = arguments["patient_id"]
        meds = arguments["medication_list"]
        vitals = arguments["current_vitals"]
        context = arguments["clinical_context"]
        lab_flags = arguments.get("lab_flags", [])

        med_list_str = "\n".join(
            f"  - {m['name']} {m.get('dose','')} {m.get('route','')} {m.get('frequency','')}"
            for m in meds
        )

        prompt = f"""Screen this patient's medications against their current clinical status.

Patient ID: {pid} (synthetic)
Active medications:
{med_list_str}

Current vitals:
  HR: {vitals.get('heart_rate','?')} | BP: {vitals.get('systolic_bp','?')} | RR: {vitals.get('resp_rate','?')}
  SpO2: {vitals.get('spo2','?')}% | Temp: {vitals.get('temperature','?')}°C

Abnormal labs: {', '.join(lab_flags) if lab_flags else 'None flagged'}
Clinical context: {context}

Identify medications that may be:
1. Contributing to deterioration
2. Masking clinical signs
3. Contraindicated given current status
4. Requiring dose adjustment

Respond in JSON:
{{
  "high_concern": [...],    // Each: {{med, concern, mechanism, recommendation}}
  "moderate_concern": [...],
  "low_concern": [...],
  "safe_to_continue": [...],
  "overall_risk": "LOW/MODERATE/HIGH",
  "summary": "..."
}}

Clinical-status interactions ONLY (not just drug-drug). No markdown fences."""

        ai_text = _ai_reason(
            system="Clinical pharmacist + intensivist. Respond ONLY valid JSON.",
            user=prompt,
            max_tokens=600,
        )

        try:
            screen = json.loads(ai_text)
        except Exception:
            screen = {"summary": ai_text, "overall_risk": "UNKNOWN"}

        result = {
            "patient_id": pid,
            "screened_at": datetime.utcnow().isoformat() + "Z",
            "medications_reviewed": len(meds),
            "disclaimer": "Medication screening is decision-support only. All changes require prescriber authorisation.",
            "screening_result": screen,
        }
        return [types.TextContent(type="text", text=json.dumps(result, indent=2))]

    else:
        return [types.TextContent(type="text", text=json.dumps({"error": f"Unknown tool: {name}"}))]


# ═════════════════════════════════════════════════════════════════════════════
# ENTRYPOINT
# ═════════════════════════════════════════════════════════════════════════════

async def main():
    async with mcp.server.stdio.stdio_server() as (read_stream, write_stream):
        await server.run(
            read_stream,
            write_stream,
            InitializationOptions(
                server_name="sentinel-mcp",
                server_version="1.0.0",
                capabilities=server.get_capabilities(
                    notification_options=NotificationOptions(),
                    experimental_capabilities={},
                ),
            ),
        )


if __name__ == "__main__":
    asyncio.run(main())
