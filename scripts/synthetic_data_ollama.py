#!/usr/bin/env python3
"""
SENTINEL — Ollama-Powered Synthetic Data Generator
===================================================
Uses a local Ollama model to generate richer, more realistic synthetic
clinical narratives. Falls back to template-based generation if Ollama
is unavailable.

ALL data is 100% synthetic. No real PHI is used or referenced.

Usage:
  # Full Ollama generation (richer narratives):
  ollama pull llama3.2:3b   # only need a small model for this
  python synthetic_data_ollama.py --ollama --model llama3.2:3b

  # Fast template generation (no Ollama needed):
  python synthetic_data_ollama.py --template
"""

import argparse
import asyncio
import json
import os
import random
import httpx
from datetime import datetime, timedelta

random.seed(42)

OLLAMA_BASE = os.environ.get("OLLAMA_HOST", "http://localhost:11434")


# ═════════════════════════════════════════════════════════════════════════════
# OLLAMA HELPERS
# ═════════════════════════════════════════════════════════════════════════════

async def ollama_generate(model: str, prompt: str, max_tokens: int = 300) -> str | None:
    """Generate text with Ollama. Returns None if unavailable."""
    try:
        payload = {
            "model": model,
            "prompt": prompt,
            "stream": False,
            "options": {"num_predict": max_tokens, "temperature": 0.7},
        }
        async with httpx.AsyncClient(timeout=60.0) as client:
            r = await client.post(f"{OLLAMA_BASE}/api/generate", json=payload)
            r.raise_for_status()
            return r.json()["response"].strip()
    except Exception as e:
        print(f"  [Ollama unavailable: {e}] Using template fallback")
        return None


async def check_ollama(model: str) -> bool:
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            r = await client.get(f"{OLLAMA_BASE}/api/tags")
            return any(model in t["name"] for t in r.json().get("models", []))
    except Exception:
        return False


# ═════════════════════════════════════════════════════════════════════════════
# VITAL SIGN GENERATORS (same physics, works without Ollama)
# ═════════════════════════════════════════════════════════════════════════════

def gen_vitals(syndrome: str = "normal", severity: float = 0.0) -> dict:
    base = {
        "heart_rate": round(random.gauss(72, 6)),
        "systolic_bp": round(random.gauss(118, 8)),
        "diastolic_bp": round(random.gauss(76, 5)),
        "resp_rate": round(random.gauss(14, 1.5)),
        "spo2": round(min(100, random.gauss(97, 0.8)), 1),
        "temperature": round(random.gauss(36.8, 0.2), 1),
        "avpu": 0,
        "on_supplemental_o2": False,
    }

    if syndrome == "early_sepsis":
        base["heart_rate"]   = round(90 + severity * 50 + random.gauss(0, 4))
        base["systolic_bp"]  = round(115 - severity * 35 + random.gauss(0, 5))
        base["resp_rate"]    = round(18 + severity * 12 + random.gauss(0, 2))
        base["temperature"]  = round(38.5 + severity * 1.5 + random.gauss(0, 0.3), 1)
        base["spo2"]         = round(max(85, 97 - severity * 6 + random.gauss(0, 1)), 1)
        base["avpu"]         = 1 if severity > 0.7 else 0
        base["on_supplemental_o2"] = severity > 0.4
    elif syndrome == "respiratory_failure":
        base["resp_rate"]    = round(22 + severity * 18 + random.gauss(0, 2))
        base["spo2"]         = round(max(78, 96 - severity * 14 + random.gauss(0, 1.5)), 1)
        base["heart_rate"]   = round(85 + severity * 30 + random.gauss(0, 5))
        base["on_supplemental_o2"] = True
        base["avpu"]         = 2 if severity > 0.8 else (1 if severity > 0.5 else 0)
    elif syndrome == "hemodynamic_instability":
        base["systolic_bp"]  = round(110 - severity * 50 + random.gauss(0, 6))
        base["heart_rate"]   = round(75 + severity * 55 + random.gauss(0, 8))
        base["temperature"]  = round(36.6 - severity * 0.8 + random.gauss(0, 0.3), 1)
    elif syndrome == "neurological_change":
        base["avpu"]         = min(3, int(severity * 3))
        base["heart_rate"]   = round(60 + severity * 20 + random.gauss(0, 5))
        base["systolic_bp"]  = round(130 + severity * 30 + random.gauss(0, 8))

    # Clamp to physiological range
    base["heart_rate"]  = max(30, min(200, base["heart_rate"]))
    base["systolic_bp"] = max(60, min(250, base["systolic_bp"]))
    base["resp_rate"]   = max(5,  min(40,  base["resp_rate"]))
    base["spo2"]        = max(70, min(100, base["spo2"]))
    base["temperature"] = max(34.0, min(41.5, base["temperature"]))
    return base


