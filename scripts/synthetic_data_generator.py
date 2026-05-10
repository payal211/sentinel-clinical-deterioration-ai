#!/usr/bin/env python3
"""
SENTINEL MCP — Synthetic Patient Data Generator
================================================
Generates realistic synthetic patient datasets for testing SENTINEL.
ALL data is entirely fabricated. No real PHI is used or referenced.

Run: python synthetic_data_generator.py
Output: synthetic_patients.json, test_scenarios.json, vital_time_series.json
"""

import json
import random
import math
from datetime import datetime, timedelta
from typing import Optional

random.seed(42)  # Reproducible


# ═════════════════════════════════════════════════════════════════════════════
# SYNTHETIC NAME / ID GENERATORS (clearly fictional)
# ═════════════════════════════════════════════════════════════════════════════

FAKE_FIRST = ["Alex", "Jordan", "Morgan", "Casey", "Riley", "Avery", "Quinn", "Skyler",
              "Dakota", "Reese", "Finley", "Emerson", "Blake", "Peyton", "Hayden"]
FAKE_LAST = ["Synthetic", "TestCase", "Simdata", "Fakeham", "Demoson", "Placeholder",
             "Testsworth", "Mockford", "Sampleville", "Pilotsen"]

ADMISSION_REASONS = [
    "Elective hip arthroplasty — post-op day 2",
    "Community-acquired pneumonia — day 3 of IV antibiotics",
    "GI bleed — upper, under investigation",
    "Acute exacerbation of COPD",
    "Post-CABG — day 1",
    "Sepsis of unknown source — day 2",
    "Bowel obstruction — conservative management",
    "Diabetic ketoacidosis — resolving",
    "Acute ischemic stroke — TPA given 6 hours ago",
    "Cellulitis of lower limb — IV flucloxacillin",
    "Acute pancreatitis — moderate severity",
    "NSTEMI — managed medically",
]

COMORBIDITIES = [
    "Type 2 diabetes", "Hypertension", "COPD GOLD II", "CKD stage 3",
    "Heart failure (EF 40%)", "AF on anticoagulation", "Obesity (BMI 38)",
    "Hypothyroidism", "OSA on CPAP", "Previous DVT",
]

MEDICATIONS = [
    {"name": "Metformin", "dose": "500mg", "route": "PO", "frequency": "BD"},
    {"name": "Ramipril", "dose": "5mg", "route": "PO", "frequency": "OD"},
    {"name": "Atorvastatin", "dose": "40mg", "route": "PO", "frequency": "ON"},
    {"name": "Amlodipine", "dose": "10mg", "route": "PO", "frequency": "OD"},
    {"name": "Bisoprolol", "dose": "5mg", "route": "PO", "frequency": "OD"},
    {"name": "Furosemide", "dose": "40mg", "route": "PO", "frequency": "OD"},
    {"name": "Aspirin", "dose": "75mg", "route": "PO", "frequency": "OD"},
    {"name": "Enoxaparin", "dose": "40mg", "route": "SC", "frequency": "OD"},
    {"name": "Omeprazole", "dose": "20mg", "route": "PO", "frequency": "OD"},
    {"name": "Salbutamol", "dose": "2.5mg", "route": "NEB", "frequency": "QDS"},
    {"name": "Prednisolone", "dose": "30mg", "route": "PO", "frequency": "OD"},
    {"name": "Co-amoxiclav", "dose": "1.2g", "route": "IV", "frequency": "TDS"},
    {"name": "Morphine", "dose": "5mg", "route": "PO", "frequency": "PRN"},
    {"name": "Ibuprofen", "dose": "400mg", "route": "PO", "frequency": "TDS"},
    {"name": "Warfarin", "dose": "3mg", "route": "PO", "frequency": "OD"},
]

LAB_FLAGS_POOL = [
    "elevated_creatinine", "low_haemoglobin", "elevated_crp", "elevated_wbc",
    "low_platelets", "prolonged_inr", "elevated_lactate", "elevated_troponin",
    "low_sodium", "elevated_potassium", "low_albumin", "elevated_bilirubin",
]

