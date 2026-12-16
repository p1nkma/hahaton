import React from "react";
import { AlertTriangle, Info } from "lucide-react";

export const AlertBanner: React.FC<{
  tone?: "crit" | "info";
  children: React.ReactNode;
  action?: React.ReactNode;
}> = ({ tone = "crit", children, action }) => (
  <div role="status" className={`cs-alert ${tone === "info" ? "cs-alert-info" : ""}`.trim()}>
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      {tone === "crit" ? <AlertTriangle size={16} aria-hidden /> : <Info size={16} aria-hidden />}
      <span>{children}</span>
    </span>
    {action}
  </div>
);