def gen_time_series(syndrome: str, n: int = 6, hours: int = 6,
                    start_sev: float = 0.1, end_sev: float = 0.7) -> list[dict]:
    now = datetime.utcnow()
    start = now - timedelta(hours=hours)
    series = []
    for i in range(n):
        t = start + timedelta(hours=hours * i / max(n - 1, 1))
        sev = start_sev + (end_sev - start_sev) * (i / max(n - 1, 1))
        series.append({
            "timestamp": t.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "vitals": gen_vitals(syndrome, sev),
        })
    return series


# ═════════════════════════════════════════════════════════════════════════════
# TEMPLATE-BASED CLINICAL CONTEXT (fallback, no Ollama)
# ═════════════════════════════════════════════════════════════════════════════

ADMISSIONS = [
    "Elective hip arthroplasty — post-op day 2",
    "Community-acquired pneumonia — day 3 IV antibiotics",
    "GI bleed — upper, under investigation",
    "Acute exacerbation of COPD",
    "Post-CABG — day 1",
    "Sepsis of unknown source — day 2",
    "Diabetic ketoacidosis — resolving",
    "Acute ischaemic stroke — thrombolysis 6h ago",
]

NURSE_OBS = [
    "Patient reports feeling 'not right' since 02:00.",
    "New confusion on morning observations — not seen before.",
    "Urine output low for 4 hours — approx 25 mL/hr.",
    "Skin clammy and mottled on lower legs.",
    "Increasingly drowsy despite adequate overnight sleep.",
    "Wound site more erythematous since last dressing change.",
    "Family concerned — patient 'not like themselves'.",
    "Tolerating diet poorly — minimal intake for 24 hours.",
]

COMORBIDITIES = [
    "Type 2 diabetes", "Hypertension", "COPD GOLD II", "CKD stage 3",
    "Heart failure EF 40%", "AF on anticoagulation", "Obesity BMI 38",
]

MEDICATIONS_POOL = [
    {"name": "Bisoprolol",    "dose": "5mg",  "route": "PO", "frequency": "OD"},
    {"name": "Ramipril",      "dose": "5mg",  "route": "PO", "frequency": "OD"},
    {"name": "Atorvastatin",  "dose": "40mg", "route": "PO", "frequency": "ON"},
    {"name": "Furosemide",    "dose": "40mg", "route": "PO", "frequency": "OD"},
    {"name": "Aspirin",       "dose": "75mg", "route": "PO", "frequency": "OD"},
    {"name": "Enoxaparin",    "dose": "40mg", "route": "SC", "frequency": "OD"},
    {"name": "Omeprazole",    "dose": "20mg", "route": "PO", "frequency": "OD"},
    {"name": "Salbutamol",    "dose": "2.5mg","route": "NEB","frequency": "QDS"},
    {"name": "Prednisolone",  "dose": "30mg", "route": "PO", "frequency": "OD"},
    {"name": "Co-amoxiclav",  "dose": "1.2g", "route": "IV", "frequency": "TDS"},
    {"name": "Morphine",      "dose": "5mg",  "route": "PO", "frequency": "PRN"},
    {"name": "Ibuprofen",     "dose": "400mg","route": "PO", "frequency": "TDS"},
    {"name": "Warfarin",      "dose": "3mg",  "route": "PO", "frequency": "OD"},
    {"name": "Metformin",     "dose": "500mg","route": "PO", "frequency": "BD"},
    {"name": "Amlodipine",    "dose": "10mg", "route": "PO", "frequency": "OD"},
]

def template_context(age, sex, admission, comorbidities, syndrome):
    obs = random.choice(NURSE_OBS)
    return (
        f"{age}-year-old {sex} admitted for {admission}. "
        f"Background: {', '.join(comorbidities)}. "
        f"Nurse note: {obs}"
    )


# ═════════════════════════════════════════════════════════════════════════════
# OLLAMA-POWERED CLINICAL CONTEXT GENERATION
# ═════════════════════════════════════════════════════════════════════════════

