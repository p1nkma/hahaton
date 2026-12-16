import React from "react";

export interface LedgerMetric {
  label: string;
  value: string;
  sub?: string;
}

export const LedgerBar: React.FC<{ items: LedgerMetric[] }> = ({ items }) => (
  <div className="cs-ledger-bar">
    {items.map((item) => (
      <div key={item.label} className="cs-ledger-cell">
        <span className="cs-ledger-val">{item.value}</span>
        <span className="cs-ledger-lbl">{item.label}</span>
        {item.sub && <span className="cs-ledger-sub">{item.sub}</span>}
      </div>
    ))}
  </div>
);

export const KpiTile: React.FC<{ value: string; label: string; sub?: string }> = ({ value, label, sub }) => (
  <div className="cs-panel" style={{ padding: "10px 14px", display: "grid", gap: 2 }}>
    <span className="cs-ledger-val">{value}</span>
    <span className="cs-ledger-lbl">{label}</span>
    {sub && <span className="cs-ledger-sub">{sub}</span>}
  </div>
);
