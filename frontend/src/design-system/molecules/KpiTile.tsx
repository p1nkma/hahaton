import React from "react";

export const KpiTile: React.FC<{ value: string; label: string }> = ({ value, label }) => (
  <div
    style={{
      border: "1px solid var(--border-subtle)",
      background: "var(--bg-surface)",
      borderRadius: "var(--radius-md)",
      padding: "12px 14px",
    }}
  >
    <div style={{ fontSize: 22, fontWeight: 700, color: "var(--ink-primary)" }}>{value}</div>
    <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 3 }}>{label}</div>
  </div>
);
