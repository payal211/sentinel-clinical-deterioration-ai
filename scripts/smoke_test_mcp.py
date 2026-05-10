import argparse
import asyncio
import os
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


ROOT = Path(__file__).resolve().parents[1]
PYTHON = ROOT / ".venv" / "Scripts" / "python.exe"
SERVER = ROOT / "src" / "sentinel_ollama_server.py"


SYNTHETIC_VITALS = {
    "heart_rate": 78,
    "systolic_bp": 102,
    "resp_rate": 20,
    "spo2": 94,
    "temperature": 38.4,
    "avpu": 1,
    "on_supplemental_o2": False,
}


async def call_tool(session: ClientSession, name: str, arguments: dict) -> None:
    result = await session.call_tool(name, arguments)
    text = result.content[0].text
    preview = text.replace("\n", " ")[:320]
    print(f"{name}: OK")
    print(f"  {preview}")


async def main(run_all: bool) -> None:
    env = os.environ.copy()
    env.setdefault("SENTINEL_BACKEND", "ollama")
    env.setdefault("OLLAMA_HOST", "http://localhost:11434")

    params = StdioServerParameters(
        command=str(PYTHON),
        args=[str(SERVER)],
        env=env,
    )

    async with stdio_client(params) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()

            tools = await session.list_tools()
            names = [tool.name for tool in tools.tools]
            print("Discovered tools:")
            for name in names:
                print(f"  - {name}")

            await call_tool(
                session,
                "assess_deterioration_risk",
                {
                    "patient_id": "SYN-001",
                    "vitals": SYNTHETIC_VITALS,
                    "clinical_context": (
                        "Synthetic patient SYN-001. Post-op day 2. On bisoprolol. "
                        "New confusion, oliguria 25 mL/hr, CRP 210. No real PHI."
                    ),
                },
            )

            if not run_all:
                return

            await call_tool(
                session,
                "analyze_vital_trends",
                {
                    "patient_id": "SYN-001",
                    "vital_series": [
                        {
                            "timestamp": "2026-05-08T08:00:00Z",
                            "vitals": {
                                "heart_rate": 70,
                                "systolic_bp": 120,
                                "resp_rate": 16,
                                "spo2": 97,
                                "temperature": 37.0,
                            },
                        },
                        {
                            "timestamp": "2026-05-08T12:00:00Z",
                            "vitals": {
                                "heart_rate": 76,
                                "systolic_bp": 108,
                                "resp_rate": 19,
                                "spo2": 95,
                                "temperature": 38.1,
                            },
                        },
                        {
                            "timestamp": "2026-05-08T16:00:00Z",
                            "vitals": SYNTHETIC_VITALS,
                        },
                    ],
                    "clinical_context": "Synthetic post-op patient with sepsis concern.",
                },
            )
            await call_tool(
                session,
                "generate_clinical_alert",
                {
                    "patient_id": "SYN-001",
                    "assessment_summary": "Silent sepsis concern masked by beta-blocker.",
                    "news2_score": 6,
                    "risk_band": "MEDIUM",
                    "clinical_context": "Synthetic post-op patient with fever, confusion, oliguria, CRP 210.",
                    "recipient_role": "rapid_response_team",
                },
            )
            await call_tool(
                session,
                "suggest_intervention_pathway",
                {
                    "patient_id": "SYN-001",
                    "suspected_syndrome": "early_sepsis",
                    "news2_score": 6,
                    "risk_band": "MEDIUM",
                    "clinical_context": "Synthetic post-op patient with fever, confusion, oliguria, CRP 210.",
                    "available_resources": ["IV access", "blood cultures", "lactate", "rapid response team"],
                },
            )
            await call_tool(
                session,
                "create_handoff_brief",
                {
                    "patient_id": "SYN-001",
                    "patient_summary": {
                        "age": 67,
                        "sex": "F",
                        "admission_reason": "synthetic bowel surgery recovery",
                        "post_op_day": 2,
                        "allergies": ["NKDA"],
                    },
                    "current_vitals": SYNTHETIC_VITALS,
                    "news2_score": 6,
                    "risk_band": "MEDIUM",
                    "active_concerns": ["possible sepsis", "oliguria", "new confusion"],
                    "recent_interventions": ["provider notified"],
                    "pending_tasks": ["blood cultures", "lactate", "repeat vitals"],
                },
            )
            await call_tool(
                session,
                "screen_medication_conflicts",
                {
                    "patient_id": "SYN-001",
                    "medication_list": [
                        {"name": "bisoprolol", "dose": "5 mg"},
                        {"name": "ibuprofen", "dose": "400 mg"},
                    ],
                    "current_vitals": SYNTHETIC_VITALS,
                    "clinical_context": "Synthetic patient with suspected sepsis and oliguria.",
                    "lab_flags": ["CRP 210", "oliguria"],
                },
            )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Smoke-test the SENTINEL MCP server.")
    parser.add_argument("--all", action="store_true", help="Call all six tools. Slower because it uses local LLMs.")
    args = parser.parse_args()
    asyncio.run(main(args.all))
