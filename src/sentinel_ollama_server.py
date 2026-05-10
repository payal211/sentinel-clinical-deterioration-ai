#!/usr/bin/env python3
"""
SENTINEL MCP Server — Ollama Edition
=====================================
Full workflow using local Ollama models for HIPAA-compatible, offline deployment.
Falls back to Anthropic API when Ollama is unavailable.

Ollama model routing:
  assess_deterioration_risk    → llama3.3:70b   (best clinical accuracy)
  analyze_vital_trends         → deepseek-r1:14b (best chain-of-thought)
  generate_clinical_alert      → medllama3:8b    (medical terminology)
  suggest_intervention_pathway → llama3.3:70b   (evidence recall)
  create_handoff_brief         → qwen2.5:14b    (long-context synthesis)
  screen_medication_conflicts  → phi4:14b       (efficient + validated)

Run:
  SENTINEL_BACKEND=ollama python sentinel_ollama_server.py
  SENTINEL_BACKEND=anthropic python sentinel_ollama_server.py  (cloud fallback)
  SENTINEL_BACKEND=auto python sentinel_ollama_server.py       (ollama first, anthropic fallback)
"""

import asyncio
import json
import os
import sys
import httpx
from datetime import datetime
from typing import Any

import mcp.server.stdio
import mcp.types as types
from mcp.server import NotificationOptions, Server
from mcp.server.models import InitializationOptions

# ── Config ─────────────────────────────────────────────────────────────────
BACKEND = os.environ.get("SENTINEL_BACKEND", "auto").lower()
OLLAMA_BASE = os.environ.get("OLLAMA_HOST", "http://localhost:11434")
ANTHROPIC_KEY = os.environ.get("ANTHROPIC_API_KEY", "")
GITHUB_KEY = os.environ.get("GITHUB_API_KEY", "")
GITHUB_MODEL = os.environ.get("GITHUB_MODEL", "gpt-4o-mini")
GITHUB_API_URL = "https://api.github.com/v1/responses"

# Tool → Ollama model routing
TOOL_MODEL_MAP = {
    "assess_deterioration_risk":    "llama3.3:70b",
    "analyze_vital_trends":         "deepseek-r1:14b",
    "generate_clinical_alert":      "medllama3:8b",
    "suggest_intervention_pathway": "llama3.3:70b",
    "create_handoff_brief":         "qwen2.5:14b",
    "screen_medication_conflicts":  "phi4:14b",
}

# Lightweight fallback for edge/low-VRAM environments
LITE_MODEL_MAP = {
    "assess_deterioration_risk":    "qwen2.5:14b",
    "analyze_vital_trends":         "deepseek-r1:14b",
    "generate_clinical_alert":      "llama3:8b",
    "suggest_intervention_pathway": "qwen2.5:14b",
    "create_handoff_brief":         "qwen2.5:14b",
    "screen_medication_conflicts":  "phi4:14b",
}

server = Server("sentinel-mcp")


# ═════════════════════════════════════════════════════════════════════════════
# AI REASONING BACKEND — Ollama / Anthropic / Auto
# ═════════════════════════════════════════════════════════════════════════════

async def _ollama_chat(model: str, system: str, user: str, max_tokens: int = 600) -> str:
    """Call Ollama local inference endpoint."""
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user",   "content": user},
        ],
        "stream": False,
        "options": {
            "num_predict": max_tokens,
            "temperature": 0.1,   # Low temp for clinical reasoning
            "top_p": 0.9,
        },
    }
    async with httpx.AsyncClient(timeout=120.0) as client:
        r = await client.post(f"{OLLAMA_BASE}/api/chat", json=payload)
        r.raise_for_status()
        return r.json()["message"]["content"].strip()


