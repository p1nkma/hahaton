import React from "react";

export const CodeBlock: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <pre className="cs-code">{children}</pre>
);

export const DiffBlock: React.FC<{ removed: string; added: string }> = ({ removed, added }) => (
  <div
    style={{
      border: "1px solid var(--border-subtle)",
      borderRadius: "var(--radius-4)",
      overflow: "hidden",
      background: "var(--bg-code)",
    }}
  >
    <code className="cs-diff-line cs-diff-del">- {removed}</code>
    <code className="cs-diff-line cs-diff-add">+ {added}</code>
  </div>
);
