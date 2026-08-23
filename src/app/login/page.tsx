"use client";

import { useState, type FormEvent } from "react";
import { inputStyle, buttonStyle, fieldLabelStyle } from "../_ui/form-styles";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error ?? "Login failed.");
        return;
      }
      window.location.href = "/";
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      className="crt"
      style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" }}
    >
      <form
        onSubmit={onSubmit}
        style={{ display: "flex", flexDirection: "column", gap: "1rem", width: 340, border: "1px solid var(--border)", padding: "2rem" }}
      >
        <h1 style={{ color: "var(--fg-bright)", fontSize: "1rem", fontWeight: "normal" }}>&gt; LOGIN</h1>
        <label style={fieldLabelStyle}>
          username
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            required
            style={inputStyle}
          />
        </label>
        <label style={fieldLabelStyle}>
          password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
            style={inputStyle}
          />
        </label>
        {error && <p style={{ color: "var(--red)" }}>{error}</p>}
        <button type="submit" disabled={busy} style={buttonStyle}>
          {busy ? "..." : "enter"}
        </button>
        <a href="/signup" style={{ color: "var(--fg-dim)", fontSize: "0.85rem" }}>
          new here? create an adventurer
        </a>
      </form>
    </main>
  );
}
