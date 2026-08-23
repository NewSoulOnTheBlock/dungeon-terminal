import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE_NAME = "dt_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

type SessionPayload = {
  userId: string;
  issuedAt: number;
};

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set. Copy .env.example to .env and fill it in.");
  return secret;
}

function sign(payloadB64: string): string {
  return createHmac("sha256", getSecret()).update(payloadB64).digest("base64url");
}

// Stateless, HMAC-signed session token. No server-side session store is
// needed, which matters because both the Next.js process and the separate
// WebSocket game server process need to independently verify a session —
// a signed cookie lets either verify without a shared session store.
export function createSessionToken(userId: string): string {
  const payload: SessionPayload = { userId, issuedAt: Date.now() };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = sign(payloadB64);
  return `${payloadB64}.${signature}`;
}

export function verifySessionToken(token: string | undefined | null): string | null {
  if (!token) return null;
  const [payloadB64, signature] = token.split(".");
  if (!payloadB64 || !signature) return null;

  const expectedSignature = sign(payloadB64);
  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSignature);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as SessionPayload;
    if (Date.now() - payload.issuedAt > SESSION_TTL_MS) return null;
    return payload.userId;
  } catch {
    return null;
  }
}
