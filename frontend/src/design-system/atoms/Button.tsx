import React from "react";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
  size?: "md" | "sm";
}

export const Button: React.FC<ButtonProps> = ({
  variant = "secondary",
  size = "md",
  className = "",
  children,
  ...rest
}) => {
  const cls = [
    "cs-btn",
    variant === "primary" ? "cs-btn-primary" : variant === "ghost" ? "cs-btn-ghost" : "cs-btn-secondary",
    size === "sm" ? "cs-btn-sm" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button type="button" className={cls} {...rest}>
      {children}
    </button>
  );
};