NURSE_OBSERVATIONS = [
    "Patient reports feeling 'not right' since 02:00.",
    "Noticed new confusion when doing morning observations.",
    "Urine output has been low for the past 4 hours — 30 mL/hr.",
    "Patient's skin feels clammy and mottled on legs.",
    "Patient becoming increasingly drowsy despite adequate sleep.",
    "Wound site appears more erythematous since last dressing change.",
    "Patient complaining of worsening chest tightness.",
    "Family at bedside very concerned, reporting patient 'not like themselves'.",
    "Patient pulled out IV line overnight — replaced, but IV access limited.",
    "Tolerating diet poorly — minimal oral intake for 24 hours.",
]


# ═════════════════════════════════════════════════════════════════════════════
# VITAL SIGN GENERATORS
# ═════════════════════════════════════════════════════════════════════════════

def gen_normal_vitals(noise: float = 0.0) -> dict:
    """Generate physiologically normal vital signs with optional noise."""
    return {
        "heart_rate": round(random.gauss(72 + noise * 5, 6), 0),
        "systolic_bp": round(random.gauss(118 + noise * -3, 8), 0),
        "diastolic_bp": round(random.gauss(76, 5), 0),
        "resp_rate": round(random.gauss(14 + noise * 1, 1.5), 0),
        "spo2": round(min(100, random.gauss(97 - noise * 0.5, 0.8)), 1),
        "temperature": round(random.gauss(36.8 + noise * 0.2, 0.2), 1),
        "avpu": 0,
        "on_supplemental_o2": False,
    }


def gen_deteriorating_vitals(syndrome: str, severity: float = 0.5) -> dict:
    """
    Generate vitals for a specific deterioration pattern.
    severity: 0.0 (mild) → 1.0 (severe)
    """
    base = gen_normal_vitals()

    if syndrome == "early_sepsis":
        base["heart_rate"] = round(90 + severity * 50 + random.gauss(0, 4), 0)
        base["systolic_bp"] = round(115 - severity * 35 + random.gauss(0, 5), 0)
        base["resp_rate"] = round(18 + severity * 12 + random.gauss(0, 2), 0)
        base["temperature"] = round(38.5 + severity * 1.5 + random.gauss(0, 0.3), 1)
        base["spo2"] = round(max(85, 97 - severity * 6 + random.gauss(0, 1)), 1)
        base["avpu"] = 1 if severity > 0.7 else 0
        base["on_supplemental_o2"] = severity > 0.4

    elif syndrome == "respiratory_failure":
        base["resp_rate"] = round(22 + severity * 18 + random.gauss(0, 2), 0)
        base["spo2"] = round(max(78, 96 - severity * 14 + random.gauss(0, 1.5)), 1)
        base["heart_rate"] = round(85 + severity * 30 + random.gauss(0, 5), 0)
        base["on_supplemental_o2"] = True
        base["avpu"] = 2 if severity > 0.8 else (1 if severity > 0.5 else 0)

    elif syndrome == "hemodynamic_instability":
        base["systolic_bp"] = round(110 - severity * 50 + random.gauss(0, 6), 0)
        base["heart_rate"] = round(75 + severity * 55 + random.gauss(0, 8), 0)
        base["temperature"] = round(36.6 - severity * 0.8 + random.gauss(0, 0.3), 1)
        base["resp_rate"] = round(16 + severity * 8 + random.gauss(0, 2), 0)

    elif syndrome == "neurological_change":
        base["avpu"] = min(3, int(severity * 3))
        base["heart_rate"] = round(60 + severity * 20 + random.gauss(0, 5), 0)
        base["systolic_bp"] = round(130 + severity * 30 + random.gauss(0, 8), 0)  # Cushing reflex
        base["resp_rate"] = round(14 - severity * 4 + random.gauss(0, 2), 0)

    # Clamp values to physiological range
    base["heart_rate"] = max(30, min(200, base["heart_rate"]))
    base["systolic_bp"] = max(60, min(250, base["systolic_bp"]))
    base["resp_rate"] = max(5, min(40, base["resp_rate"]))
    base["spo2"] = max(70, min(100, base["spo2"]))
    base["temperature"] = max(34.0, min(41.5, base["temperature"]))

    return base


