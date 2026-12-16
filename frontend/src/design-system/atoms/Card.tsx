import React from "react";

export const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <section className="cs-card" style={style}>
    {children}
  </section>
);

export const CardHeader: React.FC<{ title: React.ReactNode; right?: React.ReactNode }> = ({ title, right }) => (
  <div className="cs-card-hdr">
    <div>{title}</div>
    {right && <div>{right}</div>}
  </div>
);

export const CardBody: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div className="cs-card-body" style={style}>
    {children}
  </div>
);
