"use client";

import { useState, type FormEvent } from "react";
import { inputStyle, buttonStyle, fieldLabelStyle } from "../_ui/form-styles";

export default function SignupPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error ?? "Signup failed.");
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
        <h1 style={{ color: "var(--fg-bright)", fontSize: "1rem", fontWeight: "normal" }}>&gt; NEW ADVENTURER</h1>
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
            autoComplete="new-password"
            required
            minLength={8}
            style={inputStyle}
          />
        </label>
        {error && <p style={{ color: "var(--red)" }}>{error}</p>}
        <button type="submit" disabled={busy} style={buttonStyle}>
          {busy ? "..." : "descend"}
        </button>
        <a href="/login" style={{ color: "var(--fg-dim)", fontSize: "0.85rem" }}>
          already have a character? log in
        </a>
      </form>
    </main>
  );
}