async def _github_chat(model: str, system: str, user: str, max_tokens: int = 600) -> str:
    """Call GitHub Models via the Responses API."""
    if not GITHUB_KEY:
        raise RuntimeError("GITHUB_API_KEY is required for SENTINEL_BACKEND=github")

    payload = {
        "model": model,
        "input": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        "max_output_tokens": max_tokens,
        "temperature": 0.1,
        "top_p": 0.9,
    }
    headers = {
        "Authorization": f"Bearer {GITHUB_KEY}",
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json",
    }
    async with httpx.AsyncClient(timeout=120.0) as client:
        r = await client.post(GITHUB_API_URL, json=payload, headers=headers)
        r.raise_for_status()
        data = r.json()

    output = data.get("output") or data.get("outputs")
    if not output:
        raise RuntimeError(f"GitHub response did not include output: {data}")

    first = output[0]
    if isinstance(first, dict):
        content = first.get("content")
        if isinstance(content, list) and content:
            first_piece = content[0]
            if isinstance(first_piece, dict) and "text" in first_piece:
                return first_piece["text"].strip()
            if isinstance(first_piece, str):
                return first_piece.strip()
        if isinstance(first, str):
            return first.strip()

    raise RuntimeError(f"Unexpected GitHub response format: {data}")


async def _anthropic_chat(system: str, user: str, max_tokens: int = 600) -> str:
    """Call Anthropic API (cloud fallback)."""
    import anthropic
    client = anthropic.Anthropic(api_key=ANTHROPIC_KEY)
    msg = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=max_tokens,
        system=system,
        messages=[{"role": "user", "content": user}],
    )
    return msg.content[0].text.strip()


async def _check_ollama_model(model: str) -> bool:
    """Check whether an Ollama model is available locally."""
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            r = await client.get(f"{OLLAMA_BASE}/api/tags")
            tags = r.json().get("models", [])
            names = [t["name"] for t in tags]
            # Match on base name (e.g. llama3.3:70b or llama3.3)
            base = model.split(":")[0]
            return any(model == n or base in n for n in names)
    except Exception:
        return False


async def ai_reason(
    tool_name: str,
    system: str,
    user: str,
    max_tokens: int = 600,
) -> tuple[str, str]:
    """
    Route to correct backend and model.
    Returns (result_text, model_used).
    """
    preferred_model = TOOL_MODEL_MAP.get(tool_name, "llama3.3:70b")
    lite_model = LITE_MODEL_MAP.get(tool_name, "llama3.2:3b")

    if BACKEND == "anthropic":
        text = await _anthropic_chat(system, user, max_tokens)
        return text, "claude-sonnet-4-20250514"

    if BACKEND == "github":
        text = await _github_chat(GITHUB_MODEL, system, user, max_tokens)
        return text, GITHUB_MODEL

    if BACKEND == "ollama":
        # Try preferred, fallback to lite
        if await _check_ollama_model(preferred_model):
            try:
                text = await _ollama_chat(preferred_model, system, user, max_tokens)
                return text, preferred_model
            except Exception as exc:
                if preferred_model == lite_model or not await _check_ollama_model(lite_model):
                    raise
                print(f"[SENTINEL] {preferred_model} failed ({exc}), using lite: {lite_model}", file=sys.stderr)
                text = await _ollama_chat(lite_model, system, user, max_tokens)
                return text, f"{lite_model} (lite)"
        if await _check_ollama_model(lite_model):
            print(f"[SENTINEL] {preferred_model} not found, using lite: {lite_model}", file=sys.stderr)
            text = await _ollama_chat(lite_model, system, user, max_tokens)
            return text, f"{lite_model} (lite)"
        else:
            raise RuntimeError(
                f"No Ollama model available for {tool_name}. "
                f"Run: ollama pull {preferred_model}"
            )

    # BACKEND == "auto": try Ollama first, fall back to Anthropic
    if await _check_ollama_model(preferred_model):
        try:
            text = await _ollama_chat(preferred_model, system, user, max_tokens)
            return text, preferred_model
        except Exception as exc:
            if preferred_model != lite_model and await _check_ollama_model(lite_model):
                print(f"[SENTINEL] {preferred_model} failed ({exc}), using lite: {lite_model}", file=sys.stderr)
                text = await _ollama_chat(lite_model, system, user, max_tokens)
                return text, f"{lite_model} (lite)"
            if not ANTHROPIC_KEY:
                raise
    elif await _check_ollama_model(lite_model):
        text = await _ollama_chat(lite_model, system, user, max_tokens)
        return text, f"{lite_model} (lite)"
    elif ANTHROPIC_KEY:
        print(f"[SENTINEL] Ollama unavailable, falling back to Anthropic API", file=sys.stderr)
        text = await _anthropic_chat(system, user, max_tokens)
        return text, "claude-sonnet-4-20250514 (fallback)"
    elif GITHUB_KEY:
        print(f"[SENTINEL] Ollama unavailable, falling back to GitHub model {GITHUB_MODEL}", file=sys.stderr)
        text = await _github_chat(GITHUB_MODEL, system, user, max_tokens)
        return text, f"{GITHUB_MODEL} (fallback)"
    else:
        raise RuntimeError(
            "No AI backend available. Either start Ollama or set ANTHROPIC_API_KEY or GITHUB_API_KEY."
        )