def gen_time_series(
    syndrome: str,
    n_readings: int = 6,
    hours_span: int = 6,
    start_severity: float = 0.1,
    end_severity: float = 0.7,
) -> list[dict]:
    """Generate a time-ordered series of vitals showing trajectory."""
    now = datetime.utcnow()
    start_time = now - timedelta(hours=hours_span)
    series = []
    for i in range(n_readings):
        t = start_time + timedelta(hours=hours_span * i / (n_readings - 1))
        severity = start_severity + (end_severity - start_severity) * (i / (n_readings - 1))
        vitals = gen_deteriorating_vitals(syndrome, severity)
        series.append({
            "timestamp": t.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "vitals": vitals,
        })
    return series


# ═════════════════════════════════════════════════════════════════════════════
# PATIENT GENERATORS
# ═════════════════════════════════════════════════════════════════════════════

def gen_synthetic_patient(patient_id: str, scenario: Optional[str] = None) -> dict:
    """Generate a complete synthetic patient record."""
    age = random.randint(45, 89)
    sex = random.choice(["Male", "Female"])
    first = random.choice(FAKE_FIRST)
    last = random.choice(FAKE_LAST)
    admission = random.choice(ADMISSION_REASONS)
    comorbidities = random.sample(COMORBIDITIES, random.randint(1, 4))
    meds = random.sample(MEDICATIONS, random.randint(3, 7))
    allergies = random.choice([["NKDA"], ["Penicillin"], ["Aspirin", "Ibuprofen"], ["Latex"]])
    post_op_day = random.randint(0, 5) if "post-op" in admission or "post-CABG" in admission else None
    obs = random.choice(NURSE_OBSERVATIONS)
    labs = random.sample(LAB_FLAGS_POOL, random.randint(0, 4))

    clinical_context = (
        f"{age}-year-old {sex} admitted for {admission}. "
        f"Comorbidities: {', '.join(comorbidities)}. "
        + (f"Post-op day {post_op_day}. " if post_op_day is not None else "")
        + f"Nurse note: {obs}"
    )

    scenario = scenario or random.choice(["normal", "early_sepsis", "respiratory_failure",
                                           "hemodynamic_instability", "neurological_change"])
    if scenario == "normal":
        vitals = gen_normal_vitals()
        trend = gen_time_series("early_sepsis", start_severity=0.0, end_severity=0.1)
    else:
        severity = random.uniform(0.4, 0.85)
        vitals = gen_deteriorating_vitals(scenario, severity)
        trend = gen_time_series(scenario, start_severity=0.1, end_severity=severity)

    return {
        "patient_id": patient_id,
        "synthetic_name": f"{first} {last}",
        "data_note": "SYNTHETIC DATA — No real PHI. Generated for testing only.",
        "demographics": {
            "age": age,
            "sex": sex,
            "post_op_day": post_op_day,
        },
        "admission": admission,
        "comorbidities": comorbidities,
        "allergies": allergies,
        "active_medications": meds,
        "lab_flags": labs,
        "clinical_context": clinical_context,
        "current_vitals": vitals,
        "vital_trend": trend,
        "scenario_type": scenario,
    }


# ═════════════════════════════════════════════════════════════════════════════
# PREDEFINED TEST SCENARIOS
# ═════════════════════════════════════════════════════════════════════════════

