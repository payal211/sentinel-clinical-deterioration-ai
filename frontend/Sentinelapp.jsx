import { useState, useEffect, useCallback, useRef } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";

/* ─── GOOGLE FONTS ─────────────────────────────────────────────────── */
const fontLink = document.createElement("link");
fontLink.rel = "stylesheet";
fontLink.href = "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;400;500;600;700&family=IBM+Plex+Sans+Condensed:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400&family=IBM+Plex+Sans:wght@300;400;500;600&display=swap";
document.head.appendChild(fontLink);

/* ─── DESIGN TOKENS ────────────────────────────────────────────────── */
const C = {
  bg0: "#f6f9fc", bg1: "#ffffff", bg2: "#eef4f8", bg3: "#e3edf4",
  border: "#d7e3ec", borderBright: "#9fb7c8",
  text: "#102233", textSub: "#486579", textMute: "#7d93a5",
  teal: "#0f766e", tealDim: "#d9f2ee",
  amber: "#b7791f", amberDim: "#fff4db",
  red: "#b42318", redDim: "#fee4e2",
  blue: "#2563eb", blueDim: "#dbeafe",
  green: "#15803d",
};

const S = {
  mono: "'IBM Plex Mono', monospace",
  cond: "'IBM Plex Sans Condensed', sans-serif",
  sans: "'IBM Plex Sans', sans-serif",
};

/* ─── SYNTHETIC PATIENT DATA ───────────────────────────────────────── */
const PATIENTS = [
  { id:"SYN-001", name:"Alex Synthetic", age:71, sex:"M", ward:"Ortho 4B", bed:"B12",
    admission:"Post hip arthroplasty — POD 2", comorbidities:["HF EF40%","T2DM","HTN"],
    meds:[{name:"Bisoprolol",dose:"5mg",route:"PO",freq:"OD"},{name:"Enoxaparin",dose:"40mg",route:"SC",freq:"OD"},{name:"Ibuprofen",dose:"400mg",route:"PO",freq:"TDS"},{name:"Ramipril",dose:"5mg",route:"PO",freq:"OD"}],
    allergies:["Penicillin"], labFlags:["elevated_crp","elevated_wbc","elevated_creatinine"],
    vitals:{hr:78,sbp:102,dbp:64,rr:20,spo2:94,temp:38.4,avpu:1,o2:false},
    context:"Post-op day 2 hip arthroplasty. On bisoprolol for HF. Nurse note: Patient confused this morning — wife reports this is new. UO 25 mL/hr last 4h. CRP spiked 45→210 overnight.",
    trend:[{t:"06:00",hr:68,sbp:116,rr:15,spo2:97,temp:37.1},{t:"09:00",hr:72,sbp:112,rr:17,spo2:96,temp:37.6},{t:"12:00",hr:75,sbp:109,rr:18,spo2:95,temp:38.0},{t:"15:00",hr:77,sbp:105,rr:19,spo2:94,temp:38.3},{t:"18:00",hr:78,sbp:102,rr:20,spo2:94,temp:38.4}],
    scenario:"early_sepsis" },

  { id:"SYN-002", name:"Jordan Fakeham", age:68, sex:"F", ward:"Resp 2A", bed:"A08",
    admission:"COPD exacerbation — day 3 IV abx", comorbidities:["COPD GOLD II","Obesity BMI38","OSA"],
    meds:[{name:"Salbutamol",dose:"2.5mg",route:"NEB",freq:"QDS"},{name:"Prednisolone",dose:"30mg",route:"PO",freq:"OD"},{name:"Co-amoxiclav",dose:"1.2g",route:"IV",freq:"TDS"}],
    allergies:["NKDA"], labFlags:["elevated_crp","elevated_wbc"],
    vitals:{hr:98,sbp:138,dbp:86,rr:26,spo2:91,temp:37.9,avpu:0,o2:true},
    context:"Day 3 COPD exacerbation. Baseline SpO2 91-93% at home. Nurse: Breathing harder today — using accessory muscles. SpO2 same but feels more breathless than yesterday.",
    trend:[{t:"06:00",hr:88,sbp:145,rr:20,spo2:93,temp:37.4},{t:"09:00",hr:91,sbp:142,rr:22,spo2:93,temp:37.6},{t:"12:00",hr:94,sbp:140,rr:24,spo2:92,temp:37.8},{t:"15:00",hr:96,sbp:139,rr:25,spo2:91,temp:37.9},{t:"18:00",hr:98,sbp:138,rr:26,spo2:91,temp:37.9}],
    scenario:"respiratory_failure" },

  { id:"SYN-003", name:"Morgan Testsworth", age:64, sex:"M", ward:"Cardiac ICU", bed:"C02",
    admission:"Post-CABG 3-vessel — POD 1", comorbidities:["HTN","T2DM","CKD stage 3"],
    meds:[{name:"Aspirin",dose:"75mg",route:"PO",freq:"OD"},{name:"Metoprolol",dose:"12.5mg",route:"PO",freq:"BD"},{name:"Furosemide",dose:"40mg",route:"IV",freq:"BD"},{name:"Morphine",dose:"5mg",route:"PO",freq:"PRN"}],
    allergies:["Latex"], labFlags:["elevated_troponin","elevated_creatinine","low_haemoglobin"],
    vitals:{hr:118,sbp:88,dbp:58,rr:22,spo2:96,temp:35.8,avpu:0,o2:true},
    context:"18h post 3-vessel CABG. Chest drain output 80 mL/hr (was 20). Nurse: Cold to touch, hands pale. Feels faint sitting up.",
    trend:[{t:"06:00",hr:88,sbp:118,rr:16,spo2:98,temp:36.5},{t:"09:00",hr:96,sbp:110,rr:18,spo2:97,temp:36.2},{t:"12:00",hr:104,sbp:102,rr:19,spo2:97,temp:36.0},{t:"15:00",hr:111,sbp:95,rr:21,spo2:96,temp:35.9},{t:"18:00",hr:118,sbp:88,rr:22,spo2:96,temp:35.8}],
    scenario:"hemodynamic_instability" },

  { id:"SYN-004", name:"Casey Placeholder", age:79, sex:"F", ward:"Medical 3C", bed:"C15",
    admission:"CAP — day 3 IV antibiotics", comorbidities:["AF on warfarin","HTN","Previous DVT"],
    meds:[{name:"Warfarin",dose:"3mg",route:"PO",freq:"OD"},{name:"Ramipril",dose:"5mg",route:"PO",freq:"OD"},{name:"Co-amoxiclav",dose:"625mg",route:"PO",freq:"TDS"}],
    allergies:["Aspirin"], labFlags:["prolonged_inr","elevated_crp"],
    vitals:{hr:58,sbp:172,dbp:94,rr:12,spo2:95,temp:37.3,avpu:1,o2:false},
    context:"Day 3 CAP treatment. AF, INR 3.8 (supratherapeutic). Nurse: Much less responsive today — daughter says 'not herself'. BP higher than usual.",
    trend:[{t:"06:00",hr:72,sbp:142,rr:14,spo2:97,temp:37.1},{t:"09:00",hr:68,sbp:152,rr:13,spo2:96,temp:37.2},{t:"12:00",hr:62,sbp:162,rr:13,spo2:96,temp:37.3},{t:"15:00",hr:60,sbp:168,rr:12,spo2:95,temp:37.3},{t:"18:00",hr:58,sbp:172,rr:12,spo2:95,temp:37.3}],
    scenario:"neurological_change" },

  { id:"SYN-005", name:"Riley Simdata", age:34, sex:"M", ward:"Medical 2A", bed:"A21",
    admission:"DKA — resolving", comorbidities:["T2DM","Obesity BMI38"],
    meds:[{name:"Insulin VRIII",dose:"variable",route:"IV",freq:"continuous"},{name:"0.9% NaCl",dose:"1L",route:"IV",freq:"4h"}],
    allergies:["NKDA"], labFlags:[],
    vitals:{hr:82,sbp:118,dbp:74,rr:15,spo2:98,temp:37.0,avpu:0,o2:false},
    context:"Admitted 36h ago with DKA. Responding well. Ketones clearing. BG 9.2 mmol/L. Nurse: Feels much better this afternoon. Eating small amounts.",
    trend:[{t:"06:00",hr:108,sbp:102,rr:22,spo2:96,temp:37.5},{t:"09:00",hr:100,sbp:108,rr:19,spo2:97,temp:37.3},{t:"12:00",hr:94,sbp:112,rr:17,spo2:98,temp:37.1},{t:"15:00",hr:88,sbp:115,rr:16,spo2:98,temp:37.0},{t:"18:00",hr:82,sbp:118,rr:15,spo2:98,temp:37.0}],
    scenario:"normal" },

  { id:"SYN-006", name:"Avery Mockford", age:56, sex:"F", ward:"Surgical 5D", bed:"D04",
    admission:"Bowel obstruction — conservative", comorbidities:["Hypertension","Hypothyroid"],
    meds:[{name:"Amlodipine",dose:"10mg",route:"PO",freq:"OD"},{name:"Levothyroxine",dose:"100mcg",route:"PO",freq:"OD"},{name:"Morphine",dose:"5mg",route:"SC",freq:"PRN"}],
    allergies:["NKDA"], labFlags:["low_albumin"],
    vitals:{hr:91,sbp:128,dbp:82,rr:18,spo2:96,temp:37.6,avpu:0,o2:false},
    context:"Day 2 conservative bowel obstruction management. NBM. NG tube in situ. Nurse: UO adequate, abdomen still distended but pain improving.",
    trend:[{t:"06:00",hr:96,sbp:132,rr:19,spo2:96,temp:37.4},{t:"09:00",hr:94,sbp:131,rr:18,spo2:96,temp:37.5},{t:"12:00",hr:92,sbp:130,rr:18,spo2:96,temp:37.6},{t:"15:00",hr:91,sbp:129,rr:18,spo2:96,temp:37.6},{t:"18:00",hr:91,sbp:128,rr:18,spo2:96,temp:37.6}],
    scenario:"normal" },
];

