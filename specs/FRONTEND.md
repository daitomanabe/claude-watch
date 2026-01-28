# Frontend Implementation Spec

## Hat: frontend

### Goal

iPhone最適化のPWAダッシュボード。監視メイン、操作は最小限。

---

## Design Principles

1. **Mobile First** - iPhone SE でも使える
2. **大きなタップターゲット** - 最小44px
3. **シンプル** - 3セクションのみ（Sessions / Output / Actions）
4. **読みやすい** - 暗い背景、明るい文字

---

## Task 1: App Layout

**File**: `apps/web/src/App.tsx`

```tsx
function App() {
  return (
    <div className="h-screen flex flex-col bg-slate-900 text-slate-100">
      {/* Header - 固定 */}
      <Header />
      
      {/* Main Content - スクロール可能 */}
      <main className="flex-1 overflow-hidden flex flex-col">
        {/* Sessions - 上部1/3 */}
        <SessionList />
        
        {/* Output - 中央（伸縮） */}
        <OutputView />
        
        {/* Actions - 下部固定 */}
        <QuickActions />
      </main>
    </div>
  );
}
```

---

## Task 2: Session List

**File**: `apps/web/src/components/SessionList.tsx`

```tsx
interface Props {
  sessions: Session[];
  activeSession: string | null;
  onSelect: (name: string) => void;
}

export function SessionList({ sessions, activeSession, onSelect }: Props) {
  return (
    <div className="p-3 border-b border-slate-700">
      <h2 className="text-xs font-semibold text-slate-400 uppercase mb-2">
        Sessions
      </h2>
      <div className="space-y-2">
        {sessions.map((s) => (
          <SessionItem
            key={s.name}
            session={s}
            isActive={s.name === activeSession}
            onSelect={() => onSelect(s.name)}
          />
        ))}
      </div>
    </div>
  );
}

function SessionItem({ session, isActive, onSelect }) {
  const statusColors = {
    RUNNING: "bg-green-500",
    IDLE: "bg-slate-500",
    ERROR: "bg-red-500",
    COMPLETE: "bg-blue-500",
  };

  return (
    <button
      onClick={onSelect}
      className={`w-full p-3 rounded-lg text-left transition
        ${isActive ? "bg-slate-700" : "bg-slate-800 active:bg-slate-700"}
      `}
    >
      <div className="flex items-center gap-3">
        {/* Status indicator */}
        <span className={`w-3 h-3 rounded-full ${statusColors[session.status]}`} />
        
        {/* Session name */}
        <span className="font-medium flex-1 truncate">{session.name}</span>
        
        {/* Status badge */}
        <span className="text-xs text-slate-400">{session.status}</span>
      </div>
      
      {/* Status text (if any) */}
      {session.statusText && (
        <p className="mt-1 ml-6 text-sm text-slate-400 truncate">
          {session.statusText}
        </p>
      )}
    </button>
  );
}
```

---

## Task 3: Output View

**File**: `apps/web/src/components/OutputView.tsx`

```tsx
interface Props {
  lines: string[];
  isConnected: boolean;
}

export function OutputView({ lines, isConnected }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  // 自動スクロール
  useEffect(() => {
    if (autoScroll && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [lines, autoScroll]);

  // スクロール位置で自動スクロールON/OFF
  const handleScroll = () => {
    if (!containerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
    setAutoScroll(isAtBottom);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 border-b border-slate-700">
      <div className="flex items-center justify-between p-2 border-b border-slate-800">
        <h2 className="text-xs font-semibold text-slate-400 uppercase">
          Output
        </h2>
        <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
      </div>
      
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-3 font-mono text-sm"
      >
        {lines.length === 0 ? (
          <p className="text-slate-500">Select a session to view output</p>
        ) : (
          lines.map((line, i) => (
            <OutputLine key={i} line={line} />
          ))
        )}
      </div>
    </div>
  );
}

function OutputLine({ line }: { line: string }) {
  // エラー行をハイライト
  const isError = /error|failed|exception/i.test(line);
  // 成功行をハイライト
  const isSuccess = /✓|success|passed|complete/i.test(line);
  
  return (
    <div className={`
      whitespace-pre-wrap break-all
      ${isError ? 'text-red-400' : ''}
      ${isSuccess ? 'text-green-400' : ''}
    `}>
      {line}
    </div>
  );
}
```

---

## Task 4: Quick Actions

**File**: `apps/web/src/components/QuickActions.tsx`