def build_test_scenarios() -> list[dict]:
    """
    6 rich scenarios covering different SENTINEL use-cases.
    Each includes expected tool calls and expected outputs for QA.
    """
    scenarios = [
        {
            "scenario_id": "SCN-001",
            "label": "Silent Sepsis — Beta-blocker Masking",
            "description": (
                "Post-op patient on bisoprolol. The beta-blocker masks tachycardia. "
                "Traditional NEWS2 = 3 (LOW). But SpO2 trend, new confusion, and CRP spike "
                "tell a different story. SENTINEL should flag this."
            ),
            "patient": {
                "patient_id": "SYN-001",
                "demographics": {"age": 71, "sex": "Male", "post_op_day": 2},
                "admission": "Elective hip arthroplasty — post-op day 2",
                "comorbidities": ["Heart failure (EF 40%)", "Hypertension", "Type 2 diabetes"],
                "allergies": ["Penicillin"],
                "active_medications": [
                    {"name": "Bisoprolol", "dose": "5mg", "route": "PO", "frequency": "OD"},
                    {"name": "Enoxaparin", "dose": "40mg", "route": "SC", "frequency": "OD"},
                    {"name": "Ibuprofen", "dose": "400mg", "route": "PO", "frequency": "TDS"},
                ],
                "lab_flags": ["elevated_crp", "elevated_creatinine", "elevated_wbc"],
                "clinical_context": (
                    "71-year-old male, day 2 post elective right hip arthroplasty. "
                    "On bisoprolol for heart failure. Nurse note: 'Patient seems confused "
                    "this morning — not like himself. Wife says he was completely alert yesterday.' "
                    "Urine output 25 mL/hr last 4 hours. CRP spiked from 45 to 210 overnight."
                ),
                "current_vitals": {
                    "heart_rate": 78,         # Masked by bisoprolol — appears normal
                    "systolic_bp": 102,        # Slightly low but not alarming in isolation
                    "diastolic_bp": 64,
                    "resp_rate": 20,
                    "spo2": 94,
                    "temperature": 38.4,
                    "avpu": 1,                 # Responsive to voice — new change
                    "on_supplemental_o2": False,
                },
                "vital_trend": gen_time_series("early_sepsis", start_severity=0.1, end_severity=0.55),
            },
            "expected_tools": ["assess_deterioration_risk", "screen_medication_conflicts", "suggest_intervention_pathway"],
            "expected_findings": ["sepsis", "bisoprolol masking", "ibuprofen + AKI risk"],
        },
        {
            "scenario_id": "SCN-002",
            "label": "Slow-burn Respiratory Failure — COPD Exacerbation",
            "description": (
                "COPD patient whose SpO2 is 'normal for them' at 91% — standard alerts silent. "
                "But the trend shows 3% drop over 4 hours with rising RR. SENTINEL detects trajectory."
            ),
            "patient": {
                "patient_id": "SYN-002",
                "demographics": {"age": 68, "sex": "Female", "post_op_day": None},
                "admission": "Acute exacerbation of COPD",
                "comorbidities": ["COPD GOLD II", "Obesity (BMI 38)", "OSA on CPAP"],
                "allergies": ["NKDA"],
                "active_medications": [
                    {"name": "Salbutamol", "dose": "2.5mg", "route": "NEB", "frequency": "QDS"},
                    {"name": "Prednisolone", "dose": "30mg", "route": "PO", "frequency": "OD"},
                    {"name": "Co-amoxiclav", "dose": "1.2g", "route": "IV", "frequency": "TDS"},
                ],
                "lab_flags": ["elevated_crp", "elevated_wbc"],
                "clinical_context": (
                    "68-year-old female admitted 2 days ago with COPD exacerbation. "
                    "Baseline SpO2 typically 91-93% at home. "
                    "Nurse note: 'SpO2 has been 91% all day but she seems to be breathing harder. "
                    "Using accessory muscles. Says she feels more breathless than yesterday.' "
                    "Day 2 of IV co-amoxiclav and prednisolone."
                ),
                "current_vitals": {
                    "heart_rate": 98,
                    "systolic_bp": 138,
                    "diastolic_bp": 86,
                    "resp_rate": 26,
                    "spo2": 91,
                    "temperature": 37.9,
                    "avpu": 0,
                    "on_supplemental_o2": True,
                },
                "vital_trend": gen_time_series("respiratory_failure", start_severity=0.2, end_severity=0.6),
            },
            "expected_tools": ["analyze_vital_trends", "assess_deterioration_risk", "generate_clinical_alert"],
            "expected_findings": ["respiratory_failure", "rising trajectory", "NIV consideration"],
        },
        {
            "scenario_id": "SCN-003",
            "label": "Post-CABG Hemodynamic Instability",
            "description": (
                "Day 1 post-CABG with falling BP and compensatory tachycardia. "
                "Classic post-cardiac surgery low-output state. SENTINEL should identify and "
                "generate ICU escalation pathway."
            ),
            "patient": {
                "patient_id": "SYN-003",
                "demographics": {"age": 64, "sex": "Male", "post_op_day": 1},
                "admission": "Post-CABG — day 1",
                "comorbidities": ["Hypertension", "Type 2 diabetes", "CKD stage 3"],
                "allergies": ["Latex"],
                "active_medications": [
                    {"name": "Aspirin", "dose": "75mg", "route": "PO", "frequency": "OD"},
                    {"name": "Metoprolol", "dose": "12.5mg", "route": "PO", "frequency": "BD"},
                    {"name": "Furosemide", "dose": "40mg", "route": "IV", "frequency": "BD"},
                    {"name": "Morphine", "dose": "5mg", "route": "PO", "frequency": "PRN"},
                ],
                "lab_flags": ["elevated_troponin", "elevated_creatinine", "low_haemoglobin"],
                "clinical_context": (
                    "64-year-old male, 18 hours post 3-vessel CABG. "
                    "Chest drain output 80 mL last hour (was 20 mL/hr previously). "
                    "Nurse note: 'Patient feels cold to touch, hands look pale. "
                    "Says he feels faint when sitting up.' "
                    "On cardiac monitoring. Urine output satisfactory."
                ),
                "current_vitals": {
                    "heart_rate": 118,
                    "systolic_bp": 88,
                    "diastolic_bp": 58,
                    "resp_rate": 22,
                    "spo2": 96,
                    "temperature": 35.8,
                    "avpu": 0,
                    "on_supplemental_o2": True,
                },
                "vital_trend": gen_time_series("hemodynamic_instability", start_severity=0.2, end_severity=0.75),
            },
            "expected_tools": ["assess_deterioration_risk", "suggest_intervention_pathway", "generate_clinical_alert"],
            "expected_findings": ["hemodynamic_instability", "possible tamponade/bleeding", "ICU escalation"],
        },
        {
            "scenario_id": "SCN-004",
            "label": "Subtle Neurological Decline — Stroke Mimic",
            "description": (
                "Admitted for community pneumonia. Develops new subtle confusion and "
                "Cushing-pattern hypertension. Risk of unrecognised secondary event. "
                "SENTINEL should flag neurological concern."
            ),
            "patient": {
                "patient_id": "SYN-004",
                "demographics": {"age": 79, "sex": "Female", "post_op_day": None},
                "admission": "Community-acquired pneumonia — day 3 of IV antibiotics",
                "comorbidities": ["AF on anticoagulation", "Hypertension", "Previous DVT"],
                "allergies": ["Aspirin"],
                "active_medications": [
                    {"name": "Warfarin", "dose": "3mg", "route": "PO", "frequency": "OD"},
                    {"name": "Ramipril", "dose": "5mg", "route": "PO", "frequency": "OD"},
                    {"name": "Co-amoxiclav", "dose": "625mg", "route": "PO", "frequency": "TDS"},
                ],
                "lab_flags": ["prolonged_inr", "elevated_crp"],
                "clinical_context": (
                    "79-year-old female, day 3 of treatment for CAP. "
                    "AF, on warfarin (INR supratherapeutic yesterday at 3.8). "
                    "Nurse note: 'She was chatty yesterday but today barely responding to questions. "
                    "Daughter says mum keeps saying strange things. "
                    "BP is higher than usual for her.' "
                    "No focal neurology documented yet."
                ),
                "current_vitals": {
                    "heart_rate": 58,
                    "systolic_bp": 172,
                    "diastolic_bp": 94,
                    "resp_rate": 12,
                    "spo2": 95,
                    "temperature": 37.3,
                    "avpu": 1,
                    "on_supplemental_o2": False,
                },
                "vital_trend": gen_time_series("neurological_change", start_severity=0.1, end_severity=0.6),
            },
            "expected_tools": ["assess_deterioration_risk", "screen_medication_conflicts", "generate_clinical_alert"],
            "expected_findings": ["neurological_change", "supratherapeutic warfarin", "ICH risk"],
        },
        {
            "scenario_id": "SCN-005",
            "label": "Improving Patient — No Escalation Needed",
            "description": (
                "Patient recovering from DKA. NEWS2 = 2. Trajectory improving. "
                "SENTINEL should NOT over-alert. Tests specificity."
            ),
            "patient": {
                "patient_id": "SYN-005",
                "demographics": {"age": 34, "sex": "Male", "post_op_day": None},
                "admission": "Diabetic ketoacidosis — resolving",
                "comorbidities": ["Type 2 diabetes", "Obesity (BMI 38)"],
                "allergies": ["NKDA"],
                "active_medications": [
                    {"name": "Insulin (VRIII)", "dose": "variable", "route": "IV", "frequency": "continuous"},
                    {"name": "0.9% NaCl", "dose": "1L", "route": "IV", "frequency": "4-hourly"},
                ],
                "lab_flags": [],
                "clinical_context": (
                    "34-year-old male admitted 36 hours ago with DKA. "
                    "Responding well to treatment — ketones clearing, bicarb improving. "
                    "Nurse note: 'Feels much better this afternoon. Eating small amounts. "
                    "Blood glucose 9.2 mmol/L. No complaints.' "
                    "Plan to transition to subcutaneous insulin later today."
                ),
                "current_vitals": {
                    "heart_rate": 82,
                    "systolic_bp": 118,
                    "diastolic_bp": 74,
                    "resp_rate": 15,
                    "spo2": 98,
                    "temperature": 37.0,
                    "avpu": 0,
                    "on_supplemental_o2": False,
                },
                "vital_trend": gen_time_series("early_sepsis", start_severity=0.6, end_severity=0.1),  # Improving
            },
            "expected_tools": ["assess_deterioration_risk"],
            "expected_findings": ["improving", "LOW risk", "no escalation"],
        },
        {
            "scenario_id": "SCN-006",
            "label": "Shift Handoff — Complex Multi-Issue Patient",
            "description": (
                "Complex patient with multiple active issues requiring a thorough "
                "shift handoff brief. Tests create_handoff_brief tool."
            ),
            "patient": gen_synthetic_patient("SYN-006", "early_sepsis"),
        },
    ]
    return scenarios


