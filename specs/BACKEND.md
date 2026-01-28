# Backend Implementation Spec

## Hat: backend

### Goal

tmuxセッションを監視し、状態を検出、WebSocketでストリーミングする。

---

## Task 1: Tmux Service

**File**: `apps/server/src/services/tmux.ts`

```typescript
class TmuxService {
  // セッション一覧取得
  async listSessions(): Promise<RawSession[]> {
    // tmux list-sessions -F "#{session_name}|#{session_attached}|#{session_activity}|#{session_windows}"
  }

  // ウィンドウ一覧取得
  async listWindows(session: string): Promise<RawWindow[]> {
    // tmux list-windows -t {session} -F "#{window_index}|#{window_name}|#{window_active}"
  }

  // ペイン内容取得（直近N行）
  async capturePane(session: string, window: number = 0, lines: number = 100): Promise<string[]> {
    // tmux capture-pane -t {session}:{window} -p -S -{lines}
  }

  // Quick Action実行
  async executeAction(session: string, action: QuickAction): Promise<void> {
    switch (action) {
      case "prev_window":
        // tmux select-window -t {session}:-
        break;
      case "next_window":
        // tmux select-window -t {session}:+
        break;
      case "scroll_up":
        // tmux copy-mode -t {session}; tmux send-keys -t {session} -X page-up
        break;
      case "scroll_down":
        // tmux send-keys -t {session} -X page-down
        break;
      case "scroll_end":
        // tmux send-keys -t {session} -X cancel
        break;
    }
  }
}
```

**tmux コマンド:**

```bash
# セッション一覧（パイプ区切り）
tmux list-sessions -F "#{session_name}|#{session_attached}|#{session_activity}|#{session_windows}"
# 出力例: claude-code|1|1706500000|3

# ペイン内容（直近100行）
tmux capture-pane -t claude-code:0 -p -S -100
```

---

## Task 2: Status Parser

**File**: `apps/server/src/services/parser.ts`

```typescript
interface ParsedStatus {
  status: SessionStatus;
  statusText: string;
  hasError: boolean;
}

class StatusParser {
  private patterns = {
    // Claude Code patterns
    step: /(?:Step|Task)\s*(\d+)(?:\/(\d+))?/i,
    editing: /(?:Editing|Writing|Creating|Modifying)\s+[`"']?([^\s`"']+)/i,
    running: /(?:Running|Executing|►)[\s:]*(.+)/i,
    thinking: /(?:Thinking|Analyzing|Processing)/i,
    
    // Completion patterns
    complete: /(?:✓|✔|Done|Complete|Finished|Success)/i,
    
    // Error patterns
    error: /(?:Error|ERROR|Failed|FAILED|Exception|panic|PANIC)/i,
    
    // Build/Test patterns
    testPass: /(\d+)\s*(?:tests?\s*)?(?:passed|✓)/i,
    testFail: /(\d+)\s*(?:tests?\s*)?(?:failed|✗)/i,
    progress: /(\d+)%/,
  };

  parse(lines: string[]): ParsedStatus {
    const recentLines = lines.slice(-20); // 直近20行を分析
    const text = recentLines.join('\n');
    
    // エラー検出（最優先）
    if (this.patterns.error.test(text)) {
      return {
        status: "ERROR",
        statusText: this.extractErrorMessage(recentLines),
        hasError: true,
      };
    }
    
    // 完了検出
    if (this.patterns.complete.test(text)) {
      return {
        status: "COMPLETE",
        statusText: "Complete",
        hasError: false,
      };
    }
    
    // Claude Code ステップ検出
    const stepMatch = text.match(this.patterns.step);
    if (stepMatch) {
      const editMatch = text.match(this.patterns.editing);
      const runMatch = text.match(this.patterns.running);
      
      let detail = "";
      if (editMatch) detail = `Editing ${editMatch[1]}`;
      else if (runMatch) detail = `Running: ${runMatch[1]}`;
      else if (this.patterns.thinking.test(text)) detail = "Thinking...";
      
      return {
        status: "RUNNING",
        statusText: `Step ${stepMatch[1]}${stepMatch[2] ? '/' + stepMatch[2] : ''}: ${detail}`.trim(),
        hasError: false,
      };
    }
    
    // 進捗検出（ビルド等）
    const progressMatch = text.match(this.patterns.progress);
    if (progressMatch) {
      return {
        status: "RUNNING",
        statusText: `${progressMatch[1]}% complete`,
        hasError: false,
      };
    }
    
    // デフォルト（アイドル）
    return {
      status: "IDLE",
      statusText: "",
      hasError: false,
    };
  }

  private extractErrorMessage(lines: string[]): string {
    for (const line of lines.reverse()) {
      if (this.patterns.error.test(line)) {
        return line.slice(0, 50).trim();
      }
    }
    return "Error detected";
  }
}
```

---

## Task 3: Output Streamer

**File**: `apps/server/src/services/streamer.ts`

```typescript
class OutputStreamer {
  private watchers = new Map<string, NodeJS.Timer>();
  private lastOutput = new Map<string, string[]>();
  
  constructor(
    private tmux: TmuxService,
    private parser: StatusParser,
  ) {}

