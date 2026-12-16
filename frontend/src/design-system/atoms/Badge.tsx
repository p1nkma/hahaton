import React from "react";

export type MarkerTone = "neutral" | "ok" | "warn" | "crit" | "mono";

export const StateLine: React.FC<{
  tone?: MarkerTone;
  children: React.ReactNode;
  title?: string;
}> = ({ tone = "neutral", children, title }) => {
  const color =
    tone === "crit"
      ? "var(--signal)"
      : tone === "warn"
      ? "var(--warn-marker)"
      : tone === "ok"
      ? "var(--ok-marker)"
      : "var(--slate-core)";

  const textColor =
    tone === "crit"
      ? "var(--signal-ink)"
      : tone === "warn"
      ? "var(--warn-ink)"
      : tone === "ok"
      ? "var(--ok-ink)"
      : tone === "mono"
      ? "var(--ink-secondary)"
      : "var(--ink-primary)";

  return (
    <span className="cs-state-line" style={{ color: textColor }} title={title}>
      {tone !== "mono" && <span className="cs-state-sq" style={{ background: color }} aria-hidden />}
      <span className={tone === "mono" ? "mono" : undefined}>{children}</span>
    </span>
  );
};

export const SeverityRule: React.FC<{
  level: "Крит" | "Выс" | "Сред" | "Высокий" | "Средний" | string;
}> = ({ level }) => {
  const isCrit = level === "Крит" || level === "Высокий";
  const isWarn = level === "Выс" || level === "Средний" || level === "Сред";
  const bar = isCrit ? "var(--signal)" : isWarn ? "var(--warn-marker)" : "var(--slate-core)";
  const ink = isCrit ? "var(--signal-ink)" : isWarn ? "var(--warn-ink)" : "var(--ink-secondary)";

  return (
    <span className="cs-sev-cell" style={{ color: ink }}>
      <span className="cs-sev-bar" style={{ background: bar }} aria-hidden />
      <span>{level}</span>
    </span>
  );
};

export const MonoMeta: React.FC<{ children: React.ReactNode; title?: string }> = ({ children, title }) => (
  <span className="cs-mono-meta" title={title}>
    {children}
  </span>
);

/* Legacy alias mapped cleanly to non-pill inline StateLine so no rounded pills render */
export const Badge = StateLine;
export type BadgeTone = MarkerTone;