# ═════════════════════════════════════════════════════════════════════════════
# NEWS2 SCORING (unchanged — pure arithmetic, no AI needed)
# ═════════════════════════════════════════════════════════════════════════════

def _news2_score(vitals: dict) -> dict:
    score = 0
    breakdown = {}

    rr = vitals.get("resp_rate", 16)
    s = 3 if rr <= 8 else (1 if rr <= 11 else (0 if rr <= 20 else (2 if rr <= 24 else 3)))
    score += s; breakdown["resp_rate"] = s

    spo2 = vitals.get("spo2", 97)
    s = 3 if spo2 <= 91 else (2 if spo2 <= 93 else (1 if spo2 <= 95 else 0))
    score += s; breakdown["spo2"] = s

    sbp = vitals.get("systolic_bp", 120)
    s = 3 if sbp <= 90 else (2 if sbp <= 100 else (1 if sbp <= 110 else (0 if sbp <= 219 else 3)))
    score += s; breakdown["systolic_bp"] = s

    hr = vitals.get("heart_rate", 72)
    s = 3 if hr <= 40 else (1 if hr <= 50 else (0 if hr <= 90 else (1 if hr <= 110 else (2 if hr <= 130 else 3))))
    score += s; breakdown["heart_rate"] = s

    temp = vitals.get("temperature", 37.0)
    s = 3 if temp <= 35.0 else (1 if temp <= 36.0 else (0 if temp <= 38.0 else (1 if temp <= 39.0 else 2)))
    score += s; breakdown["temperature"] = s

    avpu = vitals.get("avpu", 0)
    s = 3 if avpu > 0 else 0
    score += s; breakdown["consciousness"] = s

    on_o2 = vitals.get("on_supplemental_o2", False)
    s = 2 if on_o2 else 0
    score += s; breakdown["on_o2"] = s

    band = "LOW" if score <= 4 else ("MEDIUM" if score <= 6 else "HIGH")
    freq = {
        "LOW": "Minimum 12-hourly monitoring",
        "MEDIUM": "Minimum 1-hourly monitoring",
        "HIGH": "Continuous monitoring — consider ICU/HDU transfer",
    }[band]

    return {"total": score, "band": band, "recommended_monitoring": freq, "sub_scores": breakdown}


# ═════════════════════════════════════════════════════════════════════════════
# TOOL DEFINITIONS (same as original server — kept concise here)
# ═════════════════════════════════════════════════════════════════════════════

