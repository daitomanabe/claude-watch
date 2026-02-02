import { Hono } from "hono";
import { cors } from "hono/cors";
import { TmuxService } from "./services/tmux";
import { StatusParser } from "./services/parser";
import { OutputStreamer } from "./services/streamer";
import { createWsHandler } from "./ws/handler";

// サービス初期化
const tmux = new TmuxService();
const parser = new StatusParser();
const streamer = new OutputStreamer(tmux, parser);
const wsHandler = createWsHandler(tmux, parser, streamer);

// HTTP アプリケーション
const app = new Hono();

app.use("*", cors());

app.get("/health", (c) => c.json({ status: "ok" }));

// デバッグ用: セッション一覧（REST API）
app.get("/api/sessions", async (c) => {
  const rawSessions = await tmux.listSessions();
  const sessions = await Promise.all(
    rawSessions.map(async (s) => {
      const lines = await tmux.capturePane(s.name, 0, 20);
      const parsed = parser.parse(lines);
      return {
        name: s.name,
        status: parsed.status,
        statusText: parsed.statusText,
        windows: s.windows,
        attached: s.attached,
        lastActivity: s.lastActivity,
        hasError: parsed.hasError,
      };
    })
  );
  return c.json({ sessions });
});

const port = parseInt(process.env.PORT || "3001");

console.log(`🔭 Claude Watch server starting on port ${port}`);

export default {
  port,
  fetch(req: Request, server: any) {
    // WebSocket アップグレード
    if (req.headers.get("upgrade") === "websocket") {
      const success = server.upgrade(req, { data: {} });
      return success
        ? undefined
        : new Response("WebSocket upgrade failed", { status: 500 });
    }
    // HTTP リクエスト
    return app.fetch(req);
  },
  websocket: wsHandler,
};