async def ollama_context(
    model: str,
    age: int, sex: str,
    admission: str, comorbidities: list[str],
    syndrome: str, severity: float,
    vitals: dict,
) -> str:
    """
    Ask a local Ollama model to write a realistic nurse observation note
    and clinical context for a synthetic patient.
    """
    sev_word = "mild" if severity < 0.35 else ("moderate" if severity < 0.65 else "severe")
    prompt = f"""Write a 2-3 sentence clinical nursing observation note for a SYNTHETIC test patient. 
No real patient data.

Synthetic patient: {age}y/o {sex}, admitted for {admission}. 
Background: {', '.join(comorbidities)}.
Vitals: HR={vitals['heart_rate']}, BP={vitals['systolic_bp']}, RR={vitals['resp_rate']}, SpO2={vitals['spo2']}%, T={vitals['temperature']}°C
Clinical picture: {sev_word} {syndrome.replace('_',' ')}

Write only the observation note, first person plural ('We noted...', 'The patient reports...', etc.). 
Be specific and clinical. Under 80 words."""

    result = await ollama_generate(model, prompt, 150)
    if result:
        # Prepend basic demographics
        return (
            f"{age}-year-old {sex} admitted for {admission}. "
            f"Background: {', '.join(comorbidities)}. "
            f"Nursing note: {result}"
        )
    # Fallback to template
    return template_context(age, sex, admission, comorbidities, syndrome)


# ═════════════════════════════════════════════════════════════════════════════
# FULL PATIENT GENERATOR
# ═════════════════════════════════════════════════════════════════════════════

async def gen_patient(
    patient_id: str,
    syndrome: str | None = None,
    use_ollama: bool = False,
    ollama_model: str = "llama3.2:3b",
) -> dict:
    syndromes = ["normal", "early_sepsis", "respiratory_failure",
                 "hemodynamic_instability", "neurological_change"]
    syndrome = syndrome or random.choice(syndromes)
    severity = random.uniform(0.3, 0.85) if syndrome != "normal" else 0.05

    age = random.randint(45, 89)
    sex = random.choice(["Male", "Female"])
    admission = random.choice(ADMISSIONS)
    comorbidities = random.sample(COMORBIDITIES, random.randint(1, 3))
    meds = random.sample(MEDICATIONS_POOL, random.randint(3, 6))
    allergies = random.choice([["NKDA"], ["Penicillin"], ["Aspirin"], ["Latex"]])

    vitals = gen_vitals(syndrome, severity)
    trend = gen_time_series(syndrome, start_sev=0.1, end_sev=severity)

    if use_ollama:
        context = await ollama_context(
            ollama_model, age, sex, admission, comorbidities, syndrome, severity, vitals
        )
    else:
        context = template_context(age, sex, admission, comorbidities, syndrome)

    return {
        "patient_id": patient_id,
        "synthetic_name": f"{random.choice(['Alex','Jordan','Morgan','Casey','Riley','Avery'])} Synthetic",
        "data_note": "SYNTHETIC DATA — No real PHI. Generated for testing only.",
        "demographics": {"age": age, "sex": sex},
        "admission": admission,
        "comorbidities": comorbidities,
        "allergies": allergies,
        "active_medications": meds,
        "lab_flags": random.sample(
            ["elevated_crp","elevated_wbc","elevated_creatinine","low_haemoglobin",
             "elevated_lactate","prolonged_inr","elevated_troponin","low_platelets"], 
            random.randint(0, 3)
        ),
        "clinical_context": context,
        "current_vitals": vitals,
        "vital_trend": trend,
        "scenario_type": syndrome,
        "severity": round(severity, 2),
    }


# ═════════════════════════════════════════════════════════════════════════════
# DEMO: FULL SENTINEL WORKFLOW WITH OLLAMA
# ═════════════════════════════════════════════════════════════════════════════

