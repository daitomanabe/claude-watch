# WebSocket Protocol Specification

## Overview

Claude Watch はシンプルな監視用プロトコルを使用。操作は最小限。

## Connection

```
wss://{host}:{port}/ws
```

## Message Format

```typescript
interface Message {
  type: string;
  payload?: unknown;
}
```

## Message Types

### Client → Server

```typescript
// セッション一覧取得
{ type: "sessions:list" }

// セッション選択（出力ストリーミング開始）
{ type: "session:select", payload: { name: string } }

// Quick Action実行
{ type: "action:execute", payload: { action: QuickAction } }

// Ping (heartbeat)
{ type: "ping" }
```

**QuickAction types:**
```typescript
type QuickAction = 
  | "prev_window"    // 前のウィンドウ
  | "next_window"    // 次のウィンドウ
  | "scroll_up"      // 上スクロール
  | "scroll_down"    // 下スクロール
  | "scroll_end"     // 最下部へ
  | "refresh";       // 再取得
```

### Server → Client

```typescript
// セッション一覧
{
  type: "sessions:list",
  payload: {
    sessions: Session[]
  }
}

// セッション更新（状態変化時）
{
  type: "session:update",
  payload: Session
}

// 出力データ（ストリーミング）
{
  type: "output:data",
  payload: {
    session: string,
    lines: string[],
    append: boolean  // true=追加, false=全置換
  }
}

// Pong
{ type: "pong" }

// エラー
{
  type: "error",
  payload: { message: string }
}
```

## Data Types

```typescript
type SessionStatus = "RUNNING" | "IDLE" | "ERROR" | "COMPLETE";

interface Session {
  name: string;
  status: SessionStatus;
  statusText: string;      // "Step 12: Editing file"
  windows: number;
  attached: boolean;
  lastActivity: string;    // ISO timestamp
  hasError: boolean;
}
```

## Connection Lifecycle

```
Client                              Server
   |                                   |
   |-------- WebSocket Connect ------->|
   |                                   |
   |-------- sessions:list ----------->|
   |<------- sessions:list ------------|
   |                                   |
   |-------- session:select ---------->|
   |<------- output:data (full) -------|
   |<------- output:data (append) -----|
   |<------- output:data (append) -----|
   |                                   |
   |<------- session:update -----------|  (状態変化時)
   |                                   |
   |-------- action:execute ---------->|
   |                                   |
```

## Heartbeat

Client sends `ping` every 30 seconds.
Server responds with `pong`.

## Output Streaming

1. `session:select` 送信
2. Server が直近100行を `output:data` (append=false) で送信
3. 以降、新しい出力があれば `output:data` (append=true) で送信
4. 別セッション選択時、前のストリームは自動停止
