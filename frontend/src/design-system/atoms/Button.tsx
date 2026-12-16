import React from "react";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "signal";
  size?: "md" | "sm";
}

export const Button: React.FC<ButtonProps> = ({
  variant = "secondary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...rest
}) => {
  const variantCls =
    variant === "primary"
      ? "cs-btn-primary"
      : variant === "signal"
      ? "cs-btn-signal"
      : variant === "ghost"
      ? "cs-btn-ghost"
      : "cs-btn-secondary";
  const cls = ["cs-btn", variantCls, size === "sm" ? "cs-btn-sm" : "", className].filter(Boolean).join(" ");
  return (
    <button type={type} className={cls} {...rest}>
      {children}
    </button>
  );
};
