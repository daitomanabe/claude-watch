import { Hono } from "hono";
import { cors } from "hono/cors";

const app = new Hono();

app.use("*", cors());
app.get("/health", (c) => c.json({ status: "ok" }));

const port = parseInt(process.env.PORT || "3001");

console.log(`🔭 Claude Watch server starting on port ${port}`);

// TODO: Implement services
// - TmuxService
// - StatusParser
// - OutputStreamer

export default {
  port,
  fetch(req: Request, server: any) {
    if (req.headers.get("upgrade") === "websocket") {
      server.upgrade(req, { data: {} });
      return;
    }
    return app.fetch(req);
  },
  websocket: {
    open(ws: any) {
      console.log("Client connected");
    },
    message(ws: any, raw: string) {
      console.log("Received:", raw);
      // TODO: Handle messages
    },
    close(ws: any) {
      console.log("Client disconnected");
    },
  },
};
