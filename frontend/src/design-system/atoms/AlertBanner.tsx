import React from "react";

export const OperationalStrip: React.FC<{
  tag?: string;
  tone?: "crit" | "warn" | "ok" | "info";
  children: React.ReactNode;
  action?: React.ReactNode;
}> = ({ tag = "STATUS", tone = "crit", children, action }) => {
  const dotColor =
    tone === "crit"
      ? "var(--crit-dot)"
      : tone === "warn"
      ? "var(--warn-dot)"
      : tone === "ok"
      ? "var(--ok-dot)"
      : "var(--cta-bg)";
  return (
    <div role="status" className="cs-strip-op">
      <span style={{ display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0 }}>
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: "50%",
            background: dotColor,
            flexShrink: 0,
          }}
          aria-hidden
        />
        <span className="cs-strip-tag">{tag}</span>
        <span>{children}</span>
      </span>
      {action}
    </div>
  );
};

export const AlertBanner: React.FC<{
  tone?: "crit" | "info";
  children: React.ReactNode;
  action?: React.ReactNode;
}> = ({ tone = "crit", children, action }) => (
  <OperationalStrip tag={tone === "crit" ? "ALERT" : "INFO"} tone={tone} action={action}>
    {children}
  </OperationalStrip>
);
