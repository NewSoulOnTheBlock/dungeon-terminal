import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { handleWsConnection } from "./game/ws-connection";

const PORT = Number(process.env.GAME_SERVER_PORT ?? 4000);

const httpServer = createServer((_req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("dungeon-terminal game server");
});

const wss = new WebSocketServer({ server: httpServer });

wss.on("connection", (ws, req) => {
  void handleWsConnection(ws, req.headers.cookie ?? "");
});

httpServer.listen(PORT, () => {
  console.log(`dungeon-terminal game server listening on ws://localhost:${PORT}`);
});