/* ─── NEWS2 CALCULATOR ─────────────────────────────────────────────── */
function calcNEWS2(v) {
  let s = 0, b = {};
  const rr = v.rr??16; const rrS = rr<=8?3:rr<=11?1:rr<=20?0:rr<=24?2:3; s+=rrS; b.rr=rrS;
  const spo2 = v.spo2??97; const sS = spo2<=91?3:spo2<=93?2:spo2<=95?1:0; s+=sS; b.spo2=sS;
  const sbp = v.sbp??120; const bpS = sbp<=90?3:sbp<=100?2:sbp<=110?1:sbp<=219?0:3; s+=bpS; b.sbp=bpS;
  const hr = v.hr??72; const hrS = hr<=40?3:hr<=50?1:hr<=90?0:hr<=110?1:hr<=130?2:3; s+=hrS; b.hr=hrS;
  const temp = v.temp??37; const tS = temp<=35?3:temp<=36?1:temp<=38?0:temp<=39?1:2; s+=tS; b.temp=tS;
  const avS = (v.avpu??0)>0?3:0; s+=avS; b.avpu=avS;
  const o2S = v.o2?2:0; s+=o2S; b.o2=o2S;
  const band = s<=4?"LOW":s<=6?"MEDIUM":"HIGH";
  return { total:s, band, sub:b };
}

/* ─── ANTHROPIC API CALL ───────────────────────────────────────────── */
async function callClaude(system, user, maxTokens=500) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body: JSON.stringify({
      model:"claude-sonnet-4-20250514",
      max_tokens: maxTokens,
      system,
      messages:[{role:"user",content:user}]
    })
  });
  const data = await res.json();
  return data.content?.[0]?.text ?? "Error calling AI";
}

/* ─── RISK COLORS ──────────────────────────────────────────────────── */
const riskColor = b => b==="HIGH"?C.red:b==="MEDIUM"?C.amber:C.teal;
const riskBg    = b => b==="HIGH"?C.redDim:b==="MEDIUM"?C.amberDim:C.tealDim;

/* ─── SMALL COMPONENTS ─────────────────────────────────────────────── */
function Badge({ children, color = C.teal, bg }) {
  return (
    <span style={{ fontFamily:S.mono, fontSize:10, letterSpacing:1, fontWeight:600,
      color, background: bg||color+"22", border:`1px solid ${color}44`,
      padding:"2px 8px", borderRadius:3, whiteSpace:"nowrap" }}>
      {children}
    </span>
  );
}

function Spinner() {
  const [dots, setDots] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setDots(d => (d+1)%4), 280);
    return () => clearInterval(t);
  }, []);
  return <span style={{ fontFamily:S.mono, color:C.blue, fontSize:12 }}>
    SENTINEL PROCESSING{".".repeat(dots)}
  </span>;
}

function VitalCell({ label, value, unit, score }) {
  const scoreColor = score===0?C.teal:score===1?C.blue:score===2?C.amber:C.red;
  return (
    <div style={{ background:C.bg2, border:`1px solid ${score>1?scoreColor+"44":C.border}`,
      borderRadius:8, padding:"12px 14px", minWidth:90 }}>
      <div style={{ fontFamily:S.mono, fontSize:9, color:C.textMute, letterSpacing:2, marginBottom:4 }}>{label}</div>
      <div style={{ fontFamily:S.mono, fontSize:22, fontWeight:700, color:scoreColor, lineHeight:1 }}>
        {value}<span style={{ fontSize:11, color:C.textSub, marginLeft:2 }}>{unit}</span>
      </div>
      <div style={{ marginTop:6, fontSize:10, fontFamily:S.mono, color:scoreColor }}>
        {score===0?"●  0pts":`▲  +${score}pts`}
      </div>
    </div>
  );
}

function Pulse({ active }) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setOn(o => !o), 600);
    return () => clearInterval(t);
  }, [active]);
  return <span style={{ display:"inline-block", width:8, height:8, borderRadius:"50%",
    background: active ? (on ? C.red : "transparent") : C.teal,
    border: active ? `1px solid ${C.red}` : `1px solid ${C.teal}`,
    transition:"background 0.15s", verticalAlign:"middle", marginRight:6 }} />;
}

function SectionTitle({ children }) {
  return <div style={{ fontFamily:S.mono, fontSize:10, letterSpacing:3, color:C.textMute,
    marginBottom:14, paddingBottom:8, borderBottom:`1px solid ${C.border}` }}>{children}</div>;
}

function PanelCard({ children, style={} }) {
  return <div style={{ background:C.bg1, border:`1px solid ${C.border}`,
    borderRadius:10, padding:"20px 22px", ...style }}>{children}</div>;
}