```tsx
type Action = "prev_window" | "next_window" | "scroll_up" | "scroll_down" | "scroll_end" | "refresh";

interface Props {
  onAction: (action: Action) => void;
  disabled: boolean;
}

export function QuickActions({ onAction, disabled }: Props) {
  return (
    <div className="p-3 bg-slate-800">
      {/* Row 1: Window navigation */}
      <div className="flex gap-2 mb-2">
        <ActionButton
          icon="◀"
          label="Prev"
          action="prev_window"
          onAction={onAction}
          disabled={disabled}
        />
        <ActionButton
          icon="▶"
          label="Next"
          action="next_window"
          onAction={onAction}
          disabled={disabled}
        />
        <ActionButton
          icon="⟳"
          label="Refresh"
          action="refresh"
          onAction={onAction}
          disabled={disabled}
        />
      </div>
      
      {/* Row 2: Scroll controls */}
      <div className="flex gap-2">
        <ActionButton
          icon="↑"
          label="Up"
          action="scroll_up"
          onAction={onAction}
          disabled={disabled}
        />
        <ActionButton
          icon="↓"
          label="Down"
          action="scroll_down"
          onAction={onAction}
          disabled={disabled}
        />
        <ActionButton
          icon="⤓"
          label="End"
          action="scroll_end"
          onAction={onAction}
          disabled={disabled}
        />
      </div>
    </div>
  );
}

function ActionButton({ icon, label, action, onAction, disabled }) {
  return (
    <button
      onClick={() => onAction(action)}
      disabled={disabled}
      className={`
        flex-1 py-4 rounded-lg font-medium text-lg
        flex items-center justify-center gap-2
        transition active:scale-95
        ${disabled
          ? 'bg-slate-700 text-slate-500'
          : 'bg-slate-700 text-slate-100 active:bg-slate-600'
        }
      `}
    >
      <span>{icon}</span>
      <span className="text-sm">{label}</span>
    </button>
  );
}
```

---

## Task 5: WebSocket Hook

**File**: `apps/web/src/hooks/useWebSocket.ts`

```typescript
export function useClaudeWatch(url: string) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeSession, setActiveSession] = useState<string | null>(null);
  const [outputLines, setOutputLines] = useState<string[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const connect = () => {
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        ws.send(JSON.stringify({ type: "sessions:list" }));
      };

      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        
        switch (msg.type) {
          case "sessions:list":
            setSessions(msg.payload.sessions);
            break;
            
          case "session:update":
            setSessions(prev => prev.map(s =>
              s.name === msg.payload.name ? { ...s, ...msg.payload } : s
            ));
            break;
            
          case "output:data":
            if (msg.payload.append) {
              setOutputLines(prev => [...prev, ...msg.payload.lines].slice(-500));
            } else {
              setOutputLines(msg.payload.lines);
            }
            break;
        }
      };

      ws.onclose = () => {
        setIsConnected(false);
        setTimeout(connect, 3000); // 再接続
      };
    };

    connect();
    return () => wsRef.current?.close();
  }, [url]);

  const selectSession = (name: string) => {
    setActiveSession(name);
    setOutputLines([]);
    wsRef.current?.send(JSON.stringify({
      type: "session:select",
      payload: { name }
    }));
  };

  const executeAction = (action: string) => {
    wsRef.current?.send(JSON.stringify({
      type: "action:execute",
      payload: { action }
    }));
  };

  return {
    sessions,
    activeSession,
    outputLines,
    isConnected,
    selectSession,
    executeAction,
  };
}
```

---

## Task 6: PWA Configuration

**File**: `apps/web/vite.config.ts`

```typescript
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Claude Watch",
        short_name: "Claude Watch",
        description: "Remote monitoring dashboard",
        theme_color: "#0f172a",
        background_color: "#0f172a",
        display: "standalone",
        orientation: "portrait",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
      workbox: {
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\.ts\.net\/.*/,
            handler: "NetworkFirst",
          },
        ],
      },
    }),
  ],
});
```

---

## CSS Guidelines

```css
/* Mobile-first sizes */
.tap-target {
  min-height: 44px;
  min-width: 44px;
}

/* Safe area for iPhone */
.safe-bottom {
  padding-bottom: env(safe-area-inset-bottom);
}

/* Prevent text selection on buttons */
button {
  -webkit-user-select: none;
  user-select: none;
}

/* Smooth scrolling */
.scroll-smooth {
  scroll-behavior: smooth;
  -webkit-overflow-scrolling: touch;
}
```

---

## Completion Checklist

- [ ] App Layout: 3セクション構成
- [ ] SessionList: セッション一覧・選択
- [ ] SessionItem: 状態カラー・ステータステキスト
- [ ] OutputView: ライブ出力・自動スクロール
- [ ] OutputLine: エラー/成功ハイライト
- [ ] QuickActions: 6ボタン (prev/next/refresh/up/down/end)
- [ ] useClaudeWatch: WebSocket接続・再接続
- [ ] PWA: manifest, service worker
- [ ] iPhone実機: タップ操作確認

<!-- TASK_COMPLETE: frontend -->
