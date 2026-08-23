import { experimental_upgradeWebSocket } from "@vercel/functions";
import { connection } from "next/server";
import { handleWsConnection } from "@server/game/ws-connection";

// Production WS entry point (Vercel Functions + Fluid Compute). The local
// dev server (server/index.ts, run via `npm run dev`) uses the same
// handleWsConnection but doesn't go through this route — Vercel's WebSocket
// upgrade support isn't available under plain `next dev`, so Terminal.tsx
// only connects here when no local game-server URL is configured.
export async function GET(request: Request) {
  await connection();

  return experimental_upgradeWebSocket((ws) => {
    void handleWsConnection(ws, request.headers.get("cookie") ?? "");
  });
}