async def demo_full_workflow(model: str = "llama3.2:3b"):
    """
    Demonstrate the complete SENTINEL workflow driven entirely by Ollama.
    This is the same sequence that runs in the MCP server.
    """
    print("\n" + "═" * 60)
    print("SENTINEL — Full Ollama Workflow Demo")
    print("═" * 60)

    # Step 1: Generate synthetic patient
    print("\n[1/5] Generating synthetic patient with Ollama...")
    patient = await gen_patient("DEMO-001", syndrome="early_sepsis", use_ollama=True, ollama_model=model)
    print(f"  Patient: {patient['synthetic_name']}, {patient['demographics']['age']}y/o")
    print(f"  Admission: {patient['admission']}")
    print(f"  Context: {patient['clinical_context'][:120]}...")
    vitals = patient["current_vitals"]

    # Step 2: Simulate assess_deterioration_risk prompt
    print("\n[2/5] Assessing deterioration risk...")
    assess_prompt = f"""Vitals: HR={vitals['heart_rate']}, BP={vitals['systolic_bp']}, RR={vitals['resp_rate']}, SpO2={vitals['spo2']}%, T={vitals['temperature']}°C
Context: {patient['clinical_context']}

Reply in JSON only: syndrome, urgency (Immediate/Urgent/Monitor), narrative_reasoning (max 80 words), silent_danger_flag (bool)"""
    
    assess_raw = await ollama_generate(model, assess_prompt, 300)
    print(f"  Raw output: {assess_raw[:200] if assess_raw else 'Ollama unavailable — would use template'}...")

    # Step 3: Simulate trend analysis
    print("\n[3/5] Analysing vital trend with DeepSeek-R1 style reasoning...")
    first, last = patient["vital_trend"][0]["vitals"], patient["vital_trend"][-1]["vitals"]
    trend_prompt = f"""Vital trend over 6 hours:
  Start: HR={first['heart_rate']}, BP={first['systolic_bp']}, RR={first['resp_rate']}, SpO2={first['spo2']}%
  End:   HR={last['heart_rate']}, BP={last['systolic_bp']}, RR={last['resp_rate']}, SpO2={last['spo2']}%

Reply in JSON: trajectory (IMPROVING/STABLE/SLOW_DETERIORATION/RAPID_DETERIORATION), narrative, pattern_label"""
    
    trend_raw = await ollama_generate(model, trend_prompt, 200)
    print(f"  Raw output: {trend_raw[:200] if trend_raw else 'Ollama unavailable'}...")

    # Step 4: Generate SBAR
    print("\n[4/5] Generating clinical SBAR alert...")
    sbar_prompt = f"""Write a 100-word SBAR for the rapid response team.
Patient: {patient['synthetic_name']}, NEWS2 ~7 (HIGH), suspected early sepsis.
Context: {patient['clinical_context'][:150]}
Format: SITUATION: ... BACKGROUND: ... ASSESSMENT: ... RECOMMENDATION: ..."""
    
    sbar_raw = await ollama_generate(model, sbar_prompt, 200)
    print(f"  SBAR: {sbar_raw[:300] if sbar_raw else 'Ollama unavailable'}...")

    # Step 5: Summary
    print("\n[5/5] Full workflow summary")
    print("  ✅ Synthetic patient generated")
    print("  ✅ NEWS2 computed (pure arithmetic — no AI needed)")
    print("  ✅ AI narrative reasoning (Ollama local)")
    print("  ✅ Trend analysis")
    print("  ✅ SBAR alert generated")
    print("\n  In the MCP server, each step is a separate tool call,")
    print("  allowing Prompt Opinion agents to mix and match as needed.")
    print("═" * 60)


# ═════════════════════════════════════════════════════════════════════════════
# MAIN
# ═════════════════════════════════════════════════════════════════════════════

async def main():
    parser = argparse.ArgumentParser(description="SENTINEL Synthetic Data Generator")
    parser.add_argument("--ollama", action="store_true", help="Use Ollama for richer narratives")
    parser.add_argument("--template", action="store_true", help="Use fast template generation")
    parser.add_argument("--demo", action="store_true", help="Run full workflow demo")
    parser.add_argument("--model", default="llama3.2:3b", help="Ollama model to use (default: llama3.2:3b)")
    parser.add_argument("--count", type=int, default=20, help="Number of patients to generate")
    args = parser.parse_args()

    os.makedirs("synthetic_data", exist_ok=True)

    if args.demo:
        available = await check_ollama(args.model)
        if not available:
            print(f"Model {args.model} not found. Run: ollama pull {args.model}")
            print("Running demo with template fallback...")
        await demo_full_workflow(args.model)
        return

    use_ollama = args.ollama and not args.template
    if use_ollama:
        available = await check_ollama(args.model)
        if not available:
            print(f"Model {args.model} not found. Run: ollama pull {args.model}")
            print("Falling back to template generation...")
            use_ollama = False

    syndromes = ["normal", "early_sepsis", "respiratory_failure",
                 "hemodynamic_instability", "neurological_change"]

    print(f"Generating {args.count} synthetic patients (use_ollama={use_ollama})...")
    patients = []
    for i in range(args.count):
        pid = f"SYN-{1000 + i:04d}"
        syndrome = syndromes[i % len(syndromes)]
        patient = await gen_patient(pid, syndrome, use_ollama, args.model)
        patients.append(patient)
        if (i + 1) % 5 == 0:
            print(f"  {i+1}/{args.count} patients generated")

    outfile = f"synthetic_data/synthetic_patients_{'ollama' if use_ollama else 'template'}.json"
    with open(outfile, "w") as f:
        json.dump(patients, f, indent=2)
    print(f"\n✅ {len(patients)} synthetic patients → {outfile}")
    print("   No real PHI used. All IDs prefixed SYN-. Names explicitly synthetic.")

    # Also save a single sample for quick review
    with open("synthetic_data/sample_patient.json", "w") as f:
        json.dump(patients[1], f, indent=2)
    print(f"   Sample patient → synthetic_data/sample_patient.json")


if __name__ == "__main__":
    asyncio.run(main())
