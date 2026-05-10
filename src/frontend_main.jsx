import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import SentinelApp from "../frontend/Sentinelapp.jsx";
import SentinelOverview from "../frontend/sentinel_overview.jsx";
import MetricsDashboard from "../frontend/Sentinel metrics dashboard.jsx";

const tabs = [
  { id: "app", label: "Clinical App", component: <SentinelApp /> },
  { id: "overview", label: "Overview", component: <SentinelOverview /> },
  { id: "metrics", label: "Metrics", component: <MetricsDashboard /> },
];

function BrowserShell() {
  const [active, setActive] = useState("app");
  const selected = tabs.find((tab) => tab.id === active) ?? tabs[0];

  return (
    <div style={{ minHeight: "100vh", background: "#f6f9fc" }}>
      <nav
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 1000,
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "10px 14px",
          background: "rgba(255, 255, 255, 0.96)",
          borderBottom: "1px solid #d7e3ec",
        }}
      >
        <strong style={{ color: "#102233", fontFamily: "system-ui, sans-serif", marginRight: 12 }}>
          SENTINEL
        </strong>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActive(tab.id)}
            style={{
              border: "1px solid #9fb7c8",
              background: active === tab.id ? "#0f766e" : "#ffffff",
              color: active === tab.id ? "#ffffff" : "#102233",
              padding: "7px 11px",
              borderRadius: 6,
              cursor: "pointer",
              fontSize: 13,
            }}
          >
            {tab.label}
          </button>
        ))}
      </nav>
      <div style={{ paddingTop: 48 }}>{selected.component}</div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<BrowserShell />);
