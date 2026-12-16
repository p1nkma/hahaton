import React from "react";

export const StatusStrip: React.FC<{ left: React.ReactNode; right?: React.ReactNode }> = ({ left, right }) => (
  <div className="cs-strip">
    <div>{left}</div>
    {right && <div>{right}</div>}
  </div>
);
