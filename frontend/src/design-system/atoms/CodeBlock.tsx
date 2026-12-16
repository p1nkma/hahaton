import React from "react";

export const CodeBlock: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <pre className="cs-code">{children}</pre>
);

export const DiffBlock: React.FC<{ removed: string; added: string }> = ({ removed, added }) => (
  <div className="cs-code">
    <div className="cs-diff-del">- {removed}</div>
    <div className="cs-diff-add">+ {added}</div>
  </div>
);
