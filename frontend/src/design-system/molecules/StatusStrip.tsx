import React from "react";

export const StatusStrip: React.FC<{ left: React.ReactNode; right?: React.ReactNode }> = ({ left, right }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      flexWrap: "wrap",
      padding: "10px 14px",
      background: "var(--bg-panel-alt)",
      border: "1px solid var(--border-subtle)",
      borderRadius: "var(--radius-8)",
    }}
  >
    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>{left}</div>
    {right && <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>{right}</div>}
  </div>
);