# ═════════════════════════════════════════════════════════════════════════════
# GENERATE BULK SYNTHETIC PATIENTS
# ═════════════════════════════════════════════════════════════════════════════

def generate_patient_cohort(n: int = 50) -> list[dict]:
    """Generate a cohort of synthetic patients across all scenario types."""
    syndromes = ["normal", "early_sepsis", "respiratory_failure",
                 "hemodynamic_instability", "neurological_change"]
    patients = []
    for i in range(n):
        pid = f"SYN-{1000 + i:04d}"
        scenario = syndromes[i % len(syndromes)]
        patients.append(gen_synthetic_patient(pid, scenario))
    return patients


# ═════════════════════════════════════════════════════════════════════════════
# GENERATE SAMPLE MCP TOOL CALL PAYLOADS
# ═════════════════════════════════════════════════════════════════════════════

def build_sample_tool_calls(scenarios: list[dict]) -> dict:
    """Build ready-to-use sample payloads for each SENTINEL tool."""
    scn = {s["scenario_id"]: s for s in scenarios}
    pt1 = scn["SCN-001"]["patient"]
    pt2 = scn["SCN-002"]["patient"]
    pt3 = scn["SCN-003"]["patient"]

    return {
        "assess_deterioration_risk": {
            "tool": "assess_deterioration_risk",
            "arguments": {
                "patient_id": pt1["patient_id"],
                "vitals": pt1["current_vitals"],
                "clinical_context": pt1["clinical_context"],
                "trend_data": pt1["vital_trend"][-4:],
            },
        },
        "generate_clinical_alert": {
            "tool": "generate_clinical_alert",
            "arguments": {
                "patient_id": pt3["patient_id"],
                "assessment_summary": "Patient showing hemodynamic instability post-CABG with falling BP, tachycardia, and rising chest drain output. Possible low-output state or early tamponade.",
                "news2_score": 9,
                "risk_band": "HIGH",
                "clinical_context": pt3["clinical_context"],
                "recipient_role": "icu_fellow",
            },
        },
        "analyze_vital_trends": {
            "tool": "analyze_vital_trends",
            "arguments": {
                "patient_id": pt2["patient_id"],
                "vital_series": pt2["vital_trend"],
                "clinical_context": pt2["clinical_context"],
            },
        },
        "suggest_intervention_pathway": {
            "tool": "suggest_intervention_pathway",
            "arguments": {
                "patient_id": pt1["patient_id"],
                "suspected_syndrome": "early_sepsis",
                "news2_score": 7,
                "risk_band": "HIGH",
                "clinical_context": pt1["clinical_context"],
                "available_resources": ["iv_access", "lactate_draw", "portable_echo", "blood_cultures"],
            },
        },
        "create_handoff_brief": {
            "tool": "create_handoff_brief",
            "arguments": {
                "patient_id": pt3["patient_id"],
                "patient_summary": {
                    "age": pt3["demographics"]["age"],
                    "sex": pt3["demographics"]["sex"],
                    "admission_reason": pt3["admission"],
                    "post_op_day": pt3["demographics"]["post_op_day"],
                    "allergies": pt3["allergies"],
                },
                "current_vitals": pt3["current_vitals"],
                "news2_score": 9,
                "risk_band": "HIGH",
                "active_concerns": ["hemodynamic instability", "rising chest drain output", "AKI risk"],
                "recent_interventions": ["500mL fluid bolus given", "furosemide held", "cardiac surgery team aware"],
                "pending_tasks": ["repeat Echo in 2 hours", "check HB result", "call cardiac surgery if drain >100mL/hr"],
            },
        },
        "screen_medication_conflicts": {
            "tool": "screen_medication_conflicts",
            "arguments": {
                "patient_id": pt1["patient_id"],
                "medication_list": pt1["active_medications"],
                "current_vitals": pt1["current_vitals"],
                "clinical_context": pt1["clinical_context"],
                "lab_flags": pt1["lab_flags"],
            },
        },
    }


