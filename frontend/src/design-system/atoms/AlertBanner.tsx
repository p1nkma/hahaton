import React from "react";

export const OperationalStrip: React.FC<{
  tag?: string;
  tone?: "crit" | "warn" | "ok" | "info";
  children: React.ReactNode;
  action?: React.ReactNode;
}> = ({ tag = "СТАТУС", tone = "crit", children, action }) => (
  <div role="status" className={`cs-strip-op ${tone}`}>
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10, minWidth: 0, flexWrap: "wrap" }}>
      <span className="cs-strip-tag">[{tag}]</span>
      <span>{children}</span>
    </span>
    {action}
  </div>
);

export const AlertBanner: React.FC<{
  tone?: "crit" | "info";
  children: React.ReactNode;
  action?: React.ReactNode;
}> = ({ tone = "crit", children, action }) => (
  <OperationalStrip tag={tone === "crit" ? "СТОП-ПРАВИЛО" : "СПРАВКА"} tone={tone} action={action}>
    {children}
  </OperationalStrip>
);
