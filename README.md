# SENTINEL – Clinical Deterioration Intelligence

![LOGO](./docs/logo/Sentinel-Logo.png)

AI-powered clinical deterioration intelligence platform with:

- MCP Server integration for Prompt Opinion
- Local Ollama model inference
- React-based clinical workflow demo
- Synthetic patient deterioration monitoring
- SBAR alert generation and intervention recommendations

It is a healthcare AI project for Prompt Opinion. It has two runnable parts:

- **Backend:** an MCP server for Prompt Opinion integration.
- **Frontend:** a React browser demo for video recording and local judging walkthroughs.

> Uses synthetic/demo patient data only. Do not use real PHI.

## Quick Start

Make sure Ollama is installed and running before starting the backend.

### Backend

Terminal 1:

```cmd
.venv\Scripts\activate.bat
set SENTINEL_BACKEND=ollama
set OLLAMA_HOST=http://localhost:11434
python .\src\sentinel_ollama_server.py
```

Or use GitHub Models with a GitHub personal access token:

```cmd
.venv\Scripts\activate.bat
set SENTINEL_BACKEND=github
set GITHUB_API_KEY=ghp_...
set GITHUB_MODEL=gpt-4o-mini
python .\src\sentinel_ollama_server.py
```

### Frontend

Terminal 2:

```cmd
npm.cmd run dev -- --port 5173
```

Open:

```text
http://127.0.0.1:5173
```

## Architecture

```text
┌──────────────────────┐
│   React Frontend     │
└──────────┬───────────┘
           │ HTTP
           v
┌──────────────────────┐
│     Ollama API       │
└──────────┬───────────┘
           │
           v
┌──────────────────────┐
│   Local LLM Models   │
└──────────────────────┘


┌──────────────────────┐
│   Prompt Opinion     │
└──────────┬───────────┘
           │ MCP stdio
           v
┌──────────────────────┐
│ SENTINEL MCP Server  │
└──────────┬───────────┘
           │
           v
┌──────────────────────┐
│ Clinical Intelligence│
│        Tools         │
└──────────────────────┘
```

## Why SENTINEL Matters

Clinical deterioration is often detected too late in busy hospital environments, where subtle changes in vital signs, mental status, or medication interactions can be missed during high workload situations.

SENTINEL demonstrates how local LLMs and MCP-based healthcare tooling can support earlier clinical awareness by assisting with:

- Deterioration risk assessment
- Vital trend analysis
- Medication conflict screening
- Rapid response escalation alerts
- Structured SBAR handoff generation
- Intervention pathway recommendations

The platform combines:
- A Python MCP server for Prompt Opinion integration
- Local Ollama-hosted models for privacy-conscious inference
- A React clinical workflow demo for interactive evaluation

SENTINEL uses fully synthetic patient data only and is intended for demonstration, research, and hackathon evaluation purposes — not real-world clinical decision making.

## Project Type

- Hackathon path: **Path A - MCP Server**
- Submission type to select: **MCP Server**
- Published app name: `SENTINEL - Clinical Deterioration Intelligence`
- Main backend entrypoint: `src/sentinel_ollama_server.py`
- Frontend entrypoint: `src/frontend_main.jsx`

## Folder Layout

```text
.
|-- src/                 Python MCP server and React app entry
|-- scripts/             Synthetic data and MCP smoke tests
|-- frontend/            React demo components
|-- marketplace/         Prompt Opinion manifest/config
|-- docs/                Submission text
|-- dist/                Devpost upload zip
|-- frontend-dist/       Static browser build output
|-- requirements.txt     Python dependencies
|-- package.json         Frontend dependencies/scripts
`-- README.md
```

## 1. Prerequisites

From the project root:

```powershell
cd "C:\Users\payal\Downloads\projects\Devpost_Hackathon\SENTINEL MCP__05_11_2026"
```

Confirm Ollama is running and models are installed:

```powershell
ollama list
```

Recommended installed models for your setup:

```text
qwen2.5:14b
phi4:14b
deepseek-r1:14b
llama3:8b
llama3.3:70b
```

Install Python dependencies if needed:

```powershell
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Install frontend dependencies if needed:

```powershell
npm.cmd install
```

Use `npm.cmd` on Windows PowerShell because `npm.ps1` may be blocked by execution policy.

## 2. Run The MCP Backend

Terminal 1:

```powershell
.\.venv\Scripts\Activate.ps1
$env:SENTINEL_BACKEND="ollama"
$env:OLLAMA_HOST="http://localhost:11434"
python .\src\sentinel_ollama_server.py
```


```terminal (CMD)
.\.venv\Scripts\activate.bat
set SENTINEL_BACKEND=ollama
set OLLAMA_HOST=http://localhost:11434
python .\src\sentinel_ollama_server.py
```