/* ─── WARD PATIENT ROW ─────────────────────────────────────────────── */
function PatientRow({ p, onSelect, active }) {
  const n2 = calcNEWS2(p.vitals);
  const rc = riskColor(n2.band);
  return (
    <div onClick={() => onSelect(p)} style={{
      display:"grid", gridTemplateColumns:"36px 1fr 90px 80px 90px 90px 90px 120px",
      alignItems:"center", gap:12, padding:"11px 16px", cursor:"pointer",
      background: active ? C.bg3 : "transparent",
      borderBottom:`1px solid ${C.border}`,
      borderLeft:`3px solid ${active ? C.blue : "transparent"}`,
      transition:"all 0.15s",
    }}>
      <Pulse active={n2.band==="HIGH"} />
      <div>
        <div style={{ fontFamily:S.cond, fontSize:14, fontWeight:600, color:C.text }}>{p.name}</div>
        <div style={{ fontFamily:S.mono, fontSize:10, color:C.textSub }}>{p.id} · {p.ward} · Bed {p.bed}</div>
      </div>
      <div style={{ fontFamily:S.cond, fontSize:12, color:C.textSub }}>{p.age}y {p.sex}</div>
      <div style={{ fontFamily:S.mono, fontSize:18, fontWeight:700, color:rc, textAlign:"center" }}>{n2.total}</div>
      <Badge color={rc} bg={riskBg(n2.band)}>{n2.band}</Badge>
      <div style={{ fontFamily:S.mono, fontSize:13, color:C.textSub }}>{p.vitals.hr} bpm</div>
      <div style={{ fontFamily:S.mono, fontSize:13, color:C.textSub }}>{p.vitals.sbp}/{p.vitals.dbp}</div>
      <div style={{ fontFamily:S.mono, fontSize:13, color:p.vitals.spo2<94?C.amber:C.textSub }}>{p.vitals.spo2}% SpO₂</div>
    </div>
  );
}

/* ─── VITALS INPUT ─────────────────────────────────────────────────── */
function VitalsInput({ vitals, onChange }) {
  const fields = [
    { key:"hr",   label:"Heart Rate",   unit:"bpm",  min:20,  max:300 },
    { key:"sbp",  label:"Systolic BP",  unit:"mmHg", min:50,  max:280 },
    { key:"dbp",  label:"Diastolic BP", unit:"mmHg", min:30,  max:180 },
    { key:"rr",   label:"Resp Rate",    unit:"/min", min:4,   max:60  },
    { key:"spo2", label:"SpO₂",         unit:"%",    min:60,  max:100 },
    { key:"temp", label:"Temperature",  unit:"°C",   min:32,  max:43, step:0.1 },
  ];
  return (
    <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12 }}>
      {fields.map(f => (
        <div key={f.key}>
          <label style={{ fontFamily:S.mono, fontSize:10, color:C.textMute, letterSpacing:1, display:"block", marginBottom:5 }}>
            {f.label.toUpperCase()}
          </label>
          <div style={{ display:"flex", alignItems:"center", gap:0 }}>
            <input
              type="number" min={f.min} max={f.max} step={f.step||1}
              value={vitals[f.key]??""} onChange={e => onChange(f.key, parseFloat(e.target.value))}
              style={{ width:"100%", background:C.bg2, border:`1px solid ${C.border}`,
                borderRadius:"6px 0 0 6px", color:C.text, fontFamily:S.mono, fontSize:16,
                fontWeight:600, padding:"10px 12px", outline:"none" }}
            />
            <span style={{ background:C.bg3, border:`1px solid ${C.border}`, borderLeft:"none",
              borderRadius:"0 6px 6px 0", padding:"10px 10px", fontFamily:S.mono,
              fontSize:11, color:C.textMute, whiteSpace:"nowrap" }}>{f.unit}</span>
          </div>
        </div>
      ))}
      <div style={{ display:"flex", gap:16, alignItems:"center", gridColumn:"1/-1" }}>
        <label style={{ fontFamily:S.mono, fontSize:10, color:C.textMute, letterSpacing:1 }}>AVPU</label>
        {[["A",0],["V",1],["P",2],["U",3]].map(([label,val]) => (
          <button key={val} onClick={() => onChange("avpu", val)} style={{
            background: vitals.avpu===val ? C.blue+"33" : C.bg2,
            border:`1px solid ${vitals.avpu===val ? C.blue : C.border}`,
            color: vitals.avpu===val ? C.blue : C.textSub,
            borderRadius:6, padding:"6px 16px", fontFamily:S.mono, fontSize:13,
            fontWeight:600, cursor:"pointer", transition:"all 0.15s"
          }}>{label}</button>
        ))}
        <label style={{ fontFamily:S.mono, fontSize:10, color:C.textMute, letterSpacing:1, marginLeft:16 }}>SUPPLEMENTAL O₂</label>
        {[["OFF",false],["ON",true]].map(([label,val]) => (
          <button key={label} onClick={() => onChange("o2", val)} style={{
            background: vitals.o2===val ? (val?C.amber+"33":C.tealDim) : C.bg2,
            border:`1px solid ${vitals.o2===val ? (val?C.amber:C.teal) : C.border}`,
            color: vitals.o2===val ? (val?C.amber:C.teal) : C.textSub,
            borderRadius:6, padding:"6px 16px", fontFamily:S.mono, fontSize:13,
            fontWeight:600, cursor:"pointer", transition:"all 0.15s"
          }}>{label}</button>
        ))}
      </div>
    </div>
  );
}

/* ─── NEWS2 BREAKDOWN BAR ──────────────────────────────────────────── */
function NEWS2Bar({ total, band, sub }) {
  const rc = riskColor(band);
  const pct = Math.min((total/20)*100, 100);
  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end", marginBottom:8 }}>
        <div>
          <span style={{ fontFamily:S.mono, fontSize:42, fontWeight:700, color:rc, lineHeight:1 }}>{total}</span>
          <span style={{ fontFamily:S.mono, fontSize:14, color:C.textSub, marginLeft:6 }}>/20</span>
        </div>
        <Badge color={rc} bg={riskBg(band)}>{band} RISK</Badge>
      </div>
      <div style={{ height:8, background:C.bg3, borderRadius:4, overflow:"hidden", marginBottom:16 }}>
        <div style={{ width:`${pct}%`, height:"100%", background:`linear-gradient(90deg,${rc}88,${rc})`,
          borderRadius:4, transition:"width 0.8s cubic-bezier(.16,1,.3,1)", boxShadow:`0 0 12px ${rc}66` }} />
      </div>
      <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
        {Object.entries(sub).map(([k,v]) => {
          const labels = {rr:"RESP RATE",spo2:"SPO₂",sbp:"SYS BP",hr:"HEART RATE",temp:"TEMP",avpu:"AVPU",o2:"ON O₂"};
          const sc = v===0?C.teal:v===1?C.blue:v===2?C.amber:C.red;
          return <span key={k} style={{ fontFamily:S.mono, fontSize:10, color:sc,
            background:sc+"15", border:`1px solid ${sc}33`, borderRadius:3, padding:"3px 8px" }}>
            {labels[k]} +{v}
          </span>;
        })}
      </div>
    </div>
  );
}