@server.list_tools()
async def list_tools() -> list[types.Tool]:
    return [
        types.Tool(
            name="assess_deterioration_risk",
            description="Core SENTINEL tool. Computes NEWS2 + AI narrative risk assessment. Uses llama3.3:70b locally.",
            inputSchema={
                "type": "object",
                "properties": {
                    "patient_id": {"type": "string"},
                    "vitals": {
                        "type": "object",
                        "properties": {
                            "resp_rate": {"type": "number"},
                            "spo2": {"type": "number"},
                            "systolic_bp": {"type": "number"},
                            "heart_rate": {"type": "number"},
                            "temperature": {"type": "number"},
                            "avpu": {"type": "integer"},
                            "on_supplemental_o2": {"type": "boolean"},
                        },
                        "required": ["resp_rate", "spo2", "systolic_bp", "heart_rate", "temperature"],
                    },
                    "clinical_context": {"type": "string"},
                    "trend_data": {"type": "array", "items": {"type": "object"}},
                },
                "required": ["patient_id", "vitals", "clinical_context"],
            },
        ),
        types.Tool(
            name="analyze_vital_trends",
            description="Time-series trajectory analysis. Uses DeepSeek-R1:14b chain-of-thought reasoning.",
            inputSchema={
                "type": "object",
                "properties": {
                    "patient_id": {"type": "string"},
                    "vital_series": {
                        "type": "array",
                        "items": {"type": "object", "properties": {"timestamp": {"type": "string"}, "vitals": {"type": "object"}}, "required": ["timestamp", "vitals"]},
                        "minItems": 2,
                    },
                    "clinical_context": {"type": "string"},
                },
                "required": ["patient_id", "vital_series", "clinical_context"],
            },
        ),
        types.Tool(
            name="generate_clinical_alert",
            description="SBAR alert generation. Uses MedLlama3:8b for clinical terminology.",
            inputSchema={
                "type": "object",
                "properties": {
                    "patient_id": {"type": "string"},
                    "assessment_summary": {"type": "string"},
                    "news2_score": {"type": "integer"},
                    "risk_band": {"type": "string", "enum": ["LOW", "MEDIUM", "HIGH"]},
                    "clinical_context": {"type": "string"},
                    "recipient_role": {"type": "string", "enum": ["rapid_response_team", "attending_physician", "charge_nurse", "icu_fellow"]},
                },
                "required": ["patient_id", "assessment_summary", "news2_score", "risk_band", "clinical_context", "recipient_role"],
            },
        ),
        types.Tool(
            name="suggest_intervention_pathway",
            description="Evidence-based intervention pathway. Uses llama3.3:70b for clinical evidence recall.",
            inputSchema={
                "type": "object",
                "properties": {
                    "patient_id": {"type": "string"},
                    "suspected_syndrome": {"type": "string"},
                    "news2_score": {"type": "integer"},
                    "risk_band": {"type": "string"},
                    "clinical_context": {"type": "string"},
                    "available_resources": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["patient_id", "suspected_syndrome", "news2_score", "risk_band", "clinical_context"],
            },
        ),
        types.Tool(
            name="create_handoff_brief",
            description="Shift handoff brief. Uses Qwen2.5:14b for long-context synthesis.",
            inputSchema={
                "type": "object",
                "properties": {
                    "patient_id": {"type": "string"},
                    "patient_summary": {"type": "object"},
                    "current_vitals": {"type": "object"},
                    "news2_score": {"type": "integer"},
                    "risk_band": {"type": "string"},
                    "active_concerns": {"type": "array", "items": {"type": "string"}},
                    "recent_interventions": {"type": "array", "items": {"type": "string"}},
                    "pending_tasks": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["patient_id", "patient_summary", "current_vitals", "news2_score", "risk_band"],
            },
        ),
        types.Tool(
            name="screen_medication_conflicts",
            description="Clinical-status medication screening. Uses Phi-4:14b.",
            inputSchema={
                "type": "object",
                "properties": {
                    "patient_id": {"type": "string"},
                    "medication_list": {"type": "array", "items": {"type": "object", "properties": {"name": {"type": "string"}, "dose": {"type": "string"}, "route": {"type": "string"}, "frequency": {"type": "string"}}, "required": ["name", "dose"]}},
                    "current_vitals": {"type": "object"},
                    "clinical_context": {"type": "string"},
                    "lab_flags": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["patient_id", "medication_list", "current_vitals", "clinical_context"],
            },
        ),
    ]


# ═════════════════════════════════════════════════════════════════════════════
# TOOL HANDLERS
# ═════════════════════════════════════════════════════════════════════════════

@server.call_tool()
async def call_tool(name: str, arguments: dict[str, Any]) -> list[types.TextContent]:

    JSON_SYSTEM = "You are a clinical AI assistant. Respond ONLY with valid JSON. No markdown fences, no preamble."

    # ── assess_deterioration_risk ─────────────────────────────────────────
    if name == "assess_deterioration_risk":
        pid       = arguments["patient_id"]
        vitals    = arguments["vitals"]
        context   = arguments["clinical_context"]
        trend     = arguments.get("trend_data", [])
        news2     = _news2_score(vitals)

        trend_txt = ""
        if trend:
            rows = [
                f"  {t.get('timestamp','?')}: HR={t.get('vitals',{}).get('heart_rate','?')}, "
                f"BP={t.get('vitals',{}).get('systolic_bp','?')}, RR={t.get('vitals',{}).get('resp_rate','?')}, "
                f"SpO2={t.get('vitals',{}).get('spo2','?')}%"
                for t in trend[-4:]
            ]
            trend_txt = "\n".join(rows)

        prompt = f"""Vitals: HR={vitals.get('heart_rate')}, BP={vitals.get('systolic_bp')}, RR={vitals.get('resp_rate')}, SpO2={vitals.get('spo2')}%, T={vitals.get('temperature')}°C, AVPU={vitals.get('avpu',0)}, O2={vitals.get('on_supplemental_o2',False)}
NEWS2: {news2['total']} ({news2['band']})
Trend:\n{trend_txt or '  Not provided'}
Context: {context}

Return JSON with keys: syndrome (string), urgency ("Immediate"|"Urgent"|"Monitor"), narrative_reasoning (string, max 150 words), silent_danger_flag (bool), confidence_note (string)."""

        raw, model_used = await ai_reason(name, JSON_SYSTEM, prompt, 400)
        try:
            ai = json.loads(raw)
        except Exception:
            ai = {"narrative_reasoning": raw, "syndrome": "unknown", "urgency": "Urgent", "silent_danger_flag": False}

        result = {
            "patient_id": pid,
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "model_used": model_used,
            "news2": news2,
            "ai_assessment": ai,
            "sentinel_summary": {
                "risk_band": news2["band"],
                "score": news2["total"],
                "urgency": ai.get("urgency", "Urgent"),
                "suspected_syndrome": ai.get("syndrome", "unknown"),
                "narrative": ai.get("narrative_reasoning", ""),
                "silent_danger": ai.get("silent_danger_flag", False),
                "monitoring": news2["recommended_monitoring"],
            },
        }
        return [types.TextContent(type="text", text=json.dumps(result, indent=2))]

    # ── analyze_vital_trends ─────────────────────────────────────────────
    elif name == "analyze_vital_trends":
        pid    = arguments["patient_id"]
        series = arguments["vital_series"]
        ctx    = arguments["clinical_context"]

        rows = "\n".join(
            f"  {s['timestamp']}: HR={s['vitals'].get('heart_rate','?')}, BP={s['vitals'].get('systolic_bp','?')}, "
            f"RR={s['vitals'].get('resp_rate','?')}, SpO2={s['vitals'].get('spo2','?')}%, T={s['vitals'].get('temperature','?')}°C"
            for s in series
        )

        # Compute raw deltas
        first, last = series[0]["vitals"], series[-1]["vitals"]
        deltas = {k: round(last.get(k, 0) - first.get(k, 0), 1)
                  for k in ["heart_rate", "systolic_bp", "resp_rate", "spo2", "temperature"]
                  if first.get(k) is not None and last.get(k) is not None}

        prompt = f"""Vital sign time series ({len(series)} readings):
{rows}

Deltas (last minus first): {json.dumps(deltas)}
Clinical context: {ctx}

Return JSON: trajectory ("IMPROVING"|"STABLE"|"SLOW_DETERIORATION"|"RAPID_DETERIORATION"), narrative (2-3 sentences), inflection_points (list of strings), time_to_concern_hours (int or null), pattern_label (e.g. "gradual_tachycardia")"""

        raw, model = await ai_reason(name, JSON_SYSTEM, prompt, 350)
        try:
            ai = json.loads(raw)
        except Exception:
            ai = {"trajectory": "UNKNOWN", "narrative": raw}

        result = {
            "patient_id": pid,
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "model_used": model,
            "readings_analyzed": len(series),
            "computed_deltas": deltas,
            "trend_analysis": ai,
        }
        return [types.TextContent(type="text", text=json.dumps(result, indent=2))]

    # ── generate_clinical_alert ───────────────────────────────────────────
    elif name == "generate_clinical_alert":
        pid       = arguments["patient_id"]
        summary   = arguments["assessment_summary"]
        score     = arguments["news2_score"]
        band      = arguments["risk_band"]
        ctx       = arguments["clinical_context"]
        recipient = arguments["recipient_role"]

        prompt = f"""Write an SBAR clinical alert for {recipient.replace('_',' ')}.
Patient {pid} | NEWS2={score} ({band}) | Context: {ctx} | Assessment: {summary}

Format: SITUATION: ... BACKGROUND: ... ASSESSMENT: ... RECOMMENDATION: (3 bullets tailored to {recipient.replace('_',' ')})
Under 150 words. Be specific and clinical."""

        raw, model = await ai_reason(name, "You are a senior clinical nurse writing an escalation call. Be precise and professional.", prompt, 350)

        result = {
            "patient_id": pid,
            "generated_at": datetime.utcnow().isoformat() + "Z",
            "model_used": model,
            "recipient_role": recipient,
            "news2_score": score,
            "risk_band": band,
            "urgency_color": {"LOW": "green", "MEDIUM": "amber", "HIGH": "red"}.get(band, "red"),
            "sbar_alert": raw,
        }
        return [types.TextContent(type="text", text=json.dumps(result, indent=2))]

    # ── suggest_intervention_pathway ─────────────────────────────────────
    elif name == "suggest_intervention_pathway":
        pid       = arguments["patient_id"]
        syndrome  = arguments["suspected_syndrome"]
        score     = arguments["news2_score"]
        band      = arguments["risk_band"]
        ctx       = arguments["clinical_context"]
        resources = arguments.get("available_resources", ["iv_access"])

        prompt = f"""Patient {pid} | Syndrome: {syndrome} | NEWS2={score} ({band}) | Resources: {', '.join(resources)}
Context: {ctx}

Return JSON: immediate_actions (list), urgent_actions (list), monitoring_escalation (list), investigations_to_order (list), hold_or_review_medications (list), escalation_trigger (string), evidence_basis (string), caution_notes (list)
Max 8 items per list. Decision-support only."""

        raw, model = await ai_reason(name, JSON_SYSTEM, prompt, 600)
        try:
            pathway = json.loads(raw)
        except Exception:
            pathway = {"immediate_actions": [raw]}

        result = {
            "patient_id": pid,
            "generated_at": datetime.utcnow().isoformat() + "Z",
            "model_used": model,
            "suspected_syndrome": syndrome,
            "disclaimer": "Decision-support only. All clinical decisions require licensed clinician review.",
            "intervention_pathway": pathway,
        }
        return [types.TextContent(type="text", text=json.dumps(result, indent=2))]

    # ── create_handoff_brief ──────────────────────────────────────────────
    elif name == "create_handoff_brief":
        pid      = arguments["patient_id"]
        pt       = arguments["patient_summary"]
        vitals   = arguments["current_vitals"]
        score    = arguments["news2_score"]
        band     = arguments["risk_band"]
        concerns = arguments.get("active_concerns", [])
        rx_done  = arguments.get("recent_interventions", [])
        pending  = arguments.get("pending_tasks", [])

        prompt = f"""Write a shift handoff brief (under 200 words, 60-second read).
Use only the synthetic patient ID ({pid}); do not invent names, initials, room numbers, MRNs, dates of birth, addresses, or other identifiers.
Patient: {pt.get('age','?')}y/o {pt.get('sex','?')}, {pt.get('admission_reason','unknown')}, POD {pt.get('post_op_day','N/A')}. Allergies: {', '.join(pt.get('allergies',['NKDA']))}.
Vitals: HR={vitals.get('heart_rate','?')}, BP={vitals.get('systolic_bp','?')}, RR={vitals.get('resp_rate','?')}, SpO2={vitals.get('spo2','?')}%, T={vitals.get('temperature','?')}°C. NEWS2={score} ({band}).
Concerns: {', '.join(concerns) or 'None'}. Done: {', '.join(rx_done) or 'None'}. Pending: {', '.join(pending) or 'None'}.
Include: one-line headline, 3-sentence narrative, 2-3 watch-fors, pending checklist."""

        raw, model = await ai_reason(name, "Charge nurse writing a professional handoff. Clear and concise.", prompt, 400)

        result = {
            "patient_id": pid,
            "generated_at": datetime.utcnow().isoformat() + "Z",
            "model_used": model,
            "news2_at_handoff": score,
            "risk_band": band,
            "shift_handoff_brief": raw,
        }
        return [types.TextContent(type="text", text=json.dumps(result, indent=2))]

    # ── screen_medication_conflicts ───────────────────────────────────────
    elif name == "screen_medication_conflicts":
        pid      = arguments["patient_id"]
        meds     = arguments["medication_list"]
        vitals   = arguments["current_vitals"]
        ctx      = arguments["clinical_context"]
        labs     = arguments.get("lab_flags", [])

        med_str = "\n".join(f"  - {m['name']} {m.get('dose','')} {m.get('route','')} {m.get('frequency','')}" for m in meds)

        prompt = f"""Screen medications vs clinical status (NOT just drug-drug interactions).
Meds:\n{med_str}
Vitals: HR={vitals.get('heart_rate','?')}, BP={vitals.get('systolic_bp','?')}, SpO2={vitals.get('spo2','?')}%, T={vitals.get('temperature','?')}°C
Labs: {', '.join(labs) or 'None flagged'}
Context: {ctx}

Return JSON: high_concern (list of {{med,concern,mechanism,recommendation}}), moderate_concern (same), low_concern (list), safe_to_continue (list), overall_risk ("LOW"|"MODERATE"|"HIGH"), summary (string)"""

        raw, model = await ai_reason(name, JSON_SYSTEM, prompt, 600)
        try:
            screen = json.loads(raw)
        except Exception:
            screen = {"summary": raw, "overall_risk": "UNKNOWN"}

        result = {
            "patient_id": pid,
            "screened_at": datetime.utcnow().isoformat() + "Z",
            "model_used": model,
            "medications_reviewed": len(meds),
            "disclaimer": "Medication screening is decision-support only. Changes require prescriber authorisation.",
            "screening_result": screen,
        }
        return [types.TextContent(type="text", text=json.dumps(result, indent=2))]

    else:
        return [types.TextContent(type="text", text=json.dumps({"error": f"Unknown tool: {name}"}))]


# ═════════════════════════════════════════════════════════════════════════════
# ENTRYPOINT
# ═════════════════════════════════════════════════════════════════════════════

async def main():
    print(f"[SENTINEL] Starting MCP server | backend={BACKEND} | ollama={OLLAMA_BASE}", file=sys.stderr)
    async with mcp.server.stdio.stdio_server() as (read, write):
        await server.run(
            read, write,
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
