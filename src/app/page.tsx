import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@server/db/client";
import { characters } from "@server/db/schema";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@server/auth/session-token";

export default async function HomePage() {
  const cookieStore = await cookies();
  const userId = verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (userId) {
    const character = await db.query.characters.findFirst({ where: eq(characters.userId, userId) });
    redirect(character ? "/play" : "/create-character");
  }

  return (
    <main
      className="crt"
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "1.5rem",
        padding: "2rem",
        textAlign: "center",
      }}
    >
      <pre style={{ color: "var(--fg-bright)", fontSize: "0.9rem", lineHeight: 1.3 }}>
{`┌───────────────────────────────────────────┐
│           DUNGEON TERMINAL v1.0            │
└───────────────────────────────────────────┘`}
      </pre>
      <p style={{ color: "var(--fg-dim)", maxWidth: 520 }}>
        The corridor ahead disappears into darkness. Something is moving.
      </p>
      <div style={{ display: "flex", gap: "1.5rem" }}>
        <a href="/login" style={{ border: "1px solid var(--border)", padding: "0.5rem 1.25rem" }}>
          login
        </a>
        <a href="/signup" style={{ border: "1px solid var(--border)", padding: "0.5rem 1.25rem" }}>
          new adventurer
        </a>
      </div>
    </main>
  );
}
