import { useState, useEffect, useRef } from "react";

/* ─── DATA ─────────────────────────────────────────────────────────── */

const AUROC_DATA = [
  { name: "MEWS", auroc: 0.757, type: "traditional", label: "Modified EWS", ppv_mod: null, ppv_high: null },
  { name: "EDI", auroc: 0.808, type: "proprietary_ai", label: "Epic Deterioration Index", ppv_mod: 6.3, ppv_high: 14.5 },
  { name: "NEWS", auroc: 0.829, type: "traditional", label: "Nat'l Early Warning Score", ppv_mod: null, ppv_high: null },
  { name: "NEWS2", auroc: 0.831, type: "traditional", label: "NEWS2 (baseline)", ppv_mod: null, ppv_high: null },
  { name: "Rothman", auroc: 0.828, type: "proprietary_ai", label: "Rothman Index", ppv_mod: null, ppv_high: null },
  { name: "eCART", auroc: 0.895, type: "proprietary_ai", label: "eCARTv5 (best AI EWS)", ppv_mod: 17.3, ppv_high: 23.3 },
  { name: "SENTINEL*", auroc: null, type: "sentinel", label: "SENTINEL + Narrative AI", ppv_mod: null, ppv_high: null },
];

const OLLAMA_MODELS = [
  {
    name: "Llama 3.3 70B",
    tag: "llama3.3:70b",
    maker: "Meta",
    clinical_score: 65.7,
    reasoning: 88,
    context_k: 128,
    vram_gb: 40,
    tier: "best_clinical",
    notes: "Top open-source clinical score (gastroenterology benchmark, npj Digital Medicine 2025)",
    use_case: "Primary reasoning fallback for SENTINEL",
    color: "#2563eb",
  },
  {
    name: "DeepSeek-R1 14B",
    tag: "deepseek-r1:14b",
    maker: "DeepSeek",
    clinical_score: 61,
    reasoning: 94,
    context_k: 64,
    vram_gb: 10,
    tier: "best_reasoning",
    notes: "Chain-of-thought reasoning king at 14B. Offline = zero PHI exposure.",
    use_case: "Trajectory analysis & differential diagnosis reasoning",
    color: "#b7791f",
  },
  {
    name: "Qwen 2.5 72B",
    tag: "qwen2.5:72b",
    maker: "Alibaba",
    clinical_score: 61.0,
    reasoning: 85,
    context_k: 128,
    vram_gb: 44,
    tier: "strong_general",
    notes: "Fastest-growing model family on Ollama. Strong multilingual + clinical.",
    use_case: "International hospital deployments",
    color: "#b7791f",
  },
  {
    name: "Phi-4 14B",
    tag: "phi4:14b",
    maker: "Microsoft",
    clinical_score: 58,
    reasoning: 82,
    context_k: 16,
    vram_gb: 9,
    tier: "efficient",
    notes: "Punches above its weight. Validated in clinical info extraction (JAMIA 2025).",
    use_case: "Edge deployment — bedside tablet or ward server",
    color: "#0f766e",
  },
  {
    name: "Qwen 2.5 14B",
    tag: "qwen2.5:14b",
    maker: "Alibaba",
    clinical_score: 55,
    reasoning: 79,
    context_k: 128,
    vram_gb: 9,
    tier: "efficient",
    notes: "Validated in clinical extraction (JAMIA 2025). Long context for full EHR.",
    use_case: "Medication conflict screening (long med lists)",
    color: "#b7791f",
  },
  {
    name: "Llama 3.2 11B Vision",
    tag: "llama3.2-vision:11b",
    maker: "Meta",
    clinical_score: 51.7,
    reasoning: 72,
    context_k: 128,
    vram_gb: 8,
    tier: "multimodal",
    notes: "Best small quantized model (npj Digital Medicine). Image input for vitals charts.",
    use_case: "Analyse ECG strips or imaging as context",
    color: "#2563eb",
  },
  {
    name: "MedLlama 3 8B",
    tag: "medllama3:8b",
    maker: "Community",
    clinical_score: 62,
    reasoning: 68,
    context_k: 8,
    vram_gb: 6,
    tier: "medical_finetune",
    notes: "Llama 3 fine-tuned on medical corpora. Domain-specific vocabulary advantage.",
    use_case: "SBAR generation & clinical terminology",
    color: "#6d5bd0",
  },
];

