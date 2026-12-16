import React from "react";

export type BadgeTone = "neutral" | "ok" | "warn" | "crit" | "mono";

export interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  title?: string;
}

export const Badge: React.FC<BadgeProps> = ({ tone = "neutral", children, title }) => {
  const showDot = tone === "ok" || tone === "warn" || tone === "crit";
  const toneCls =
    tone === "ok"
      ? "cs-badge-ok"
      : tone === "warn"
      ? "cs-badge-warn"
      : tone === "crit"
      ? "cs-badge-crit"
      : tone === "mono"
      ? "cs-badge-mono"
      : "";
  return (
    <span className={`cs-badge ${toneCls}`.trim()} title={title}>
      {showDot && <span className="cs-badge-dot" aria-hidden />}
      <span>{children}</span>
    </span>
  );
};
