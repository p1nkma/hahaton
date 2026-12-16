import React from "react";

export const PageHeader: React.FC<{
  title: string;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
}> = ({ title, meta, actions }) => (
  <header className="cs-section-hdr">
    <div style={{ minWidth: 0 }}>
      <h1 className="cs-section-title">{title}</h1>
      {meta && <div className="cs-section-meta">{meta}</div>}
    </div>
    {actions && (
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        {actions}
      </div>
    )}
  </header>
);
