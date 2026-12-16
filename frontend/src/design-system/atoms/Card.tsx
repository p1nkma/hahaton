import React from "react";

export const Panel: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
}> = ({ children, style, className = "" }) => (
  <section className={`cs-panel ${className}`.trim()} style={style}>
    {children}
  </section>
);

export const PanelHeader: React.FC<{
  title: React.ReactNode;
  right?: React.ReactNode;
}> = ({ title, right }) => (
  <div className="cs-panel-hdr">
    <div>{title}</div>
    {right && <div>{right}</div>}
  </div>
);

export const PanelBody: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ children, style }) => (
  <div className="cs-panel-body" style={style}>
    {children}
  </div>
);

export const Card = Panel;
export const CardHeader = PanelHeader;
export const CardBody = PanelBody;
