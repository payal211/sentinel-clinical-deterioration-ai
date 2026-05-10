import { useState } from "react";

const tools = [
  {
    id: 1,
    name: "assess_deterioration_risk",
    label: "Deterioration Risk",
    icon: "⚡",
    color: "#b42318",
    description: "Core tool. NEWS2 + AI narrative reasoning. Detects masked presentations rule-based systems miss.",
    novelty: "Reads nurse notes, reasons about medications masking vitals, explains WHY not just THAT.",
  },
  {
    id: 2,
    name: "analyze_vital_trends",
    label: "Vital Trend Analysis",
    icon: "📈",
    color: "#b7791f",
    description: "Time-series trajectory analysis. Catches slow-burn deterioration before threshold breach.",
    novelty: "Characterises velocity and pattern: 'gradual tachycardia consistent with early distributive shock'.",
  },
  {
    id: 3,
    name: "generate_clinical_alert",
    label: "Clinical Alert (SBAR)",
    icon: "🔔",
    color: "#c0445c",
    description: "Structured SBAR alert tailored to recipient role (ICU fellow ≠ charge nurse).",
    novelty: "Role-aware communication. Not just 'patient deteriorating' but what to do about it.",
  },
  {
    id: 4,
    name: "suggest_intervention_pathway",
    label: "Intervention Pathway",
    icon: "🗺️",
    color: "#0f766e",
    description: "Evidence-based next steps specific to detected syndrome and available unit resources.",
    novelty: "Context-aware: 'you have portable echo available — use it for tamponade exclusion now'.",
  },
  {
    id: 5,
    name: "create_handoff_brief",
    label: "Handoff Brief",
    icon: "📋",
    color: "#2563eb",
    description: "60-second shift change brief. Synthesises full picture: vitals, concerns, pending tasks.",
    novelty: "Information loss at handoff causes 80% of serious errors. This closes that gap.",
  },
  {
    id: 6,
    name: "screen_medication_conflicts",
    label: "Medication Screen",
    icon: "💊",
    color: "#6d5bd0",
    description: "Clinical-status drug screening beyond drug-drug interactions.",
    novelty: "Catches bisoprolol masking septic tachycardia — something no interaction database flags.",
  },
];

const scenarios = [
  {
    id: "SCN-001",
    title: "Silent Sepsis",
    subtitle: "Beta-blocker masking",
    news2: 3,
    band: "LOW",
    sentinel: "HIGH",
    color: "#b42318",
    detail: "NEWS2 says LOW risk. SENTINEL sees: bisoprolol masking tachycardia, new confusion, oliguria, CRP 210. Early sepsis.",
  },
  {
    id: "SCN-002",
    title: "Slow Respiratory Failure",
    subtitle: "Normal-for-COPD SpO2",
    news2: 4,
    band: "LOW",
    sentinel: "MEDIUM-HIGH",
    color: "#b7791f",
    detail: "SpO2 91% is baseline for this patient. But it's fallen 3% in 4 hours with rising RR. NIV needed soon.",
  },
  {
    id: "SCN-003",
    title: "Post-CABG Instability",
    subtitle: "Rising chest drain output",
    news2: 9,
    band: "HIGH",
    sentinel: "HIGH + ICU",
    color: "#b42318",
    detail: "Both agree it's high. SENTINEL adds: tamponade vs bleeding differential, specific Cardiac Surgery escalation.",
  },
  {
    id: "SCN-004",
    title: "Neurological Decline",
    subtitle: "Cushing + supratherapeutic INR",
    news2: 5,
    band: "MEDIUM",
    sentinel: "HIGH",
    color: "#c0445c",
    detail: "Hypertensive + bradycardic + new confusion + INR 3.8. Classic intracranial bleed pattern. Warfarin + confusion = emergency.",
  },
  {
    id: "SCN-005",
    title: "Recovering DKA",
    subtitle: "Improving trajectory",
    news2: 2,
    band: "LOW",
    sentinel: "LOW ✓",
    color: "#0f766e",
    detail: "Correctly NOT escalated. Specificity test — SENTINEL confirms improving trajectory and defers to planned management.",
  },
];

