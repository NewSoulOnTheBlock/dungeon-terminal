import type { CSSProperties } from "react";

export const inputStyle: CSSProperties = {
  background: "var(--bg-panel)",
  border: "1px solid var(--border)",
  color: "var(--fg-bright)",
  padding: "0.5rem",
};

export const buttonStyle: CSSProperties = {
  background: "transparent",
  border: "1px solid var(--fg-dim)",
  color: "var(--fg-bright)",
  padding: "0.6rem",
};

export const fieldLabelStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "0.25rem",
  color: "var(--fg-dim)",
};
