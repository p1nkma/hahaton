import React from "react";

export interface PageHeaderProps {
  title: string;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, meta, actions }) => (
  <header
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 12,
      flexWrap: "wrap",
      borderBottom: "1px solid var(--border-subtle)",
      paddingBottom: 10,
    }}
  >
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "var(--ink-primary)" }}>{title}</h1>
      {meta && <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{meta}</div>}
    </div>
    {actions && <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>{actions}</div>}
  </header>
);