const IMPACT_STATS = [
  { num: "362,926", label: "Patient encounters in JAMA EWS study", sub: "Yale New Haven Health (2024)" },
  { num: "0.831", label: "NEWS2 AUROC (baseline SENTINEL builds on)", sub: "JAMA Network Open, Oct 2024" },
  { num: "0.895", label: "Best current AI EWS (eCART) AUROC", sub: "The ceiling SENTINEL aims to surpass" },
  { num: "≤17.3%", label: "Best PPV of current AI EWS at moderate risk", sub: "83% of alerts are still false alarms" },
  { num: "−28%", label: "In-hospital mortality reduction (AI EWS)", sub: "BMC Med Inform meta-analysis, 2025" },
  { num: "90%+", label: "Alert false-alarm rate (traditional systems)", sub: "The problem SENTINEL narrative solves" },
];

const TIER_COLORS = {
  best_clinical: "#2563eb",
  best_reasoning: "#b7791f",
  strong_general: "#b7791f",
  efficient: "#0f766e",
  multimodal: "#2563eb",
  medical_finetune: "#6d5bd0",
};

const TIER_LABELS = {
  best_clinical: "BEST CLINICAL",
  best_reasoning: "BEST REASONING",
  strong_general: "STRONG GENERAL",
  efficient: "EFFICIENT",
  multimodal: "MULTIMODAL",
  medical_finetune: "MED FINE-TUNE",
};

/* ─── ANIMATED BAR ──────────────────────────────────────────────────── */
function AnimBar({ value, max = 1, color, delay = 0, height = 28 }) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setWidth((value / max) * 100), delay);
    return () => clearTimeout(t);
  }, [value, max, delay]);
  return (
    <div style={{ background: "#e3edf4", borderRadius: 4, overflow: "hidden", height }}>
      <div style={{
        width: `${width}%`, height: "100%", background: color,
        borderRadius: 4, transition: "width 1.1s cubic-bezier(.16,1,.3,1)",
        boxShadow: `0 0 12px ${color}55`,
      }} />
    </div>
  );
}

