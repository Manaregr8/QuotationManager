import React from "react";
import styles from "./Button.module.css";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "primary" | "danger";
  size?: "default" | "small";
};

export function Button({
  className,
  variant = "default",
  size = "default",
  disabled,
  ...props
}: Props) {
  return (
    <button
      className={[
        styles.button,
        variant === "primary" ? styles.primary : "",
        variant === "danger" ? styles.danger : "",
        size === "small" ? styles.small : "",
        disabled ? styles.disabled : "",
        className ?? "",
      ].join(" ")}
      disabled={disabled}
      {...props}
    />
  );
}