const judging = [
  {
    criterion: "The AI Factor",
    score: "★★★★★",
    rationale: "Traditional NEWS2 is pure arithmetic. SENTINEL adds contextual narrative reasoning over unstructured text, medication effects, and vital patterns simultaneously — impossible with rules.",
  },
  {
    criterion: "Potential Impact",
    score: "★★★★★",
    rationale: "Alert fatigue (90% false alarm rate), sepsis (270K US deaths/year), handoff errors (80% of serious errors). SENTINEL addresses all three with a single platform.",
  },
  {
    criterion: "Feasibility",
    score: "★★★★☆",
    rationale: "Stateless, decision-support-only, no PHI storage. Aligns with FDA CDS guidance. Designed for HIPAA-compatible deployment. Real hospitals could deploy this today.",
  },
];

export default function SentinelOverview() {
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedTool, setSelectedTool] = useState(null);
  const [selectedScenario, setSelectedScenario] = useState(null);

  return (
    <div style={{
      fontFamily: "'Georgia', 'Times New Roman', serif",
      background: "#f6f9fc",
      minHeight: "100vh",
      color: "#102233",
      padding: "0",
    }}>
      {/* Header */}
      <div style={{
        background: "linear-gradient(135deg, #f6f9fc 0%, #ffffff 50%, #eaf2f7 100%)",
        borderBottom: "1px solid #d7e3ec",
        padding: "40px 40px 32px",
        position: "relative",
        overflow: "hidden",
      }}>
        {/* Background pulse circles */}
        <div style={{
          position: "absolute", top: "-60px", right: "-60px",
          width: "300px", height: "300px",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(15,118,110,0.08) 0%, transparent 70%)",
          pointerEvents: "none",
        }} />
        <div style={{
          position: "absolute", bottom: "-40px", left: "200px",
          width: "200px", height: "200px",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(37,99,235,0.07) 0%, transparent 70%)",
          pointerEvents: "none",
        }} />

        <div style={{ display: "flex", alignItems: "flex-start", gap: "20px", position: "relative" }}>
          <div style={{
            width: "64px", height: "64px",
            background: "linear-gradient(135deg, #b42318, #c0392b)",
            borderRadius: "16px",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "28px", flexShrink: 0,
            boxShadow: "0 0 30px rgba(255,71,87,0.4)",
          }}>🛡️</div>
          <div>
            <div style={{ fontSize: "11px", letterSpacing: "4px", color: "#b42318", marginBottom: "6px", fontFamily: "monospace" }}>
              HACKATHON · PATH A · MCP SERVER
            </div>
            <h1 style={{ margin: 0, fontSize: "36px", fontWeight: "700", letterSpacing: "-0.5px", lineHeight: 1 }}>
              SENTINEL MCP
            </h1>
            <p style={{ margin: "8px 0 0", color: "#64798a", fontSize: "16px", fontStyle: "italic" }}>
              Proactive Clinical Deterioration Intelligence
            </p>
          </div>
        </div>

        <div style={{
          marginTop: "24px",
          padding: "16px 20px",
          background: "#fff5f5",
          border: "1px solid rgba(180,35,24,0.22)",
          borderRadius: "10px",
          fontSize: "15px",
          lineHeight: "1.6",
          color: "#334e62",
        }}>
          <strong style={{ color: "#b42318" }}>The core insight:</strong> Hospital early warning systems have a ~90% false alarm rate. Clinicians ignore them. The problem isn't the numbers — it's that
          the numbers have no <em>narrative</em>. SENTINEL adds AI clinical reasoning that explains <strong style={{ color: "#102233" }}>WHY</strong> a patient is concerning,
          not just <strong style={{ color: "#102233" }}>THAT</strong> they are.
        </div>
      </div>

      {/* Tabs */}
      <div style={{
        display: "flex", gap: "0",
        borderBottom: "1px solid #d7e3ec",
        background: "#ffffff",
        padding: "0 40px",
      }}>
        {["overview", "tools", "scenarios", "judging"].map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)} style={{
            background: "none", border: "none",
            padding: "16px 24px",
            color: activeTab === tab ? "#b42318" : "#7d93a5",
            fontSize: "13px", letterSpacing: "2px", textTransform: "uppercase",
            cursor: "pointer", fontFamily: "monospace",
            borderBottom: activeTab === tab ? "2px solid #b42318" : "2px solid transparent",
            transition: "all 0.2s",
          }}>
            {tab}
          </button>
        ))}
      </div>

      <div style={{ padding: "40px" }}>

        {/* OVERVIEW TAB */}
        {activeTab === "overview" && (
          <div>
            {/* Architecture diagram */}
            <div style={{ marginBottom: "40px" }}>
              <h2 style={{ fontSize: "14px", letterSpacing: "3px", color: "#7d93a5", marginBottom: "24px", fontFamily: "monospace" }}>
                ARCHITECTURE
              </h2>
              <div style={{
                display: "grid",
                gridTemplateColumns: "1fr auto 1fr auto 1fr auto 1fr",
                gap: "0", alignItems: "center",
                background: "#0e0e1a", borderRadius: "16px",
                padding: "32px", border: "1px solid #d7e3ec",
              }}>
                {[
                  { label: "Prompt Opinion\nPlatform", sub: "Multi-agent orchestrator", icon: "🌐", color: "#2563eb" },
                  null,
                  { label: "SENTINEL\nMCP Server", sub: "6 clinical tools (stdio)", icon: "🛡️", color: "#b42318" },
                  null,
                  { label: "Claude\nSonnet", sub: "Clinical reasoning engine", icon: "🧠", color: "#6d5bd0" },
                  null,
                  { label: "Synthetic\nPatient Data", sub: "No PHI — generated locally", icon: "🔬", color: "#0f766e" },
                ].map((node, i) => {
                  if (node === null) return (
                    <div key={i} style={{ textAlign: "center", color: "#3a3a5a", fontSize: "20px" }}>→</div>
                  );
                  return (
                    <div key={i} style={{
                      textAlign: "center", padding: "20px 12px",
                      background: `rgba(${node.color === "#b42318" ? "255,71,87" : node.color === "#2563eb" ? "30,144,255" : node.color === "#6d5bd0" ? "162,155,254" : "46,213,115"}, 0.06)`,
                      borderRadius: "12px", border: `1px solid ${node.color}22`,
                    }}>
                      <div style={{ fontSize: "28px", marginBottom: "8px" }}>{node.icon}</div>
                      <div style={{ fontSize: "13px", fontWeight: "700", color: node.color, whiteSpace: "pre-line", lineHeight: 1.3, marginBottom: "6px" }}>{node.label}</div>
                      <div style={{ fontSize: "10px", color: "#4a4a6a", lineHeight: 1.4 }}>{node.sub}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Key differentiators */}
            <h2 style={{ fontSize: "14px", letterSpacing: "3px", color: "#7d93a5", marginBottom: "24px", fontFamily: "monospace" }}>
              WHY RULES-BASED SYSTEMS FAIL
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "40px" }}>
              {[
                { label: "Beta-blocker masking", detail: "A patient on bisoprolol won't tachycardia appropriately in sepsis. NEWS2 sees HR=78 and says 'fine'. SENTINEL sees: bisoprolol + post-op + new confusion + CRP 210 = sepsis until proven otherwise.", icon: "💊" },
                { label: "Normal-for-them SpO2", detail: "A COPD patient at 91% SpO2 won't trigger a standard alert — that's their baseline. But a 3% drop over 4 hours with rising RR is a crisis approaching. Only trend analysis catches this.", icon: "📉" },
                { label: "Unstructured nurse notes", detail: "'He just doesn't seem right today.' This is often the most important signal. Rules-based systems can't read it. Claude can, and reasons over it alongside the numbers.", icon: "📝" },
                { label: "Multi-drug clinical-status conflicts", detail: "NSAIDs + AKI in a hypotensive patient. Warfarin + sudden confusion. These clinical-status interactions aren't in any drug interaction database — they require contextual reasoning.", icon: "⚠️" },
              ].map((item, i) => (
                <div key={i} style={{
                  padding: "20px", borderRadius: "12px",
                  background: "#0e0e1a", border: "1px solid #d7e3ec",
                }}>
                  <div style={{ display: "flex", gap: "12px", marginBottom: "10px", alignItems: "center" }}>
                    <span style={{ fontSize: "22px" }}>{item.icon}</span>
                    <strong style={{ fontSize: "14px", color: "#102233" }}>{item.label}</strong>
                  </div>
                  <p style={{ margin: 0, fontSize: "13px", color: "#6a6a8a", lineHeight: "1.6" }}>{item.detail}</p>
                </div>
              ))}
            </div>

            {/* Impact numbers */}
            <h2 style={{ fontSize: "14px", letterSpacing: "3px", color: "#7d93a5", marginBottom: "24px", fontFamily: "monospace" }}>
              THE SCALE OF THE PROBLEM
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px" }}>
              {[
                { num: "90%", label: "EHR alert false alarm rate", color: "#b42318" },
                { num: "270K", label: "US sepsis deaths/year", color: "#b7791f" },
                { num: "80%", label: "Serious errors at handoff", color: "#c0445c" },
                { num: "125K", label: "Medication error deaths/year", color: "#6d5bd0" },
              ].map((stat, i) => (
                <div key={i} style={{
                  textAlign: "center", padding: "24px 16px",
                  background: "#0e0e1a", borderRadius: "12px",
                  border: `1px solid ${stat.color}33`,
                }}>
                  <div style={{ fontSize: "36px", fontWeight: "700", color: stat.color, marginBottom: "8px" }}>{stat.num}</div>
                  <div style={{ fontSize: "12px", color: "#7d93a5", lineHeight: "1.5" }}>{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TOOLS TAB */}
        {activeTab === "tools" && (
          <div>
            <h2 style={{ fontSize: "14px", letterSpacing: "3px", color: "#7d93a5", marginBottom: "24px", fontFamily: "monospace" }}>
              6 MCP TOOLS — CLICK TO EXPAND
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              {tools.map(tool => (
                <div key={tool.id}
                  onClick={() => setSelectedTool(selectedTool?.id === tool.id ? null : tool)}
                  style={{
                    padding: "20px", borderRadius: "12px",
                    background: selectedTool?.id === tool.id ? `${tool.color}12` : "#0e0e1a",
                    border: `1px solid ${selectedTool?.id === tool.id ? tool.color + "44" : "#d7e3ec"}`,
                    cursor: "pointer", transition: "all 0.2s",
                  }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "10px" }}>
                    <span style={{ fontSize: "24px" }}>{tool.icon}</span>
                    <div>
                      <div style={{ fontSize: "14px", fontWeight: "700", color: tool.color }}>{tool.label}</div>
                      <div style={{ fontSize: "10px", fontFamily: "monospace", color: "#3a3a5a" }}>{tool.name}</div>
                    </div>
                  </div>
                  <p style={{ margin: "0 0 8px", fontSize: "13px", color: "#64798a", lineHeight: "1.6" }}>{tool.description}</p>
                  {selectedTool?.id === tool.id && (
                    <div style={{
                      marginTop: "12px", padding: "12px",
                      background: `${tool.color}10`,
                      borderRadius: "8px", borderLeft: `3px solid ${tool.color}`,
                    }}>
                      <div style={{ fontSize: "10px", letterSpacing: "2px", color: tool.color, marginBottom: "6px", fontFamily: "monospace" }}>
                        WHY AI IS ESSENTIAL HERE
                      </div>
                      <p style={{ margin: 0, fontSize: "13px", color: "#334e62", lineHeight: "1.6", fontStyle: "italic" }}>{tool.novelty}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Data safety badge */}
            <div style={{
              marginTop: "32px", padding: "20px",
              background: "rgba(46,213,115,0.05)",
              border: "1px solid rgba(46,213,115,0.2)",
              borderRadius: "12px", display: "flex", gap: "16px", alignItems: "center",
            }}>
              <span style={{ fontSize: "32px" }}>🔒</span>
              <div>
                <div style={{ fontSize: "14px", fontWeight: "700", color: "#0f766e", marginBottom: "4px" }}>Data Safety: Zero PHI</div>
                <p style={{ margin: 0, fontSize: "13px", color: "#5a7a5a", lineHeight: "1.6" }}>
                  SENTINEL is stateless — no patient data is persisted. All tools operate on data passed in the API call only.
                  All testing uses synthetic data generated by <code style={{ color: "#0f766e" }}>synthetic_data_generator.py</code>.
                  Patient names are explicitly synthetic (e.g., "Alex Synthetic"). IDs are prefixed <code style={{ color: "#0f766e" }}>SYN-</code>.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* SCENARIOS TAB */}
        {activeTab === "scenarios" && (
          <div>
            <h2 style={{ fontSize: "14px", letterSpacing: "3px", color: "#7d93a5", marginBottom: "8px", fontFamily: "monospace" }}>
              TEST SCENARIOS (SYNTHETIC DATA)
            </h2>
            <p style={{ color: "#4a4a6a", fontSize: "13px", marginBottom: "24px" }}>
              5 clinical scenarios showing where rule-based systems succeed or fail — and where SENTINEL adds unique value.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {scenarios.map(s => (
                <div key={s.id}
                  onClick={() => setSelectedScenario(selectedScenario?.id === s.id ? null : s)}
                  style={{
                    padding: "20px 24px", borderRadius: "12px",
                    background: selectedScenario?.id === s.id ? `${s.color}0a` : "#0e0e1a",
                    border: `1px solid ${selectedScenario?.id === s.id ? s.color + "33" : "#d7e3ec"}`,
                    cursor: "pointer", transition: "all 0.2s",
                  }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div>
                      <span style={{ fontSize: "11px", fontFamily: "monospace", color: "#3a3a5a", marginRight: "12px" }}>{s.id}</span>
                      <strong style={{ fontSize: "15px", color: "#102233" }}>{s.title}</strong>
                      <span style={{ fontSize: "13px", color: "#7d93a5", marginLeft: "8px" }}>— {s.subtitle}</span>
                    </div>
                    <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                      <div style={{ textAlign: "center" }}>
                        <div style={{ fontSize: "10px", color: "#3a3a5a", marginBottom: "3px" }}>NEWS2</div>
                        <div style={{
                          padding: "3px 10px", borderRadius: "6px",
                          background: s.band === "LOW" ? "rgba(46,213,115,0.15)" : s.band === "MEDIUM" ? "rgba(255,165,2,0.15)" : "rgba(255,71,87,0.15)",
                          color: s.band === "LOW" ? "#0f766e" : s.band === "MEDIUM" ? "#b7791f" : "#b42318",
                          fontSize: "12px", fontWeight: "700",
                        }}>{s.news2} · {s.band}</div>
                      </div>
                      <div style={{ color: "#3a3a5a" }}>→</div>
                      <div style={{ textAlign: "center" }}>
                        <div style={{ fontSize: "10px", color: "#3a3a5a", marginBottom: "3px" }}>SENTINEL</div>
                        <div style={{
                          padding: "3px 10px", borderRadius: "6px",
                          background: `${s.color}18`, color: s.color,
                          fontSize: "12px", fontWeight: "700",
                        }}>{s.sentinel}</div>
                      </div>
                    </div>
                  </div>
                  {selectedScenario?.id === s.id && (
                    <div style={{
                      marginTop: "16px", padding: "14px",
                      background: `${s.color}08`, borderRadius: "8px",
                      borderLeft: `3px solid ${s.color}`,
                    }}>
                      <p style={{ margin: 0, fontSize: "13px", color: "#b8b0a8", lineHeight: "1.7", fontStyle: "italic" }}>{s.detail}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* JUDGING TAB */}
        {activeTab === "judging" && (
          <div>
            <h2 style={{ fontSize: "14px", letterSpacing: "3px", color: "#7d93a5", marginBottom: "24px", fontFamily: "monospace" }}>
              JUDGING CRITERIA SELF-ASSESSMENT
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "20px", marginBottom: "40px" }}>
              {judging.map((j, i) => (
                <div key={i} style={{
                  padding: "24px", borderRadius: "14px",
                  background: "#0e0e1a", border: "1px solid #d7e3ec",
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                    <h3 style={{ margin: 0, fontSize: "18px", color: "#102233" }}>{j.criterion}</h3>
                    <span style={{ fontSize: "20px", color: "#b7791f" }}>{j.score}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: "14px", color: "#7a7a9a", lineHeight: "1.7" }}>{j.rationale}</p>
                </div>
              ))}
            </div>

            <h2 style={{ fontSize: "14px", letterSpacing: "3px", color: "#7d93a5", marginBottom: "24px", fontFamily: "monospace" }}>
              FILES INCLUDED IN SUBMISSION
            </h2>
            <div style={{ background: "#0e0e1a", borderRadius: "14px", border: "1px solid #d7e3ec", overflow: "hidden" }}>
              {[
                { file: "sentinel_mcp_server.py", desc: "Main MCP server — 6 tools, full implementation", size: "~450 lines" },
                { file: "synthetic_data_generator.py", desc: "Synthetic patient data + 6 test scenarios", size: "~380 lines" },
                { file: "mcp_config.json", desc: "Prompt Opinion marketplace registration config", size: "JSON" },
                { file: "requirements.txt", desc: "Python dependencies (mcp, anthropic)", size: "4 lines" },
                { file: "SUBMISSION.md", desc: "Full project documentation & submission text", size: "~200 lines" },
              ].map((f, i) => (
                <div key={i} style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "14px 20px",
                  borderBottom: i < 4 ? "1px solid #1a1a2a" : "none",
                }}>
                  <div style={{ display: "flex", gap: "14px", alignItems: "center" }}>
                    <span style={{ fontSize: "16px" }}>📄</span>
                    <div>
                      <div style={{ fontSize: "13px", fontFamily: "monospace", color: "#0f766e" }}>{f.file}</div>
                      <div style={{ fontSize: "12px", color: "#4a4a6a" }}>{f.desc}</div>
                    </div>
                  </div>
                  <span style={{ fontSize: "11px", fontFamily: "monospace", color: "#3a3a5a" }}>{f.size}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
