"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { StatusBar, type CharacterState } from "./StatusBar";
import { MapPanel, type MapGrid } from "./MapPanel";

type OutputBlock = { id: number; lines: string[] };

type ServerMessage =
  | { type: "welcome"; commands: string[] }
  | { type: "output"; lines: string[] }
  | { type: "state"; character: CharacterState; inCombat: boolean; map: MapGrid }
  | { type: "error"; message: string };

// Local dev points at the standalone server/index.ts process via this env
// var. When it's unset (e.g. a Vercel deployment, which doesn't run that
// process), fall back to the same-origin /api/ws Vercel Function route.
function resolveWsUrl(): string {
  const configured = process.env.NEXT_PUBLIC_GAME_SERVER_WS_URL;
  if (configured) return configured;
  if (typeof window === "undefined") return "";
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/api/ws`;
}

export function Terminal() {
  const [blocks, setBlocks] = useState<OutputBlock[]>([]);
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const [character, setCharacter] = useState<CharacterState | null>(null);
  const [connected, setConnected] = useState(false);
  const [commands, setCommands] = useState<string[]>([]);
  const [map, setMap] = useState<MapGrid | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const blockId = useRef(0);

  function pushBlock(lines: string[]) {
    if (lines.length === 0) return;
    blockId.current += 1;
    setBlocks((prev) => [...prev, { id: blockId.current, lines }]);
  }

  useEffect(() => {
    const ws = new WebSocket(resolveWsUrl());
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onerror = () => setConnected(false);

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data) as ServerMessage;
      if (message.type === "welcome") {
        setCommands(message.commands);
      } else if (message.type === "output") {
        pushBlock(message.lines);
      } else if (message.type === "state") {
        setCharacter(message.character);
        setMap(message.map);
      } else if (message.type === "error") {
        pushBlock([`ERROR: ${message.message}`]);
      }
    };

    return () => ws.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [blocks]);

  function sendCommand(text: string) {
    const trimmed = text.trim();
    if (trimmed.length === 0) return;
    pushBlock([`> ${trimmed}`]);
    setHistory((prev) => [...prev, trimmed]);
    setHistoryIndex(null);
    wsRef.current?.send(JSON.stringify({ type: "command", text: trimmed }));
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      sendCommand(input);
      setInput("");
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (history.length === 0) return;
      const nextIndex = historyIndex === null ? history.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIndex);
      setInput(history[nextIndex]);
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (historyIndex === null) return;
      const nextIndex = historyIndex + 1;
      if (nextIndex >= history.length) {
        setHistoryIndex(null);
        setInput("");
      } else {
        setHistoryIndex(nextIndex);
        setInput(history[nextIndex]);
      }
      return;
    }

    if (e.key === "Tab") {
      e.preventDefault();
      const firstWord = input.split(" ")[0]?.toLowerCase() ?? "";
      if (firstWord.length === 0) return;
      const match = commands.find((usage) => usage.split(" ")[0].startsWith(firstWord));
      if (match) setInput(match.split(" ")[0] + " ");
    }
  }

  return (
    <main className="crt" style={{ flex: 1, display: "flex", flexDirection: "column", height: "100vh" }}>
      <StatusBar character={character} connected={connected} />

      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        <MapPanel map={map} />

        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
          <div
            ref={scrollRef}
            onClick={() => inputRef.current?.focus()}
            style={{ flex: 1, overflowY: "auto", padding: "1.25rem", display: "flex", flexDirection: "column", gap: "1rem" }}
          >
            {blocks.map((block) => (
              <div key={block.id} style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
                {block.lines.map((line, i) => (
                  <div key={i} style={line.startsWith(">") ? { color: "var(--amber)" } : undefined}>
                    {line || " "}
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", borderTop: "1px solid var(--border)", padding: "0.75rem 1.25rem" }}>
            <span style={{ color: "var(--fg-bright)" }}>&gt;</span>
            <input
              ref={inputRef}
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              spellCheck={false}
              autoComplete="off"
              style={{
                flex: 1,
                background: "transparent",
                border: "none",
                outline: "none",
                color: "var(--fg-bright)",
                fontSize: "1rem",
                fontFamily: "inherit",
              }}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
