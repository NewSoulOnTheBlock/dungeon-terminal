import { parseCookie as parseCookies } from "cookie";
import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { characters } from "../db/schema";
import { SESSION_COOKIE_NAME, verifySessionToken } from "../auth/session-token";
import { dispatchCommand } from "./dispatch";
import { loadCharacter, getActiveCombat, ensureActiveDungeonRun, getRoomsForRun } from "./state";
import { listCommands } from "@engine/commands/registry";
import { buildMapGrid, type MapRoomInfo } from "@engine/dungeon/map-grid";
import type { Direction, RoomExit } from "@engine/types";

// Structural subset of both the `ws` package's WebSocket (used by the local
// dev server in index.ts) and the socket handed to @vercel/functions'
// experimental_upgradeWebSocket handler (used by src/app/api/ws/route.ts in
// production) — both are backed by the same `ws` implementation under the
// hood, so one connection handler serves both entry points.
export type WsLike = {
  readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  on(event: "message", listener: (data: unknown) => void): void;
};

const WS_OPEN_STATE = 1;

type ClientMessage = { type: "command"; text: string };

function sendJson(ws: WsLike, payload: unknown): void {
  if (ws.readyState === WS_OPEN_STATE) ws.send(JSON.stringify(payload));
}

async function sendState(ws: WsLike, characterId: string): Promise<void> {
  const character = await loadCharacter(characterId);
  if (!character) return;
  const activeCombat = await getActiveCombat(characterId);

  const run = await ensureActiveDungeonRun(character);
  const dbRooms = await getRoomsForRun(run.id);
  const currentRoom = dbRooms.find((r) => r.id === run.currentRoomId);
  const mapRooms: MapRoomInfo[] = dbRooms.map((r) => ({
    indexInDungeon: r.indexInDungeon,
    kind: r.kind,
    discovered: r.discovered,
    exits: r.exits as Partial<Record<Direction, RoomExit>>,
  }));
  const grid = buildMapGrid(mapRooms, 0, currentRoom?.indexInDungeon ?? 0);

  sendJson(ws, {
    type: "state",
    character: {
      name: character.name,
      class: character.class,
      level: character.level,
      xp: character.xp,
      gold: character.gold,
      hp: character.currentHp,
      maxHp: character.maxHp,
      mana: character.currentMana,
      maxMana: character.maxMana,
    },
    inCombat: Boolean(activeCombat),
    map: grid,
  });
}

// Shared per-connection lifecycle: authenticate via the session cookie, send
// the initial welcome/look/state messages, then wire up the command loop.
// Called from server/index.ts (local dev, raw `ws` library) and from
// src/app/api/ws/route.ts (Vercel-hosted, experimental_upgradeWebSocket).
export async function handleWsConnection(ws: WsLike, cookieHeader: string): Promise<void> {
  const cookies = parseCookies(cookieHeader);
  const userId = verifySessionToken(cookies[SESSION_COOKIE_NAME]);

  if (!userId) {
    sendJson(ws, { type: "error", message: "Not logged in." });
    ws.close(4001, "unauthorized");
    return;
  }

  const character = await db.query.characters.findFirst({ where: eq(characters.userId, userId) });
  if (!character) {
    sendJson(ws, { type: "error", message: "No character found. Create one first." });
    ws.close(4002, "no character");
    return;
  }

  const characterId = character.id;

  sendJson(ws, { type: "welcome", commands: listCommands().map((c) => c.usage) });

  const introLines = await dispatchCommand(characterId, "look");
  sendJson(ws, { type: "output", lines: [`Welcome back, ${character.name}.`, "", ...introLines] });
  await sendState(ws, characterId);

  ws.on("message", async (raw) => {
    let message: ClientMessage;
    try {
      message = JSON.parse(String(raw));
    } catch {
      sendJson(ws, { type: "error", message: "Malformed message." });
      return;
    }

    if (message.type !== "command" || typeof message.text !== "string") {
      sendJson(ws, { type: "error", message: "Unrecognized message type." });
      return;
    }

    try {
      const lines = await dispatchCommand(characterId, message.text);
      sendJson(ws, { type: "output", lines });
      await sendState(ws, characterId);
    } catch (err) {
      console.error("Command dispatch failed:", err);
      sendJson(ws, { type: "output", lines: ["Something in the dark went wrong. Try again."] });
    }
  });
}