Expected output:

```text
[SENTINEL] Starting MCP server | backend=ollama | ollama=http://localhost:11434
```

This is normal. MCP servers use stdio, so the terminal waits silently for Prompt Opinion or an MCP client. Stop it with `Ctrl+C`.

## 3. Test The MCP Backend

You do not need to manually keep the backend running for this test. The smoke test starts the MCP server as a subprocess.

Quick test:

```powershell
.\.venv\Scripts\python.exe scripts\smoke_test_mcp.py
```

Expected result:

```text
Discovered tools:
  - assess_deterioration_risk
  - analyze_vital_trends
  - generate_clinical_alert
  - suggest_intervention_pathway
  - create_handoff_brief
  - screen_medication_conflicts
assess_deterioration_risk: OK
```

Full backend test:

```powershell
.\.venv\Scripts\python.exe scripts\smoke_test_mcp.py --all
```

This is slower because it calls all six tools through local Ollama models.

## 4. Run The Browser Frontend

Terminal 2:

```powershell
npm.cmd run dev -- --port 5173
```

Open:

```text
http://127.0.0.1:5173
```

Tabs:

- **Clinical App:** interactive ward workflow
- **Overview:** project story and tool explanation
- **Metrics:** benchmark/model dashboard

The Clinical App now defaults to:

```text
OLLAMA LOCAL
```

In the browser, go to **Clinical App > Config** and confirm:

```text
AI Backend: OLLAMA LOCAL
Ollama Host: http://localhost:11434
```

Then go to **Ward**, select a synthetic patient, and click:

```text
RUN SENTINEL ASSESSMENT
```

## 5. Docker Setup

Build image:

```cmd
docker build -t sentinel-mcp .
```

Run container:

```cmd
docker run ^
  -e SENTINEL_BACKEND=ollama ^
  -e OLLAMA_HOST=http://host.docker.internal:11434 ^
  -p 8000:8000 ^
  sentinel-mcp
```

```
docker run -e SENTINEL_BACKEND=github -e GITHUB_API_KEY="YOUR_GITHUB_TOKEN" -e GITHUB_MODEL="gpt-5" -e SENTINEL_API_KEY="supersecret123" -p 8000:8000 sentinel-mcp
```

```cmd
curl -H "X-API-Key: supersecret123" http://localhost:8000/mcp

C:\Users\payal>curl -N -L -H "X-API-Key: supersecret123" -H "Accept: text/event-stream" http://localhost:8000/mcp/
```

```
curl -H "X-API-Key: supersecret123" http://localhost:8000/health


{"status":"ok","service":"sentinel-mcp","transport":"streamable-http","mcp_path":"/mcp","backend":"github","ollama_host":"http://host.docker.internal:11434","api_key_required":true,"api_key_header":"X-API-Key"}
```

## 6. Docker Compose

Start services:
```cmd
docker compose up --build
```

Stop services:
```cmd
docker compose down
```

## 7. MCP Tools

```
SENTINEL exposes six MCP tools:

- assess_deterioration_risk
- analyze_vital_trends
- generate_clinical_alert
- suggest_intervention_pathway
- create_handoff_brief
- screen_medication_conflicts
```

## 8. Screenshots

### Terminal

#### MCP Backend Running

![MCP Backend](./docs/screenshots/server.png)

![NPM frontend](./docs/screenshots/npm-server.png)

#### Frontend Dashboard

![Frontend Dashboard](docs/screenshots/ui-dashboard.png)

![Frontend Patient Details](docs/screenshots/ui-dashboard_patient.png)

![Frontend Patient Details running](docs/screenshots/ui-dashboard_patient_run_mode.png)

#### Clinical Assessment Output

![Assessment Output](docs/screenshots/ui-output.png)


## 9. Important Frontend Note

The browser frontend does **not** talk to the MCP stdio server directly. Browsers cannot directly speak MCP stdio.

For the local demo:

- The **MCP backend** proves Prompt Opinion integration.
- The **browser frontend** calls Ollama directly for demo interactions.

For judging, Prompt Opinion integration should use the MCP server in `src/sentinel_ollama_server.py`.

## 10. If Browser Ollama Calls Fail

If the browser shows an Ollama/CORS/network error, restart Ollama with browser origins allowed.

PowerShell:

```powershell
setx OLLAMA_ORIGINS "http://127.0.0.1:5173,http://localhost:5173"
```

Then fully quit/restart Ollama and run the frontend again:

```powershell
npm.cmd run dev -- --port 5173
```

Also confirm this works:

```powershell
Invoke-WebRequest http://localhost:11434/api/tags -UseBasicParsing
```