  // セッション監視開始
  startWatching(
    session: string,
    onOutput: (lines: string[], append: boolean) => void,
    onStatusChange: (status: ParsedStatus) => void,
  ): void {
    // 初回：全出力送信
    this.tmux.capturePane(session, 0, 100).then(lines => {
      this.lastOutput.set(session, lines);
      onOutput(lines, false);
      onStatusChange(this.parser.parse(lines));
    });

    // 定期監視（500ms間隔）
    const timer = setInterval(async () => {
      const lines = await this.tmux.capturePane(session, 0, 100);
      const lastLines = this.lastOutput.get(session) || [];
      
      // 差分検出
      const newLines = this.findNewLines(lastLines, lines);
      if (newLines.length > 0) {
        onOutput(newLines, true);
        this.lastOutput.set(session, lines);
        onStatusChange(this.parser.parse(lines));
      }
    }, 500);

    this.watchers.set(session, timer);
  }

  // 監視停止
  stopWatching(session: string): void {
    const timer = this.watchers.get(session);
    if (timer) {
      clearInterval(timer);
      this.watchers.delete(session);
    }
  }

  private findNewLines(oldLines: string[], newLines: string[]): string[] {
    // 簡易差分検出（末尾比較）
    if (newLines.length === 0) return [];
    if (oldLines.length === 0) return newLines;
    
    const lastOldLine = oldLines[oldLines.length - 1];
    const lastOldIndex = newLines.lastIndexOf(lastOldLine);
    
    if (lastOldIndex >= 0 && lastOldIndex < newLines.length - 1) {
      return newLines.slice(lastOldIndex + 1);
    }
    
    return [];
  }
}
```

---

## Task 4: WebSocket Handler

**File**: `apps/server/src/ws/handler.ts`

```typescript
import type { ServerWebSocket } from "bun";
import type { ClientMessage, ServerMessage } from "@claude-watch/shared";

interface WsData {
  watchingSession: string | null;
}

export function createWsHandler(
  tmux: TmuxService,
  parser: StatusParser,
  streamer: OutputStreamer,
) {
  return {
    open(ws: ServerWebSocket<WsData>) {
      ws.data = { watchingSession: null };
      console.log("Client connected");
    },

    async message(ws: ServerWebSocket<WsData>, raw: string) {
      const msg: ClientMessage = JSON.parse(raw);

      switch (msg.type) {
        case "sessions:list": {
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
          send(ws, { type: "sessions:list", payload: { sessions } });
          break;
        }

        case "session:select": {
          const { name } = msg.payload;
          
          // 前のセッション監視停止
          if (ws.data.watchingSession) {
            streamer.stopWatching(ws.data.watchingSession);
          }
          
          // 新しいセッション監視開始
          ws.data.watchingSession = name;
          streamer.startWatching(
            name,
            (lines, append) => {
              send(ws, { type: "output:data", payload: { session: name, lines, append } });
            },
            (status) => {
              send(ws, { type: "session:update", payload: { name, ...status } });
            },
          );
          break;
        }

        case "action:execute": {
          const session = ws.data.watchingSession;
          if (session) {
            await tmux.executeAction(session, msg.payload.action);
          }
          break;
        }

        case "ping":
          send(ws, { type: "pong" });
          break;
      }
    },

    close(ws: ServerWebSocket<WsData>) {
      if (ws.data.watchingSession) {
        streamer.stopWatching(ws.data.watchingSession);
      }
      console.log("Client disconnected");
    },
  };
}

function send(ws: ServerWebSocket<any>, msg: ServerMessage) {
  ws.send(JSON.stringify(msg));
}
```

---

## Task 5: Server Entry Point

**File**: `apps/server/src/index.ts`

```typescript
import { Hono } from "hono";
import { cors } from "hono/cors";
import { TmuxService } from "./services/tmux";
import { StatusParser } from "./services/parser";
import { OutputStreamer } from "./services/streamer";
import { createWsHandler } from "./ws/handler";

const app = new Hono();
app.use("*", cors());
app.get("/health", (c) => c.json({ status: "ok" }));

const tmux = new TmuxService();
const parser = new StatusParser();
const streamer = new OutputStreamer(tmux, parser);
const wsHandler = createWsHandler(tmux, parser, streamer);

const port = parseInt(process.env.PORT || "3001");

export default {
  port,
  fetch(req: Request, server: any) {
    if (req.headers.get("upgrade") === "websocket") {
      server.upgrade(req, { data: {} });
      return;
    }
    return app.fetch(req);
  },
  websocket: wsHandler,
};
```

---

## Completion Checklist

- [ ] TmuxService: セッション一覧取得
- [ ] TmuxService: ペイン内容取得
- [ ] TmuxService: Quick Action実行
- [ ] StatusParser: Claude Code状態検出
- [ ] StatusParser: エラー検出
- [ ] OutputStreamer: 差分検出・送信
- [ ] WebSocket: メッセージハンドリング
- [ ] WebSocket: 出力ストリーミング
- [ ] 動作確認: tmuxセッション表示

<!-- TASK_COMPLETE: backend -->
