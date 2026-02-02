import type { ServerWebSocket } from "bun";
import type {
  ClientMessage,
  ServerMessage,
  Session,
  ParsedStatus,
} from "@claude-watch/shared";
import type { TmuxService } from "../services/tmux";
import type { StatusParser } from "../services/parser";
import type { OutputStreamer } from "../services/streamer";

interface WsData {
  watchingSession: string | null;
  streamCallback: {
    onOutput: (lines: string[], append: boolean) => void;
    onStatusChange: (status: ParsedStatus) => void;
  } | null;
}

export function createWsHandler(
  tmux: TmuxService,
  parser: StatusParser,
  streamer: OutputStreamer
) {
  const clients = new Set<ServerWebSocket<WsData>>();
  let sessionListInterval: ReturnType<typeof setInterval> | null = null;

  const startSessionListPolling = () => {
    if (sessionListInterval) return;

    sessionListInterval = setInterval(async () => {
      if (clients.size === 0) return;

      const sessions = await fetchAllSessions();
      const msg: ServerMessage = {
        type: "sessions:list",
        payload: { sessions },
      };

      broadcast(msg);
    }, 5000);
  };

  const stopSessionListPolling = () => {
    if (sessionListInterval) {
      clearInterval(sessionListInterval);
      sessionListInterval = null;
    }
  };

  const fetchAllSessions = async (): Promise<Session[]> => {
    const rawSessions = await tmux.listSessions();
    return Promise.all(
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
  };

  const send = (ws: ServerWebSocket<WsData>, msg: ServerMessage) => {
    try {
      ws.send(JSON.stringify(msg));
    } catch (error) {
      console.error("Failed to send message:", error);
    }
  };

  const broadcast = (msg: ServerMessage) => {
    const data = JSON.stringify(msg);
    for (const client of clients) {
      try {
        client.send(data);
      } catch (error) {
        console.error("Failed to broadcast:", error);
      }
    }
  };

  return {
    open(ws: ServerWebSocket<WsData>) {
      ws.data = { watchingSession: null, streamCallback: null };
      clients.add(ws);
      console.log(`Client connected (${clients.size} total)`);

      if (clients.size === 1) {
        startSessionListPolling();
      }
    },

    async message(ws: ServerWebSocket<WsData>, raw: string | Buffer) {
      try {
        const msg: ClientMessage = JSON.parse(
          typeof raw === "string" ? raw : raw.toString()
        );

        switch (msg.type) {
          case "sessions:list": {
            const sessions = await fetchAllSessions();
            send(ws, { type: "sessions:list", payload: { sessions } });
            break;
          }

          case "session:select": {
            const { name } = msg.payload;

            // 前のセッション監視停止
            if (ws.data.watchingSession && ws.data.streamCallback) {
              streamer.stopWatching(
                ws.data.watchingSession,
                ws.data.streamCallback
              );
            }

            // 新しいセッション監視開始
            ws.data.watchingSession = name;
            ws.data.streamCallback = {
              onOutput: (lines, append) => {
                send(ws, {
                  type: "output:data",
                  payload: { session: name, lines, append },
                });
              },
              onStatusChange: (status) => {
                send(ws, {
                  type: "session:update",
                  payload: {
                    name,
                    ...status,
                    windows: 1,
                    attached: false,
                    lastActivity: new Date().toISOString(),
                  },
                });
              },
            };

            streamer.startWatching(name, ws.data.streamCallback);
            break;
          }

          case "action:execute": {
            const session = ws.data.watchingSession;
            if (session) {
              await tmux.executeAction(session, msg.payload.action);

              // refresh アクションの場合は即座に出力を再取得
              if (msg.payload.action === "refresh") {
                const lines = await tmux.capturePane(session, 0, 100);
                send(ws, {
                  type: "output:data",
                  payload: { session, lines, append: false },
                });
              }
            }
            break;
          }

          case "ping":
            send(ws, { type: "pong" });
            break;
        }
      } catch (error) {
        console.error("Error handling message:", error);
        send(ws, {
          type: "error",
          payload: { message: "Invalid message format" },
        });
      }
    },

    close(ws: ServerWebSocket<WsData>) {
      // ストリーミング停止
      if (ws.data.watchingSession && ws.data.streamCallback) {
        streamer.stopWatching(ws.data.watchingSession, ws.data.streamCallback);
      }

      clients.delete(ws);
      console.log(`Client disconnected (${clients.size} remaining)`);

      if (clients.size === 0) {
        stopSessionListPolling();
      }
    },
  };
}