## 11. Build Frontend

```powershell
npm.cmd run build
```

Output:

```text
frontend-dist/
```

## 12. Hosted MCP Endpoint For Prompt Opinion

The Prompt Opinion MCP Servers form expects a live HTTPS endpoint. SENTINEL now
exposes Streamable HTTP at:

```text
/mcp
```

Run it locally:

```powershell
.\.venv\Scripts\Activate.ps1
$env:SENTINEL_BACKEND="anthropic"
$env:ANTHROPIC_API_KEY="your-anthropic-key"
$env:SENTINEL_API_KEY="your-long-random-secret"
uvicorn src.sentinel_http_server:app --host 0.0.0.0 --port 8000
```

Health check:

```powershell
Invoke-WebRequest http://127.0.0.1:8000/health -UseBasicParsing
```

Deploy with the included `Dockerfile` or `render.yaml`.

For Render, create a new Blueprint/Web Service from this repository and add:
- `SENTINEL_API_KEY` = a strong secret value
- `SENTINEL_BACKEND` = `anthropic`  (use this for cloud deployment)
- `ANTHROPIC_API_KEY` = your Anthropic key

If you want GitHub Models instead of Anthropic, configure Render with:
- `SENTINEL_BACKEND` = `github`
- `GITHUB_API_KEY` = your GitHub PAT
- `GITHUB_MODEL` = `gpt-5` or `gpt-4o-mini`

Also set the Render health check path to:

```text
/health
```

Use these values in the Prompt Opinion form after deployment:

```text
Friendly Name: SENTINEL - Clinical Deterioration Intelligence
Endpoint: https://YOUR_DEPLOYED_DOMAIN/mcp
Transport Type: Streamable HTTP
Authentication Type: API Key
API Key Header Name: X-API-Key
API Key Header Value: the SENTINEL_API_KEY value from your host
```

The hosted endpoint should usually use `SENTINEL_BACKEND=anthropic`, because a
cloud host will not have your local Ollama models unless you deploy Ollama too.

## 13. Prompt Opinion Publishing

Use the files in:

```text
marketplace/
```

Recommended marketplace manifest:

```text
marketplace\prompt_opinion_manifest.json
```

Recommended MCP config file:

```text
marketplace\mcp_http_config.json
```

Recommended MCP config content:

```json
{
  "transport": "streamable_http",
  "endpoint": "https://YOUR_DEPLOYED_DOMAIN/mcp",
  "authentication": {
    "type": "api_key",
    "header_name": "X-API-Key"
  }
}
```

Prompt Opinion upload checklist:

1. Open Prompt Opinion and go to the marketplace/publish area.
2. Create a new app/listing.
3. Choose **MCP Server** as the submission/integration type.
4. Use this published app name exactly:

```text
SENTINEL - Clinical Deterioration Intelligence
```

5. Upload or paste `marketplace\prompt_opinion_manifest.json`.
6. Add the hosted MCP server config from `marketplace\mcp_http_config.json`.
7. Confirm the endpoint is `https://sentinel-clinical.ai/mcp`.
8. Set API key authentication with header `X-API-Key`.
9. Paste the deployed `SENTINEL_API_KEY` as the API key value.

10. Save/publish the listing.
11. Open the published listing/app in Prompt Opinion.
12. Verify Prompt Opinion discovers these six tools:

```text
assess_deterioration_risk
analyze_vital_trends
generate_clinical_alert
suggest_intervention_pathway
create_handoff_brief
screen_medication_conflicts
```

13. Run this sample prompt in Prompt Opinion:

```text
Assess synthetic patient SYN-001: HR 78, systolic BP 102, RR 20, SpO2 94%, temperature 38.4 C, AVPU V/new confusion, not on oxygen. Context: post-op day 2, on bisoprolol, oliguria 25 mL/hr, CRP 210. Use SENTINEL to assess deterioration risk, screen medication conflicts, suggest an intervention pathway, and generate an SBAR alert for the rapid response team.
```

14. Copy the Prompt Opinion marketplace URL after the listing is published.

In Devpost, select:

```text
Submission Type: MCP Server
Published App Name: SENTINEL - Clinical Deterioration Intelligence
```

Only check the requirements checkbox after Prompt Opinion discovers the six tools and the demo workflow works there.

Devpost fields:

```text
Upload a File: dist\sentinel-mcp-submission.zip
Published URL from Prompt Opinion Marketplace: paste the published Prompt Opinion URL
Submission Type: MCP Server
Existing/new: choose New if created for this hackathon
Existing integration explanation: N/A
Feedback: More visible MCP validation logs and a pre-submit manifest checker would make publishing easier.
```