# ═════════════════════════════════════════════════════════════════════════════
# MAIN — Write JSON files
# ═════════════════════════════════════════════════════════════════════════════

if __name__ == "__main__":
    import os
    out_dir = "synthetic_data"
    os.makedirs(out_dir, exist_ok=True)

    print("Generating synthetic cohort (50 patients)...")
    cohort = generate_patient_cohort(50)
    with open(f"{out_dir}/synthetic_patients.json", "w") as f:
        json.dump(cohort, f, indent=2)
    print(f"  → {out_dir}/synthetic_patients.json ({len(cohort)} patients)")

    print("Generating test scenarios...")
    scenarios = build_test_scenarios()
    with open(f"{out_dir}/test_scenarios.json", "w") as f:
        json.dump(scenarios, f, indent=2)
    print(f"  → {out_dir}/test_scenarios.json ({len(scenarios)} scenarios)")

    print("Generating sample tool call payloads...")
    calls = build_sample_tool_calls(scenarios)
    with open(f"{out_dir}/sample_tool_calls.json", "w") as f:
        json.dump(calls, f, indent=2)
    print(f"  → {out_dir}/sample_tool_calls.json ({len(calls)} tool calls)")

    print("\n✅ All synthetic data generated. No PHI used.")
    print("   All patient names are synthetic (e.g., 'Alex Synthetic').")
    print("   All IDs are prefixed SYN- to make synthetic origin explicit.")