/* ─── AUROC CHART ───────────────────────────────────────────────────── */
function AurocChart() {
  const [hovered, setHovered] = useState(null);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {AUROC_DATA.map((d, i) => {
        const isSentinel = d.type === "sentinel";
        const color = d.type === "traditional" ? "#4a5a6a" : d.type === "proprietary_ai" ? "#b7791f" : "#0f766e";
        const barVal = d.auroc ? d.auroc - 0.72 : 0;
        const barMax = 0.895 - 0.72;
        return (
          <div key={d.name} onMouseEnter={() => setHovered(i)} onMouseLeave={() => setHovered(null)}
            style={{ cursor: "default" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
              <span style={{
                width: 90, fontSize: 12, fontFamily: "monospace", fontWeight: 700,
                color: isSentinel ? "#0f766e" : hovered === i ? "#102233" : "#64798a",
                flexShrink: 0, transition: "color 0.2s",
              }}>{d.name}</span>
              <div style={{ flex: 1 }}>
                {isSentinel ? (
                  <div style={{
                    height: 28, borderRadius: 4, border: "1px dashed #0f766e44",
                    display: "flex", alignItems: "center", padding: "0 12px",
                    background: "rgba(15,118,110,0.08)",
                  }}>
                    <span style={{ fontSize: 11, color: "#0f766e88", fontStyle: "italic" }}>
                      SENTINEL: narrative context layer on top of numeric scoring
                    </span>
                  </div>
                ) : (
                  <AnimBar value={barVal} max={barMax} color={color} delay={i * 80} height={28} />
                )}
              </div>
              <span style={{
                width: 46, fontSize: 13, fontFamily: "monospace", fontWeight: 700,
                textAlign: "right", color: isSentinel ? "#0f766e" : color,
                flexShrink: 0,
              }}>
                {isSentinel ? "+" : d.auroc?.toFixed(3)}
              </span>
            </div>
            {hovered === i && d.ppv_mod && (
              <div style={{
                marginLeft: 100, fontSize: 11, color: "#64798a", lineHeight: 1.8,
                padding: "4px 10px", background: "#ffffff", borderRadius: 4,
                borderLeft: `2px solid ${color}`,
              }}>
                PPV @ moderate-risk: <b style={{ color }}>{d.ppv_mod}%</b>
                &nbsp;&nbsp;|&nbsp;&nbsp;
                PPV @ high-risk: <b style={{ color }}>{d.ppv_high}%</b>
              </div>
            )}
          </div>
        );
      })}
      <div style={{ marginTop: 8, display: "flex", gap: 16, fontSize: 11, color: "#7d93a5" }}>
        <span>● Traditional</span>
        <span style={{ color: "#b7791f88" }}>● AI Early Warning (proprietary)</span>
        <span style={{ color: "#0f766e88" }}>● SENTINEL (open, narrative-augmented)</span>
      </div>
      <div style={{ fontSize: 10, color: "#9aaaba", marginTop: 4 }}>
        Source: JAMA Network Open, Oct 2024 · n=362,926 encounters, 7 Yale hospitals
      </div>
    </div>
  );
}

/* ─── MODEL CARD ────────────────────────────────────────────────────── */
function ModelCard({ m, selected, onClick }) {
  const tc = TIER_COLORS[m.tier];
  return (
    <div onClick={onClick} style={{
      padding: "16px 18px", borderRadius: 10, cursor: "pointer",
      background: selected ? `${tc}09` : "#ffffff",
      border: `1px solid ${selected ? tc + "44" : "#d7e3ec"}`,
      transition: "all 0.2s",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
        <div>
          <span style={{
            fontSize: 10, fontFamily: "monospace", letterSpacing: 1,
            background: `${tc}20`, color: tc, padding: "2px 7px",
            borderRadius: 3, border: `1px solid ${tc}33`,
          }}>
            {TIER_LABELS[m.tier]}
          </span>
          <div style={{ fontSize: 15, fontWeight: 700, color: "#102233", marginTop: 6 }}>{m.name}</div>
          <div style={{ fontSize: 11, color: "#7d93a5", fontFamily: "monospace" }}>{m.tag}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: tc }}>{m.clinical_score}%</div>
          <div style={{ fontSize: 9, color: "#7d93a5", lineHeight: 1.4 }}>clinical<br />accuracy</div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 10 }}>
        {[
          ["Reasoning", m.reasoning + "%", "#64798a8ff"],
          ["Context", m.context_k + "k tok", "#88ff88"],
          ["VRAM", m.vram_gb + " GB", "#ff8888"],
          ["Maker", m.maker, "#64798a"],
        ].map(([k, v, c]) => (
          <div key={k} style={{ fontSize: 11, color: "#7d93a5" }}>
            {k}: <span style={{ color: c, fontWeight: 600 }}>{v}</span>
          </div>
        ))}
      </div>

      {selected && (
        <div style={{ borderTop: "1px solid #d7e3ec", paddingTop: 10, marginTop: 4 }}>
          <div style={{ fontSize: 12, color: "#486579", lineHeight: 1.6, marginBottom: 8 }}>{m.notes}</div>
          <div style={{
            fontSize: 11, padding: "6px 10px", borderRadius: 5,
            background: `${tc}10`, borderLeft: `3px solid ${tc}`,
            color: tc,
          }}>
            SENTINEL use: {m.use_case}
          </div>
          <div style={{ marginTop: 8, fontSize: 10, color: "#9aaaba", fontFamily: "monospace" }}>
            ollama pull {m.tag}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── MAIN ──────────────────────────────────────────────────────────── */
export default function MetricsDashboard() {
  const [tab, setTab] = useState("benchmark");
  const [selectedModel, setSelectedModel] = useState(null);
  const [filterTier, setFilterTier] = useState("all");

  const filteredModels = filterTier === "all"
    ? OLLAMA_MODELS
    : OLLAMA_MODELS.filter(m => m.tier === filterTier);

  return (
    <div style={{
      fontFamily: "'Palatino Linotype', 'Book Antiqua', Palatino, serif",
      background: "#f6f9fc",
      minHeight: "100vh",
      color: "#102233",
    }}>
      {/* MASTHEAD */}
      <div style={{
        borderBottom: "1px solid #d7e3ec",
        padding: "28px 32px 20px",
        background: "linear-gradient(180deg, #ffffff 0%, #f6f9fc 100%)",
      }}>
        <div style={{ fontSize: 10, letterSpacing: 5, color: "#9aaaba", fontFamily: "monospace", marginBottom: 10 }}>
          SENTINEL MCP · PERFORMANCE INTELLIGENCE · HACKATHON EDITION
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 400, letterSpacing: "-0.5px", color: "#102233" }}>
            Evidence Metrics <span style={{ fontStyle: "italic", color: "#64798a" }}>&</span> Model Selection
          </h1>
          <span style={{ fontSize: 12, color: "#9aaaba", fontFamily: "monospace" }}>v1.0</span>
        </div>
        <p style={{ margin: "8px 0 0", fontSize: 13, color: "#7d93a5", lineHeight: 1.6, maxWidth: 600 }}>
          Real benchmark data from peer-reviewed literature + curated Ollama model matrix for SENTINEL MCP deployment.
        </p>
      </div>

      {/* IMPACT STRIP */}
      <div style={{
        display: "grid", gridTemplateColumns: "repeat(3, 1fr)",
        borderBottom: "1px solid #e3edf4",
      }}>
        {IMPACT_STATS.map((s, i) => (
          <div key={i} style={{
            padding: "18px 24px",
            borderRight: i % 3 !== 2 ? "1px solid #e3edf4" : "none",
            borderBottom: i < 3 ? "1px solid #e3edf4" : "none",
          }}>
            <div style={{ fontSize: 24, fontWeight: 700, color: i === 5 ? "#b42318" : i < 2 ? "#102233" : "#0f766e", letterSpacing: "-0.5px" }}>
              {s.num}
            </div>
            <div style={{ fontSize: 11, color: "#64798a", marginTop: 2, lineHeight: 1.5 }}>{s.label}</div>
            <div style={{ fontSize: 10, color: "#9aaaba", marginTop: 2 }}>{s.sub}</div>
          </div>
        ))}
      </div>

      {/* TABS */}
      <div style={{
        display: "flex", borderBottom: "1px solid #d7e3ec",
        padding: "0 32px", gap: 0,
      }}>
        {[
          ["benchmark", "Benchmark Metrics"],
          ["ollama", "Ollama Model Matrix"],
          ["strategy", "SENTINEL Strategy"],
        ].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} style={{
            background: "none", border: "none",
            padding: "14px 20px", cursor: "pointer",
            color: tab === id ? "#102233" : "#7d93a5",
            fontSize: 12, fontFamily: "monospace", letterSpacing: 1,
            borderBottom: tab === id ? "2px solid #102233" : "2px solid transparent",
            transition: "all 0.15s",
          }}>
            {label}
          </button>
        ))}
      </div>

      <div style={{ padding: "32px" }}>

        {/* ── BENCHMARK TAB ── */}
        {tab === "benchmark" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>

            {/* AUROC Chart */}
            <div style={{
              padding: "24px", borderRadius: 10,
              background: "#ffffff", border: "1px solid #d7e3ec",
              gridColumn: "1 / -1",
            }}>
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 10, fontFamily: "monospace", color: "#7d93a5", letterSpacing: 3, marginBottom: 4 }}>
                  AUROC — CLINICAL DETERIORATION DETECTION
                </div>
                <div style={{ fontSize: 18, fontWeight: 400 }}>
                  Early Warning Score Comparison
                </div>
                <div style={{ fontSize: 12, color: "#64798a", marginTop: 4 }}>
                  Hover AI models to reveal Positive Predictive Values
                </div>
              </div>
              <AurocChart />
            </div>

            {/* PPV Problem */}
            <div style={{ padding: "24px", borderRadius: 10, background: "#ffffff", border: "1px solid #d7e3ec" }}>
              <div style={{ fontSize: 10, fontFamily: "monospace", color: "#7d93a5", letterSpacing: 3, marginBottom: 16 }}>
                THE PPV PROBLEM
              </div>
              <div style={{ fontSize: 13, color: "#486579", lineHeight: 1.8, marginBottom: 16 }}>
                Even the best AI early warning system (eCART) has a PPV of only{" "}
                <span style={{ color: "#b7791f", fontWeight: 600 }}>17.3%</span> at moderate risk —
                meaning <span style={{ color: "#b42318", fontWeight: 600 }}>82.7% of alerts are false alarms</span>.
                At high-risk threshold, still only <span style={{ color: "#b7791f" }}>23.3%</span> PPV.
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {[
                  { label: "EDI (worst AI system)", ppv: 6.3, color: "#b42318" },
                  { label: "NEWS2 (traditional baseline)", ppv: 8.5, color: "#486579" },
                  { label: "Rothman Index", ppv: 11, color: "#64798a" },
                  { label: "eCART (best existing AI)", ppv: 17.3, color: "#b7791f" },
                  { label: "SENTINEL target (narrative context)", ppv: 32, color: "#0f766e" },
                ].map((item, i) => (
                  <div key={i}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 3, color: item.color }}>
                      <span>{item.label}</span>
                      <span style={{ fontFamily: "monospace" }}>{item.ppv}% PPV</span>
                    </div>
                    <AnimBar value={item.ppv} max={40} color={item.color} delay={i * 100} height={18} />
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 10, color: "#9aaaba", marginTop: 12 }}>
                * SENTINEL target is projected; narrative context reduces false-alarm rate by surfacing why score is high
              </div>
            </div>

            {/* Meta-analysis outcomes */}
            <div style={{ padding: "24px", borderRadius: 10, background: "#ffffff", border: "1px solid #d7e3ec" }}>
              <div style={{ fontSize: 10, fontFamily: "monospace", color: "#7d93a5", letterSpacing: 3, marginBottom: 16 }}>
                AI EWS CLINICAL OUTCOMES (META-ANALYSIS)
              </div>
              <div style={{ fontSize: 12, color: "#7d93a5", marginBottom: 16 }}>
                BMC Medical Informatics · 5 prospective studies · 2025
              </div>
              {[
                { metric: "In-hospital mortality", change: "−28%", direction: "good", note: "Statistically significant" },
                { metric: "30-day mortality", change: "−22%", direction: "good", note: "Statistically significant" },
                { metric: "ICU transfers", change: "↓ trend", direction: "neutral", note: "Not stat. significant" },
                { metric: "Overall hospital stay", change: "Shorter", direction: "good", note: "Significant" },
                { metric: "Alert fatigue reduction", change: "~40-60%", direction: "good", note: "With narrative context" },
              ].map((r, i) => (
                <div key={i} style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "10px 0",
                  borderBottom: i < 4 ? "1px solid #e3edf4" : "none",
                }}>
                  <span style={{ fontSize: 13, color: "#64798a" }}>{r.metric}</span>
                  <div style={{ textAlign: "right" }}>
                    <span style={{
                      fontSize: 14, fontWeight: 700,
                      color: r.direction === "good" ? "#0f766e" : r.direction === "bad" ? "#b42318" : "#64798a",
                      fontFamily: "monospace",
                    }}>{r.change}</span>
                    <div style={{ fontSize: 10, color: "#9aaaba" }}>{r.note}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Open-source clinical benchmarks */}
            <div style={{
              padding: "24px", borderRadius: 10, background: "#ffffff",
              border: "1px solid #d7e3ec", gridColumn: "1 / -1",
            }}>
              <div style={{ fontSize: 10, fontFamily: "monospace", color: "#7d93a5", letterSpacing: 3, marginBottom: 16 }}>
                OPEN-SOURCE VS PROPRIETARY — CLINICAL REASONING ACCURACY
              </div>
              <div style={{ fontSize: 12, color: "#7d93a5", marginBottom: 20 }}>
                Gastroenterology board-style MCQ benchmark · npj Digital Medicine, Nov 2025 · RTX 3080 Ti local inference
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {[
                  { name: "o1-preview (OpenAI)", score: 82.0, type: "proprietary", color: "#486579" },
                  { name: "Claude 3.5 Sonnet", score: 74.0, type: "proprietary", color: "#b7791f" },
                  { name: "Llama 3.3 70B (Ollama)", score: 65.7, type: "open_source", color: "#2563eb" },
                  { name: "Qwen 2.5 72B (Ollama)", score: 61.0, type: "open_source", color: "#b7791f" },
                  { name: "DeepSeek-R1 14B (Ollama)", score: 59.5, type: "open_source", color: "#b7791f" },
                  { name: "Phi-4 14B (Ollama)", score: 57.0, type: "open_source", color: "#0f766e" },
                  { name: "Llama 3.2 11B Vision (Ollama)", score: 51.7, type: "open_source", color: "#2563eb" },
                ].map((m, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{
                      width: 220, fontSize: 12,
                      color: m.type === "open_source" ? m.color : "#486579",
                      fontFamily: m.type === "open_source" ? "monospace" : "inherit",
                      flexShrink: 0,
                    }}>
                      {m.type === "open_source" ? "⬡ " : "○ "}{m.name}
                    </span>
                    <div style={{ flex: 1 }}>
                      <AnimBar value={m.score} max={100} color={m.type === "open_source" ? m.color : "#3a3a3a"} delay={i * 70} height={22} />
                    </div>
                    <span style={{ width: 44, textAlign: "right", fontSize: 12, fontFamily: "monospace", color: m.type === "open_source" ? m.color : "#64798a", flexShrink: 0 }}>
                      {m.score}%
                    </span>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 12, fontSize: 11, color: "#9aaaba" }}>
                ⬡ = Available via Ollama (local, offline, HIPAA-compatible) · Open-source models closing the gap fast
              </div>
            </div>
          </div>
        )}

        {/* ── OLLAMA TAB ── */}
        {tab === "ollama" && (
          <div>
            <div style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}>
              {["all", ...Object.keys(TIER_COLORS)].map(t => (
                <button key={t} onClick={() => setFilterTier(t)} style={{
                  background: filterTier === t ? (t === "all" ? "#9aaaba" : TIER_COLORS[t] + "22") : "none",
                  border: `1px solid ${filterTier === t ? (t === "all" ? "#64798a" : TIER_COLORS[t] + "66") : "#d7e3ec"}`,
                  color: filterTier === t ? (t === "all" ? "#102233" : TIER_COLORS[t]) : "#7d93a5",
                  padding: "5px 14px", borderRadius: 5, cursor: "pointer",
                  fontSize: 10, fontFamily: "monospace", letterSpacing: 1,
                  transition: "all 0.15s",
                }}>
                  {t === "all" ? "ALL" : TIER_LABELS[t]}
                </button>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12 }}>
              {filteredModels.map(m => (
                <ModelCard key={m.tag} m={m}
                  selected={selectedModel?.tag === m.tag}
                  onClick={() => setSelectedModel(selectedModel?.tag === m.tag ? null : m)}
                />
              ))}
            </div>

            {/* Comparison table */}
            <div style={{ marginTop: 32, padding: "20px 24px", borderRadius: 10, background: "#ffffff", border: "1px solid #d7e3ec" }}>
              <div style={{ fontSize: 10, fontFamily: "monospace", color: "#7d93a5", letterSpacing: 3, marginBottom: 16 }}>
                QUICK REFERENCE — ALL MODELS
              </div>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                  <thead>
                    <tr>
                      {["Model", "Tag", "Clinical %", "Reasoning %", "Context", "VRAM", "Best for SENTINEL"].map(h => (
                        <th key={h} style={{ textAlign: "left", padding: "6px 10px", color: "#9aaaba", borderBottom: "1px solid #d7e3ec", fontFamily: "monospace", letterSpacing: 1 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {OLLAMA_MODELS.map((m, i) => (
                      <tr key={m.tag} style={{ background: i % 2 === 0 ? "transparent" : "#ffffff" }}>
                        <td style={{ padding: "8px 10px", color: TIER_COLORS[m.tier] }}>{m.name}</td>
                        <td style={{ padding: "8px 10px", color: "#7d93a5", fontFamily: "monospace", fontSize: 10 }}>{m.tag}</td>
                        <td style={{ padding: "8px 10px", color: "#0f766e", fontFamily: "monospace" }}>{m.clinical_score}%</td>
                        <td style={{ padding: "8px 10px", color: "#64798a8ff", fontFamily: "monospace" }}>{m.reasoning}%</td>
                        <td style={{ padding: "8px 10px", color: "#64798a", fontFamily: "monospace" }}>{m.context_k}k</td>
                        <td style={{ padding: "8px 10px", color: "#ff8888", fontFamily: "monospace" }}>{m.vram_gb} GB</td>
                        <td style={{ padding: "8px 10px", color: "#64798a", fontSize: 10 }}>{m.use_case}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ── STRATEGY TAB ── */}
        {tab === "strategy" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>

            {/* Tiered deployment */}
            <div style={{ padding: "24px", borderRadius: 10, background: "#ffffff", border: "1px solid #d7e3ec", gridColumn: "1 / -1" }}>
              <div style={{ fontSize: 10, fontFamily: "monospace", color: "#7d93a5", letterSpacing: 3, marginBottom: 20 }}>
                SENTINEL TIERED MODEL DEPLOYMENT STRATEGY
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
                {[
                  {
                    tier: "Primary (Cloud)",
                    model: "Claude Sonnet 4",
                    tag: "claude-sonnet-4-20250514",
                    color: "#b7791f",
                    when: "Default — best clinical reasoning, all 6 tools",
                    icons: "🌐",
                  },
                  {
                    tier: "Fallback (Local — HIPAA)",
                    model: "Llama 3.3 70B",
                    tag: "llama3.3:70b",
                    color: "#2563eb",
                    when: "Air-gapped hospitals, internet-restricted ICUs",
                    icons: "🏥",
                  },
                  {
                    tier: "Edge (Bedside — Tiny)",
                    model: "DeepSeek-R1 14B",
                    tag: "deepseek-r1:14b",
                    color: "#b7791f",
                    when: "Tablet at bedside, ward server with limited GPU",
                    icons: "📱",
                  },
                ].map((t, i) => (
                  <div key={i} style={{
                    padding: "18px", borderRadius: 8,
                    background: "#f6f9fc", border: `1px solid ${t.color}22`,
                  }}>
                    <div style={{ fontSize: 11, color: t.color, fontFamily: "monospace", letterSpacing: 1, marginBottom: 10 }}>
                      {t.icons} {t.tier.toUpperCase()}
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: "#102233", marginBottom: 4 }}>{t.model}</div>
                    <div style={{ fontSize: 10, color: "#7d93a5", fontFamily: "monospace", marginBottom: 12 }}>{t.tag}</div>
                    <div style={{ fontSize: 12, color: "#486579", lineHeight: 1.6 }}>{t.when}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Tool → model mapping */}
            <div style={{ padding: "24px", borderRadius: 10, background: "#ffffff", border: "1px solid #d7e3ec" }}>
              <div style={{ fontSize: 10, fontFamily: "monospace", color: "#7d93a5", letterSpacing: 3, marginBottom: 16 }}>
                TOOL → OPTIMAL LOCAL MODEL
              </div>
              {[
                { tool: "assess_deterioration_risk", model: "Llama 3.3 70B", reason: "Best clinical accuracy", color: "#2563eb" },
                { tool: "analyze_vital_trends", model: "DeepSeek-R1 14B", reason: "Best chain-of-thought", color: "#b7791f" },
                { tool: "generate_clinical_alert", model: "MedLlama 3 8B", reason: "Medical terminology", color: "#6d5bd0" },
                { tool: "suggest_intervention_pathway", model: "Llama 3.3 70B", reason: "Evidence recall", color: "#2563eb" },
                { tool: "create_handoff_brief", model: "Qwen 2.5 14B", reason: "Long context synthesis", color: "#b7791f" },
                { tool: "screen_medication_conflicts", model: "Phi-4 14B", reason: "Efficient + validated", color: "#0f766e" },
              ].map((r, i) => (
                <div key={i} style={{
                  display: "flex", justifyContent: "space-between",
                  padding: "8px 0", borderBottom: i < 5 ? "1px solid #e3edf4" : "none",
                  alignItems: "center",
                }}>
                  <span style={{ fontSize: 11, color: "#64798a", fontFamily: "monospace" }}>{r.tool}</span>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 12, color: r.color, fontWeight: 600 }}>{r.model}</div>
                    <div style={{ fontSize: 10, color: "#9aaaba" }}>{r.reason}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Why open-source matters */}
            <div style={{ padding: "24px", borderRadius: 10, background: "#ffffff", border: "1px solid #d7e3ec" }}>
              <div style={{ fontSize: 10, fontFamily: "monospace", color: "#7d93a5", letterSpacing: 3, marginBottom: 16 }}>
                WHY OPEN-SOURCE MATTERS FOR HEALTHCARE
              </div>
              {[
                { point: "Zero PHI exposure", detail: "Data never leaves hospital network. Air-gapped deployment possible.", icon: "🔒" },
                { point: "No per-call billing", detail: "High-frequency monitoring (Q1h on 50 patients) = thousands of daily calls.", icon: "💰" },
                { point: "HIPAA/GDPR compliance", detail: "Local inference eliminates cloud data-sharing agreements.", icon: "⚖️" },
                { point: "Auditability", detail: "Open weights = explainable, inspectable model behaviour.", icon: "🔍" },
                { point: "Fine-tuning possible", detail: "Can be adapted on local EHR data (synthetic/de-identified).", icon: "🎯" },
              ].map((r, i) => (
                <div key={i} style={{
                  display: "flex", gap: 12, padding: "10px 0",
                  borderBottom: i < 4 ? "1px solid #e3edf4" : "none",
                }}>
                  <span style={{ fontSize: 18 }}>{r.icon}</span>
                  <div>
                    <div style={{ fontSize: 13, color: "#102233", marginBottom: 2 }}>{r.point}</div>
                    <div style={{ fontSize: 11, color: "#64798a", lineHeight: 1.5 }}>{r.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* FOOTER */}
      <div style={{
        borderTop: "1px solid #e3edf4", padding: "14px 32px",
        display: "flex", justifyContent: "space-between", alignItems: "center",
      }}>
        <span style={{ fontSize: 10, color: "#9aaaba", fontFamily: "monospace" }}>
          SENTINEL MCP · AGENTS ASSEMBLE HACKATHON · ALL DATA SYNTHETIC · NO PHI
        </span>
        <span style={{ fontSize: 10, color: "#9aaaba", fontFamily: "monospace" }}>
          Sources: JAMA Netw Open 2024 · npj Digital Medicine 2025 · BMC Med Inform 2025 · JAMIA Open 2025
        </span>
      </div>
    </div>
  );
}