/* ─── VITALS TREND CHART ───────────────────────────────────────────── */
function TrendChart({ data, metric, color, label, normalRange }) {
  return (
    <div style={{ background:C.bg1, border:`1px solid ${C.border}`, borderRadius:10, padding:"16px 20px" }}>
      <div style={{ fontFamily:S.mono, fontSize:10, color:C.textMute, letterSpacing:2, marginBottom:12 }}>{label}</div>
      <ResponsiveContainer width="100%" height={80}>
        <LineChart data={data} margin={{top:4,right:4,left:-24,bottom:0}}>
          <XAxis dataKey="t" tick={{fontFamily:S.mono,fontSize:9,fill:C.textMute}} axisLine={false} tickLine={false} />
          <YAxis domain={["auto","auto"]} tick={{fontFamily:S.mono,fontSize:9,fill:C.textMute}} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{background:C.bg2,border:`1px solid ${C.border}`,fontFamily:S.mono,fontSize:11,color:C.text}} />
          {normalRange && <ReferenceLine y={normalRange[0]} stroke={C.border} strokeDasharray="3 3" />}
          {normalRange && <ReferenceLine y={normalRange[1]} stroke={C.border} strokeDasharray="3 3" />}
          <Line type="monotone" dataKey={metric} stroke={color} strokeWidth={2}
            dot={{fill:color,r:3}} activeDot={{r:5,fill:color}} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ─── AI RESULT CARD ───────────────────────────────────────────────── */
function AIResultCard({ result, title, icon }) {
  const [open, setOpen] = useState(true);
  if (!result) return null;
  return (
    <PanelCard style={{ marginTop:16 }}>
      <div onClick={() => setOpen(o=>!o)} style={{ display:"flex", justifyContent:"space-between",
        alignItems:"center", cursor:"pointer", marginBottom: open?14:0 }}>
        <span style={{ fontFamily:S.mono, fontSize:11, color:C.blue, letterSpacing:2 }}>{icon} {title}</span>
        <span style={{ fontFamily:S.mono, fontSize:12, color:C.textMute }}>{open?"▲":"▼"}</span>
      </div>
      {open && (
        <div style={{ fontFamily:S.sans, fontSize:13, color:C.textSub, lineHeight:1.75,
          whiteSpace:"pre-wrap", borderTop:`1px solid ${C.border}`, paddingTop:14 }}>
          {result}
        </div>
      )}
    </PanelCard>
  );
}

/* ─── SIDEBAR ──────────────────────────────────────────────────────── */
const NAV = [
  { id:"ward",    icon:"⬡", label:"Ward" },
  { id:"assess",  icon:"◈", label:"Assess" },
  { id:"trends",  icon:"◉", label:"Trends" },
  { id:"tools",   icon:"◎", label:"Tools" },
  { id:"config",  icon:"⊞", label:"Config" },
];

function Sidebar({ view, setView, patient }) {
  return (
    <div style={{ width:72, background:C.bg1, borderRight:`1px solid ${C.border}`,
      display:"flex", flexDirection:"column", alignItems:"center", padding:"20px 0", gap:4, flexShrink:0 }}>
      <div style={{ fontFamily:S.mono, fontSize:9, color:C.teal, letterSpacing:2, marginBottom:20, writingMode:"vertical-rl", transform:"rotate(180deg)" }}>
        SENTINEL
      </div>
      {NAV.map(n => (
        <button key={n.id} onClick={() => setView(n.id)}
          title={n.label}
          style={{ width:48, height:48, borderRadius:10, border:`1px solid ${view===n.id?C.blue+"66":C.border}`,
            background: view===n.id ? C.blueDim : "transparent",
            color: view===n.id ? C.blue : C.textMute,
            cursor:"pointer", display:"flex", flexDirection:"column", alignItems:"center",
            justifyContent:"center", gap:2, transition:"all 0.15s" }}>
          <span style={{ fontSize:16 }}>{n.icon}</span>
          <span style={{ fontFamily:S.mono, fontSize:8, letterSpacing:0.5 }}>{n.label.toUpperCase()}</span>
        </button>
      ))}
      <div style={{ flex:1 }} />
      <div style={{ fontFamily:S.mono, fontSize:8, color:C.textMute, textAlign:"center", padding:"0 6px",
        lineHeight:1.6 }}>
        <div style={{ color:C.teal, marginBottom:4 }}>●</div>
        MCP<br/>LIVE
      </div>
    </div>
  );
}

/* ─── TOPBAR ───────────────────────────────────────────────────────── */
function TopBar({ patient, backend }) {
  const now = new Date().toLocaleTimeString("en-GB", {hour:"2-digit",minute:"2-digit"});
  const [time, setTime] = useState(now);
  useEffect(() => {
    const t = setInterval(() => setTime(new Date().toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})), 10000);
    return () => clearInterval(t);
  }, []);
  return (
    <div style={{ height:52, background:C.bg1, borderBottom:`1px solid ${C.border}`,
      display:"flex", alignItems:"center", padding:"0 24px", gap:16, flexShrink:0 }}>
      <div style={{ fontFamily:S.cond, fontSize:20, fontWeight:700, color:C.text, letterSpacing:0.5 }}>
        🛡️ SENTINEL MCP
      </div>
      <div style={{ flex:1 }} />
      {patient && (
        <div style={{ fontFamily:S.mono, fontSize:11, color:C.textSub, borderRight:`1px solid ${C.border}`, paddingRight:16, marginRight:4 }}>
          <span style={{ color:C.blue }}>▶ </span>{patient.name} · {patient.id}
        </div>
      )}
      <Badge color={backend==="ollama"?C.teal:C.blue}>
        {backend==="ollama"?"OLLAMA LOCAL":"ANTHROPIC API"}
      </Badge>
      <div style={{ fontFamily:S.mono, fontSize:12, color:C.textMute }}>{time}</div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════ */
/* MAIN APP */
/* ═══════════════════════════════════════════════════════════════════ */
export default function SentinelApp() {
  const [view, setView] = useState("ward");
  const [patient, setPatient] = useState(null);
  const [vitals, setVitals] = useState({});
  const [context, setContext] = useState("");
  const [loading, setLoading] = useState({});
  const [results, setResults] = useState({});
  const [backend, setBackend] = useState("ollama");
  const [ollamaHost, setOllamaHost] = useState("http://localhost:11434");

  const setLoad = (key, val) => setLoading(l => ({...l, [key]:val}));
  const setResult = (key, val) => setResults(r => ({...r, [key]:val}));

  const selectPatient = useCallback((p) => {
    setPatient(p);
    setVitals({...p.vitals});
    setContext(p.context);
    setResults({});
    setView("assess");
  }, []);

  const updateVital = (key, val) => setVitals(v => ({...v, [key]:val}));

  const news2 = calcNEWS2(vitals);

  /* ── AI Calls ──────────────────────────────────────────────────── */
  async function callOllama(system, user, maxTokens=500, model="qwen2.5:14b") {
    const res = await fetch(`${ollamaHost.replace(/\/$/, "")}/api/chat`, {
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body: JSON.stringify({
        model,
        messages:[
          {role:"system", content:system},
          {role:"user", content:user},
        ],
        stream:false,
        options:{num_predict:maxTokens, temperature:0.1, top_p:0.9},
      }),
    });
    if (!res.ok) throw new Error(`Ollama ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return data.message?.content?.trim() || "";
  }

  async function callAI(system, user, maxTokens=500, model="qwen2.5:14b") {
    if (backend === "ollama") return callOllama(system, user, maxTokens, model);
    return callClaude(system, user, maxTokens);
  }

  async function runAssessment() {
    if (!patient) return;
    setLoad("assess", true);
    setResult("assess", null);
    const sys = "You are a senior ICU clinician. Respond ONLY with valid JSON, no markdown fences.";
    const prompt = `Patient ${patient.id}: HR=${vitals.hr}, BP=${vitals.sbp}/${vitals.dbp}, RR=${vitals.rr}, SpO2=${vitals.spo2}%, T=${vitals.temp}°C, AVPU=${vitals.avpu}, O2=${vitals.o2}
NEWS2: ${news2.total} (${news2.band})
Context: ${context}
Meds: ${patient.meds.map(m=>m.name).join(", ")}
Labs: ${patient.labFlags.join(", ")||"None"}

Return JSON: {"syndrome":"string","urgency":"Immediate|Urgent|Monitor","narrative":"string (max 180 words, plain text)","silent_danger":bool,"silent_danger_reason":"string","confidence":"Low|Moderate|High"}`;
    try {
      const raw = await callAI(sys, prompt, 500, "qwen2.5:14b");
      const clean = raw.replace(/```json|```/g,"").trim();
      const parsed = JSON.parse(clean);
      setResult("assess", parsed);
    } catch(e) {
      setResult("assess_error", `Could not get an Ollama response. Check Config host and that Ollama is running. ${e.message || ""}`);
    }
    setLoad("assess", false);
  }

  async function runSBAR(role) {
    if (!results.assess) return;
    setLoad("sbar", true);
    setResult("sbar", null);
    const sys = "You are a senior clinical nurse. Write a precise SBAR escalation call.";
    const prompt = `Write SBAR for ${role.replace(/_/g," ")} about patient ${patient.id}.
NEWS2=${news2.total} (${news2.band}) | Syndrome: ${results.assess.syndrome} | Urgency: ${results.assess.urgency}
Clinical context: ${context}
AI narrative: ${results.assess.narrative}
Format: SITUATION: ... (1-2 sentences)\nBACKGROUND: ... (2-3 sentences)\nASSESSMENT: ... (1-2 sentences)\nRECOMMENDATION:\n• [action 1]\n• [action 2]\n• [action 3]
Under 150 words. Be specific and clinical.`;
    const text = await callAI(sys, prompt, 350, "llama3:8b");
    setResult("sbar", text);
    setLoad("sbar", false);
  }

  async function runIntervention() {
    if (!results.assess) return;
    setLoad("intervention", true);
    setResult("intervention", null);
    const sys = "You are a senior hospitalist. Respond ONLY with valid JSON, no markdown fences.";
    const prompt = `Patient with ${results.assess.syndrome}. NEWS2=${news2.total} (${news2.band}).
Context: ${context}
Return JSON: {"immediate_actions":["..."],"urgent_actions":["..."],"investigations":["..."],"hold_meds":["..."],"escalation_trigger":"...","evidence":"..."} — max 5 items per list.`;
    try {
      const raw = await callAI(sys, prompt, 600, "qwen2.5:14b");
      const clean = raw.replace(/```json|```/g,"").trim();
      setResult("intervention", JSON.parse(clean));
    } catch(e) {
      setResult("intervention_error", "Parse error. Retry.");
    }
    setLoad("intervention", false);
  }

  async function runMedScreen() {
    if (!patient) return;
    setLoad("meds", true);
    setResult("meds", null);
    const sys = "Clinical pharmacist + intensivist. Respond ONLY valid JSON, no markdown fences.";
    const medStr = patient.meds.map(m=>`${m.name} ${m.dose} ${m.route} ${m.freq}`).join("; ");
    const prompt = `Screen medications vs clinical status (NOT drug-drug — clinical-status interactions only).
Meds: ${medStr}
Vitals: HR=${vitals.hr}, BP=${vitals.sbp}, SpO2=${vitals.spo2}%, T=${vitals.temp}°C
Labs: ${patient.labFlags.join(",")||"none"}
Context: ${context}
Return JSON: {"high_concern":[{"med":"","concern":"","action":""}],"moderate_concern":[{"med":"","concern":"","action":""}],"overall_risk":"LOW|MODERATE|HIGH","summary":""}`;
    try {
      const raw = await callAI(sys, prompt, 600, "phi4:14b");
      const clean = raw.replace(/```json|```/g,"").trim();
      setResult("meds", JSON.parse(clean));
    } catch(e) {
      setResult("meds_error", "Parse error. Retry.");
    }
    setLoad("meds", false);
  }

  async function runHandoff() {
    if (!patient || !results.assess) return;
    setLoad("handoff", true);
    setResult("handoff", null);
    const sys = "Experienced charge nurse writing a shift handoff. Clear, precise.";
    const prompt = `Write a shift handoff brief (under 200 words).
Patient: ${patient.age}y/o ${patient.sex}, ${patient.admission}. Allergies: ${patient.allergies.join(",")}
Vitals: HR=${vitals.hr}, BP=${vitals.sbp}/${vitals.dbp}, RR=${vitals.rr}, SpO2=${vitals.spo2}%, T=${vitals.temp}°C. NEWS2=${news2.total} (${news2.band}).
AI assessment: ${results.assess.narrative}
Meds of concern: ${patient.meds.map(m=>m.name).join(", ")}
Include: one-line headline, 3-sentence clinical narrative, 2-3 watch-fors, pending checklist.`;
    const text = await callAI(sys, prompt, 400, "qwen2.5:14b");
    setResult("handoff", text);
    setLoad("handoff", false);
  }

  /* ── VIEWS ─────────────────────────────────────────────────────── */

  const ViewWard = () => (
    <div>
      <div style={{ padding:"20px 24px 12px", borderBottom:`1px solid ${C.border}` }}>
        <SectionTitle>WARD OVERVIEW — {PATIENTS.length} PATIENTS</SectionTitle>
        <div style={{ display:"grid", gridTemplateColumns:"36px 1fr 90px 80px 90px 90px 90px 120px",
          gap:12, padding:"0 16px 10px", fontFamily:S.mono, fontSize:9,
          color:C.textMute, letterSpacing:1 }}>
          <span></span><span>PATIENT</span><span>AGE/SEX</span><span style={{textAlign:"center"}}>NEWS2</span>
          <span>BAND</span><span>HR</span><span>BP</span><span>SPO₂</span>
        </div>
      </div>
      <div>
        {PATIENTS
          .sort((a,b) => calcNEWS2(b.vitals).total - calcNEWS2(a.vitals).total)
          .map(p => <PatientRow key={p.id} p={p} onSelect={selectPatient} active={patient?.id===p.id} />)}
      </div>
      <div style={{ padding:"16px 24px", fontFamily:S.mono, fontSize:10, color:C.textMute,
        display:"flex", gap:24, borderTop:`1px solid ${C.border}` }}>
        <span><span style={{color:C.red}}>●</span> HIGH {PATIENTS.filter(p=>calcNEWS2(p.vitals).band==="HIGH").length}</span>
        <span><span style={{color:C.amber}}>●</span> MEDIUM {PATIENTS.filter(p=>calcNEWS2(p.vitals).band==="MEDIUM").length}</span>
        <span><span style={{color:C.teal}}>●</span> LOW {PATIENTS.filter(p=>calcNEWS2(p.vitals).band==="LOW").length}</span>
        <span style={{marginLeft:"auto"}}>Click a patient to run SENTINEL assessment →</span>
      </div>
    </div>
  );

  const ViewAssess = () => (
    <div style={{ padding:"24px", overflowY:"auto", height:"100%" }}>
      {!patient ? (
        <div style={{ color:C.textMute, fontFamily:S.mono, fontSize:12, textAlign:"center", marginTop:80 }}>
          Select a patient from the Ward view to begin assessment.
        </div>
      ) : (
        <>
          {/* Patient header */}
          <div style={{ display:"flex", alignItems:"center", gap:16, marginBottom:24,
            padding:"16px 20px", background:C.bg2, borderRadius:10, border:`1px solid ${C.border}` }}>
            <div style={{ width:44, height:44, borderRadius:10, background:riskBg(news2.band),
              border:`2px solid ${riskColor(news2.band)}`, display:"flex", alignItems:"center",
              justifyContent:"center", fontFamily:S.mono, fontSize:18, fontWeight:700,
              color:riskColor(news2.band) }}>{news2.total}</div>
            <div>
              <div style={{ fontFamily:S.cond, fontSize:18, fontWeight:700, color:C.text }}>{patient.name}</div>
              <div style={{ fontFamily:S.mono, fontSize:11, color:C.textSub }}>{patient.id} · {patient.admission}</div>
            </div>
            <div style={{ marginLeft:"auto", display:"flex", gap:8 }}>
              {patient.comorbidities.map(c => <Badge key={c}>{c}</Badge>)}
            </div>
          </div>

          {/* NEWS2 preview */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:20 }}>
            <PanelCard>
              <SectionTitle>NEWS2 SCORE — LIVE PREVIEW</SectionTitle>
              <NEWS2Bar {...news2} />
            </PanelCard>
            <PanelCard>
              <SectionTitle>VITAL CELLS</SectionTitle>
              <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                <VitalCell label="HR" value={vitals.hr} unit="bpm" score={news2.sub.hr} />
                <VitalCell label="SYS BP" value={vitals.sbp} unit="mmHg" score={news2.sub.sbp} />
                <VitalCell label="SPO₂" value={vitals.spo2} unit="%" score={news2.sub.spo2} />
                <VitalCell label="RR" value={vitals.rr} unit="/min" score={news2.sub.rr} />
                <VitalCell label="TEMP" value={vitals.temp} unit="°C" score={news2.sub.temp} />
              </div>
            </PanelCard>
          </div>

          {/* Vitals input */}
          <PanelCard style={{ marginBottom:20 }}>
            <SectionTitle>UPDATE VITALS</SectionTitle>
            <VitalsInput vitals={vitals} onChange={updateVital} />
          </PanelCard>

          {/* Clinical context */}
          <PanelCard style={{ marginBottom:20 }}>
            <SectionTitle>CLINICAL CONTEXT (FREE TEXT)</SectionTitle>
            <textarea value={context} onChange={e=>setContext(e.target.value)}
              rows={4}
              placeholder="Enter nurse observations, admission reason, medication context, lab results..."
              style={{ width:"100%", background:C.bg2, border:`1px solid ${C.border}`,
                borderRadius:8, color:C.text, fontFamily:S.sans, fontSize:13,
                lineHeight:1.7, padding:"12px 14px", outline:"none", resize:"vertical",
                boxSizing:"border-box" }} />
          </PanelCard>

          {/* Run button */}
          <button onClick={runAssessment} disabled={loading.assess}
            style={{ width:"100%", padding:"16px 0", borderRadius:10,
              background: loading.assess ? C.bg3 : `linear-gradient(135deg,${C.teal}22,${C.blue}22)`,
              border:`2px solid ${loading.assess ? C.border : C.teal}`,
              color: loading.assess ? C.textMute : C.teal,
              fontFamily:S.mono, fontSize:13, letterSpacing:2, fontWeight:700,
              cursor: loading.assess ? "default" : "pointer",
              transition:"all 0.2s", marginBottom:16 }}>
            {loading.assess ? <Spinner /> : "▶  RUN SENTINEL ASSESSMENT"}
          </button>

          {/* AI result */}
          {results.assess_error && (
            <div style={{ padding:"12px 16px", background:C.redDim, border:`1px solid ${C.red}44`,
              borderRadius:8, fontFamily:S.mono, fontSize:12, color:C.red, marginBottom:12 }}>
              {results.assess_error}
            </div>
          )}
          {results.assess && (
            <PanelCard style={{ borderColor: riskColor(news2.band)+"44" }}>
              <div style={{ display:"flex", gap:12, alignItems:"flex-start", marginBottom:16 }}>
                <div style={{ padding:"10px 16px", background:riskBg(news2.band),
                  border:`1px solid ${riskColor(news2.band)}44`, borderRadius:8, textAlign:"center", flexShrink:0 }}>
                  <div style={{ fontFamily:S.mono, fontSize:9, color:C.textMute, letterSpacing:2, marginBottom:4 }}>URGENCY</div>
                  <div style={{ fontFamily:S.cond, fontSize:16, fontWeight:700,
                    color: results.assess.urgency==="Immediate"?C.red:results.assess.urgency==="Urgent"?C.amber:C.teal }}>
                    {results.assess.urgency}
                  </div>
                </div>
                <div style={{ padding:"10px 16px", background:C.bg2,
                  border:`1px solid ${C.border}`, borderRadius:8, flexShrink:0 }}>
                  <div style={{ fontFamily:S.mono, fontSize:9, color:C.textMute, letterSpacing:2, marginBottom:4 }}>SYNDROME</div>
                  <div style={{ fontFamily:S.cond, fontSize:16, fontWeight:700, color:C.text }}>
                    {results.assess.syndrome?.replace(/_/g," ").toUpperCase()}
                  </div>
                </div>
                {results.assess.silent_danger && (
                  <div style={{ padding:"10px 16px", background:C.redDim,
                    border:`1px solid ${C.red}44`, borderRadius:8 }}>
                    <div style={{ fontFamily:S.mono, fontSize:9, color:C.red, letterSpacing:2, marginBottom:4 }}>⚠ SILENT DANGER</div>
                    <div style={{ fontFamily:S.sans, fontSize:12, color:C.text }}>{results.assess.silent_danger_reason}</div>
                  </div>
                )}
              </div>
              <div style={{ borderTop:`1px solid ${C.border}`, paddingTop:14 }}>
                <div style={{ fontFamily:S.mono, fontSize:9, color:C.textMute, letterSpacing:2, marginBottom:8 }}>
                  AI CLINICAL NARRATIVE
                </div>
                <div style={{ fontFamily:S.sans, fontSize:14, color:C.textSub, lineHeight:1.8 }}>
                  {results.assess.narrative}
                </div>
              </div>
            </PanelCard>
          )}
        </>
      )}
    </div>
  );

  const ViewTrends = () => (
    <div style={{ padding:"24px", overflowY:"auto", height:"100%" }}>
      {!patient ? (
        <div style={{ color:C.textMute, fontFamily:S.mono, fontSize:12, textAlign:"center", marginTop:80 }}>
          Select a patient from the Ward view first.
        </div>
      ) : (
        <>
          <SectionTitle>VITAL SIGN TRAJECTORY — {patient.name}</SectionTitle>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
            <TrendChart data={patient.trend} metric="hr" color={C.blue} label="HEART RATE (bpm)" normalRange={[60,100]} />
            <TrendChart data={patient.trend} metric="sbp" color={C.amber} label="SYSTOLIC BP (mmHg)" normalRange={[90,140]} />
            <TrendChart data={patient.trend} metric="rr" color={C.teal} label="RESP RATE (/min)" normalRange={[12,20]} />
            <TrendChart data={patient.trend} metric="spo2" color={C.green} label="SpO₂ (%)" normalRange={[94,100]} />
          </div>
          <PanelCard style={{ marginTop:16 }}>
            <SectionTitle>TREND INTERPRETATION</SectionTitle>
            {patient.scenario === "early_sepsis" && (
              <div style={{ fontFamily:S.sans, fontSize:13, color:C.textSub, lineHeight:1.8 }}>
                <span style={{ color:C.red, fontWeight:600 }}>⚠ Slow Deterioration Pattern. </span>
                Heart rate trending up with concurrent BP decline over 5 readings. Respiratory rate gradually increasing.
                SpO₂ marginally declining. Consistent with early distributive shock / compensated sepsis.
                Traditional threshold systems would not yet fire an alert — NEWS2 only reaches threshold mid-series.
              </div>
            )}
            {patient.scenario === "respiratory_failure" && (
              <div style={{ fontFamily:S.sans, fontSize:13, color:C.textSub, lineHeight:1.8 }}>
                <span style={{ color:C.amber, fontWeight:600 }}>⚠ Rising Respiratory Load. </span>
                Progressive tachycardia with increasing respiratory rate over 5 readings.
                SpO₂ holding at baseline but respiratory effort increasing — pre-failure trajectory.
              </div>
            )}
            {patient.scenario === "hemodynamic_instability" && (
              <div style={{ fontFamily:S.sans, fontSize:13, color:C.textSub, lineHeight:1.8 }}>
                <span style={{ color:C.red, fontWeight:600 }}>🚨 Rapid Deterioration. </span>
                Steep BP decline with compensatory tachycardia. Temperature falling.
                Velocity of change suggests significant haemodynamic event — tamponade vs haemorrhage differential.
              </div>
            )}
            {(patient.scenario === "normal") && (
              <div style={{ fontFamily:S.sans, fontSize:13, color:C.textSub, lineHeight:1.8 }}>
                <span style={{ color:C.teal, fontWeight:600 }}>✓ Improving Trajectory. </span>
                All vital parameters trending toward normal range. No concerning velocity or pattern changes.
                Consistent with appropriate clinical response to treatment.
              </div>
            )}
          </PanelCard>
        </>
      )}
    </div>
  );

  const [sbarRole, setSbarRole] = useState("rapid_response_team");

  const ViewTools = () => (
    <div style={{ padding:"24px", overflowY:"auto", height:"100%" }}>
      {!patient ? (
        <div style={{ color:C.textMute, fontFamily:S.mono, fontSize:12, textAlign:"center", marginTop:80 }}>
          Select a patient from the Ward view first.
        </div>
      ) : (
        <>
          {/* SBAR */}
          <PanelCard style={{ marginBottom:16 }}>
            <SectionTitle>◈ GENERATE SBAR ALERT</SectionTitle>
            {!results.assess && (
              <div style={{ fontFamily:S.mono, fontSize:11, color:C.amber, marginBottom:12 }}>
                ⚠ Run assessment first (Assess tab)
              </div>
            )}
            <div style={{ display:"flex", gap:8, marginBottom:12, flexWrap:"wrap" }}>
              {[["rapid_response_team","RRT"],["attending_physician","Attending"],["charge_nurse","Charge Nurse"],["icu_fellow","ICU Fellow"]].map(([val,label]) => (
                <button key={val} onClick={() => setSbarRole(val)} style={{
                  padding:"6px 14px", borderRadius:6, fontFamily:S.mono, fontSize:11, cursor:"pointer",
                  background: sbarRole===val ? C.blue+"22" : C.bg2,
                  border:`1px solid ${sbarRole===val ? C.blue : C.border}`,
                  color: sbarRole===val ? C.blue : C.textSub, transition:"all 0.15s"
                }}>{label}</button>
              ))}
            </div>
            <button onClick={() => runSBAR(sbarRole)} disabled={!results.assess||loading.sbar}
              style={{ padding:"10px 20px", borderRadius:8, background:C.bg2,
                border:`1px solid ${C.blue}`, color:C.blue, fontFamily:S.mono, fontSize:11,
                cursor: !results.assess ? "not-allowed" : "pointer", letterSpacing:1 }}>
              {loading.sbar ? <Spinner /> : "GENERATE SBAR →"}
            </button>
            <AIResultCard result={results.sbar} title="SBAR CLINICAL ALERT" icon="🔔" />
          </PanelCard>

          {/* Intervention */}
          <PanelCard style={{ marginBottom:16 }}>
            <SectionTitle>◈ INTERVENTION PATHWAY</SectionTitle>
            <button onClick={runIntervention} disabled={!results.assess||loading.intervention}
              style={{ padding:"10px 20px", borderRadius:8, background:C.bg2,
                border:`1px solid ${C.teal}`, color:C.teal, fontFamily:S.mono, fontSize:11,
                cursor: !results.assess ? "not-allowed" : "pointer", letterSpacing:1, marginBottom:12 }}>
              {loading.intervention ? <Spinner /> : "GENERATE PATHWAY →"}
            </button>
            {results.intervention && (
              <div style={{ marginTop:12 }}>
                {[
                  ["immediate_actions","🚨 IMMEDIATE ACTIONS", C.red],
                  ["urgent_actions","⚡ URGENT ACTIONS", C.amber],
                  ["investigations","🔬 INVESTIGATIONS", C.blue],
                  ["hold_meds","💊 HOLD / REVIEW MEDS", C.green],
                ].map(([key,label,color]) => results.intervention[key]?.length > 0 && (
                  <div key={key} style={{ marginBottom:12 }}>
                    <div style={{ fontFamily:S.mono, fontSize:10, color, letterSpacing:1, marginBottom:6 }}>{label}</div>
                    {results.intervention[key].map((item,i) => (
                      <div key={i} style={{ fontFamily:S.sans, fontSize:13, color:C.textSub,
                        padding:"5px 0 5px 12px", borderLeft:`2px solid ${color}44`, marginBottom:4, lineHeight:1.6 }}>
                        {item}
                      </div>
                    ))}
                  </div>
                ))}
                {results.intervention.escalation_trigger && (
                  <div style={{ padding:"10px 14px", background:C.redDim,
                    border:`1px solid ${C.red}33`, borderRadius:8, marginTop:8 }}>
                    <div style={{ fontFamily:S.mono, fontSize:9, color:C.red, letterSpacing:2, marginBottom:4 }}>ESCALATION TRIGGER</div>
                    <div style={{ fontFamily:S.sans, fontSize:12, color:C.text }}>{results.intervention.escalation_trigger}</div>
                  </div>
                )}
              </div>
            )}
          </PanelCard>

          {/* Medication Screen */}
          <PanelCard style={{ marginBottom:16 }}>
            <SectionTitle>◈ MEDICATION CONFLICT SCREEN</SectionTitle>
            <div style={{ display:"flex", gap:8, marginBottom:12, flexWrap:"wrap" }}>
              {patient.meds.map(m => (
                <span key={m.name} style={{ fontFamily:S.mono, fontSize:10, color:C.textSub,
                  background:C.bg2, border:`1px solid ${C.border}`, borderRadius:4, padding:"3px 8px" }}>
                  {m.name} {m.dose}
                </span>
              ))}
            </div>
            <button onClick={runMedScreen} disabled={loading.meds}
              style={{ padding:"10px 20px", borderRadius:8, background:C.bg2,
                border:`1px solid ${C.amber}`, color:C.amber, fontFamily:S.mono, fontSize:11,
                cursor:"pointer", letterSpacing:1, marginBottom:12 }}>
              {loading.meds ? <Spinner /> : "SCREEN MEDICATIONS →"}
            </button>
            {results.meds && (
              <div>
                <div style={{ display:"flex", gap:8, alignItems:"center", marginBottom:12 }}>
                  <span style={{ fontFamily:S.mono, fontSize:10, color:C.textMute }}>OVERALL RISK:</span>
                  <Badge color={results.meds.overall_risk==="HIGH"?C.red:results.meds.overall_risk==="MODERATE"?C.amber:C.teal}
                    bg={results.meds.overall_risk==="HIGH"?C.redDim:results.meds.overall_risk==="MODERATE"?C.amberDim:C.tealDim}>
                    {results.meds.overall_risk}
                  </Badge>
                </div>
                {results.meds.high_concern?.map((item,i) => (
                  <div key={i} style={{ padding:"10px 14px", background:C.redDim,
                    border:`1px solid ${C.red}33`, borderRadius:8, marginBottom:8 }}>
                    <div style={{ fontFamily:S.mono, fontSize:11, color:C.red, marginBottom:4 }}>
                      ⚠ HIGH — {item.med}
                    </div>
                    <div style={{ fontFamily:S.sans, fontSize:12, color:C.textSub, marginBottom:4 }}>{item.concern}</div>
                    <div style={{ fontFamily:S.sans, fontSize:12, color:C.text }}>→ {item.action}</div>
                  </div>
                ))}
                {results.meds.moderate_concern?.map((item,i) => (
                  <div key={i} style={{ padding:"10px 14px", background:C.amberDim,
                    border:`1px solid ${C.amber}33`, borderRadius:8, marginBottom:8 }}>
                    <div style={{ fontFamily:S.mono, fontSize:11, color:C.amber, marginBottom:4 }}>
                      ◈ MODERATE — {item.med}
                    </div>
                    <div style={{ fontFamily:S.sans, fontSize:12, color:C.textSub, marginBottom:4 }}>{item.concern}</div>
                    <div style={{ fontFamily:S.sans, fontSize:12, color:C.text }}>→ {item.action}</div>
                  </div>
                ))}
                <div style={{ fontFamily:S.sans, fontSize:13, color:C.textSub, lineHeight:1.7,
                  borderTop:`1px solid ${C.border}`, paddingTop:10, marginTop:8 }}>
                  {results.meds.summary}
                </div>
              </div>
            )}
          </PanelCard>

          {/* Handoff Brief */}
          <PanelCard>
            <SectionTitle>◈ SHIFT HANDOFF BRIEF</SectionTitle>
            <button onClick={runHandoff} disabled={!results.assess||loading.handoff}
              style={{ padding:"10px 20px", borderRadius:8, background:C.bg2,
                border:`1px solid ${C.blue}`, color:C.blue, fontFamily:S.mono, fontSize:11,
                cursor: !results.assess ? "not-allowed" : "pointer", letterSpacing:1 }}>
              {loading.handoff ? <Spinner /> : "GENERATE HANDOFF →"}
            </button>
            <AIResultCard result={results.handoff} title="SHIFT HANDOFF BRIEF" icon="📋" />
          </PanelCard>
        </>
      )}
    </div>
  );

  const ViewConfig = () => (
    <div style={{ padding:"24px", maxWidth:560 }}>
      <SectionTitle>SENTINEL CONFIGURATION</SectionTitle>

      <PanelCard style={{ marginBottom:16 }}>
        <div style={{ fontFamily:S.mono, fontSize:10, color:C.textMute, letterSpacing:2, marginBottom:12 }}>AI BACKEND</div>
        <div style={{ display:"flex", gap:10 }}>
          {[["anthropic","☁ ANTHROPIC API","Claude Sonnet 4"],["ollama","⬡ OLLAMA LOCAL","HIPAA-compatible"]].map(([val,label,sub]) => (
            <div key={val} onClick={() => setBackend(val)}
              style={{ flex:1, padding:"14px 16px", borderRadius:8, cursor:"pointer",
                background: backend===val ? (val==="anthropic"?C.blueDim:C.tealDim) : C.bg2,
                border:`2px solid ${backend===val ? (val==="anthropic"?C.blue:C.teal) : C.border}`,
                transition:"all 0.2s" }}>
              <div style={{ fontFamily:S.mono, fontSize:12, fontWeight:700,
                color: backend===val ? (val==="anthropic"?C.blue:C.teal) : C.textSub }}>{label}</div>
              <div style={{ fontFamily:S.sans, fontSize:11, color:C.textMute, marginTop:4 }}>{sub}</div>
            </div>
          ))}
        </div>
      </PanelCard>

      <PanelCard style={{ marginBottom:16 }}>
        <div style={{ fontFamily:S.mono, fontSize:10, color:C.textMute, letterSpacing:2, marginBottom:12 }}>OLLAMA HOST</div>
        <input value={ollamaHost} onChange={e=>setOllamaHost(e.target.value)}
          style={{ width:"100%", background:C.bg2, border:`1px solid ${C.border}`,
            borderRadius:8, color:C.text, fontFamily:S.mono, fontSize:13,
            padding:"10px 14px", outline:"none", boxSizing:"border-box" }} />
        <div style={{ fontFamily:S.sans, fontSize:11, color:C.textMute, marginTop:8 }}>
          Start Ollama: <code style={{ fontFamily:S.mono, color:C.teal }}>ollama serve</code>
          &nbsp;· Pull models: <code style={{ fontFamily:S.mono, color:C.teal }}>ollama pull llama3.3:70b</code>
        </div>
      </PanelCard>

      <PanelCard style={{ marginBottom:16 }}>
        <div style={{ fontFamily:S.mono, fontSize:10, color:C.textMute, letterSpacing:2, marginBottom:14 }}>TOOL → MODEL ROUTING</div>
        {[
          ["assess_deterioration_risk","qwen2.5:14b","Browser demo model; MCP server prefers llama3.3:70b with fallback"],
          ["analyze_vital_trends","deepseek-r1:14b","Best chain-of-thought reasoning"],
          ["generate_clinical_alert","llama3:8b","Installed local fallback for SBAR generation"],
          ["suggest_intervention_pathway","qwen2.5:14b","Browser demo model; MCP server prefers llama3.3:70b with fallback"],
          ["create_handoff_brief","qwen2.5:14b","Long context (128k tokens)"],
          ["screen_medication_conflicts","phi4:14b","Efficient — validated clinically"],
        ].map(([tool,model,note]) => (
          <div key={tool} style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
            padding:"9px 0", borderBottom:`1px solid ${C.border}` }}>
            <div>
              <div style={{ fontFamily:S.mono, fontSize:11, color:C.textSub }}>{tool}</div>
              <div style={{ fontFamily:S.sans, fontSize:10, color:C.textMute }}>{note}</div>
            </div>
            <Badge color={C.teal}>{model}</Badge>
          </div>
        ))}
      </PanelCard>

      <PanelCard>
        <div style={{ fontFamily:S.mono, fontSize:10, color:C.textMute, letterSpacing:2, marginBottom:12 }}>SERVER COMMANDS</div>
        {[
          ["MCP server","python .\\src\\sentinel_ollama_server.py"],
          ["Browser app","npm.cmd run dev -- --port 5173"],
          ["MCP smoke test",".\\.venv\\Scripts\\python.exe scripts\\smoke_test_mcp.py"],
          ["Docker stack","docker-compose up"],
          ["Pull all models","docker-compose --profile pull-models up"],
        ].map(([label,cmd]) => (
          <div key={label} style={{ marginBottom:10 }}>
            <div style={{ fontFamily:S.sans, fontSize:11, color:C.textMute, marginBottom:3 }}>{label}</div>
            <code style={{ fontFamily:S.mono, fontSize:11, color:C.teal,
              background:C.bg2, padding:"6px 12px", borderRadius:6, display:"block",
              border:`1px solid ${C.border}` }}>{cmd}</code>
          </div>
        ))}
      </PanelCard>
    </div>
  );

  const VIEW_MAP = { ward:<ViewWard/>, assess:<ViewAssess/>, trends:<ViewTrends/>, tools:<ViewTools/>, config:<ViewConfig/> };

  return (
    <div style={{ display:"flex", flexDirection:"column", height:"100vh",
      background:C.bg0, color:C.text, fontFamily:S.sans, overflow:"hidden" }}>
      <TopBar patient={patient} backend={backend} />
      <div style={{ display:"flex", flex:1, overflow:"hidden" }}>
        <Sidebar view={view} setView={setView} patient={patient} />
        <main style={{ flex:1, overflowY:"auto", background:C.bg0 }}>
          {VIEW_MAP[view]}
        </main>
      </div>
    </div>
  );
}
