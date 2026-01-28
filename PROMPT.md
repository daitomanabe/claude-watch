# Task: Claude Watch - Remote Monitoring Dashboard

> **⚠️ CRITICAL: 起動時に必ずGit初期化を実行。失敗したら即終了。詳細は「Git Policy」セクション参照。**

## Overview

iPhoneから自宅のClaude CodeやtmuxセッションをリアルタイムMonitoringするダッシュボード。

**コンセプト: 「操作」より「監視」がメイン**

- Claude Codeの進捗状況をリアルタイムで確認
- 複数tmuxセッションの状態を一覧表示
- 簡単な操作（セッション切替、スクロール）のみ
- iPhone最適化（タッチ操作、大きなボタン）

## Target User Flow

```
外出先（iPhone）
    │
    └── 「Claude Codeが自宅で動いてる」
        「今どこまで進んだ？エラー出てない？」
        「別のセッションも確認したい」
            │
            ▼
        Claude Watch で確認
        ├── セッション一覧（状態表示）
        ├── ライブ出力（リアルタイム）
        └── クイックアクション（タップ操作）
```

## Git Policy (CRITICAL - READ FIRST)

### ⚠️ 起動時Git初期化（最優先・失敗時は即終了）

**Ralphが起動したら、他の作業より先に以下を実行：**

```bash
# 1. Gitリポジトリ確認・初期化
if [ ! -d .git ]; then
  git init
  git add -A
  git commit -m "[Ralph] Initial commit"
fi

# 2. リモート設定確認
git remote -v
# リモートがなければ設定（GitHubリポジトリを事前に作成しておく）
# git remote add origin git@github.com:USERNAME/claude-watch.git

# 3. 初回push（失敗したら即終了）
git push -u origin main || git push -u origin master
if [ $? -ne 0 ]; then
  echo "ERROR: Git push failed. Fix remote settings and retry."
  exit 1
fi
```

**失敗した場合は作業を中断し、ユーザーに報告して終了すること。**

### 毎イテレーションのコミットルール

```bash
git add -A && git commit -m "[Ralph] {Hat}: {内容}" && git push
```

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│  iPhone (PWA)                                                       │
│  ├── Session List (状態一覧)                                        │
│  ├── Live Output (選択セッションの出力)                             │
│  ├── Status Bar (Claude Code進捗)                                   │
│  └── Quick Actions (切替・スクロール)                               │
└─────────────────────────────────────────────────────────────────────┘
                     │ WebSocket (Tailscale)
                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Server (Bun + Hono)                                                │
│  ├── TmuxWatcher (セッション監視)                                   │
│  ├── OutputStreamer (出力ストリーミング)                            │
│  ├── StatusParser (Claude Code状態検出)                             │
│  └── QuickActions (簡易コマンド実行)                                │
└─────────────────────────────────────────────────────────────────────┘
```

## UI Design (Mobile First)

```
┌─────────────────────────────────┐
│ 🏠 Claude Watch          ⚙️    │  ← Header (固定)
├─────────────────────────────────┤
│                                 │
│ ┌─ Sessions ──────────────────┐│
│ │ 🤖 claude-code    [RUNNING] ││  ← タップで選択
│ │    Step 12: Editing file    ││
│ │                             ││
│ │ 🖥️ build-job      [IDLE]    ││
│ │ 📊 monitoring     [ERROR]   ││  ← エラーは赤表示
│ └─────────────────────────────┘│
│                                 │
│ ┌─ Output ────────────────────┐│
│ │ > Editing apps/server/...   ││  ← スクロール可能
│ │ > Adding PTY service...     ││
│ │ > ✓ 12 tests passed         ││
│ └─────────────────────────────┘│
│                                 │
│ ┌─ Actions ───────────────────┐│
│ │  [◀ Prev] [Next ▶] [⟳]     ││  ← 大きなボタン
│ │  [↑ Up]  [↓ Down]  [End]   ││
│ └─────────────────────────────┘│
└─────────────────────────────────┘
```

## Hat Roles

- **Planner**: プロトコル設計、型定義、状態パーサー設計
- **Backend Builder**: tmux監視、出力パース、WebSocket実装
- **Frontend Builder**: モバイルUI、セッション表示、ライブ出力
- **Integrator**: PWA設定、Tailscale、iPhone実機テスト

## Key Features

### 1. Session Status Detection

```typescript
type SessionStatus = "RUNNING" | "IDLE" | "ERROR" | "COMPLETE";

interface Session {
  name: string;
  status: SessionStatus;
  statusText: string;    // "Step 12: Editing file"
  lastOutput: string;
  hasError: boolean;
}
```

### 2. Claude Code Pattern Detection

```typescript
const claudeCodePatterns = {
  step: /(?:Step|Task)\s*(\d+)/i,
  editing: /(?:Editing|Writing|Creating)\s+(.+)/i,
  running: /(?:Running|Executing):\s*(.+)/i,
  thinking: /(?:Thinking|Analyzing)/i,
  complete: /(?:✓|Done|Complete|Finished)/i,
  error: /(?:Error|Failed|Exception)/i,
  waiting: /(?:Waiting|Pending)/i,
};
```

### 3. Quick Actions

| Action | tmux Command |
|--------|-------------|
| Prev Session | `tmux select-window -t :-` |
| Next Session | `tmux select-window -t :+` |
| Scroll Up | `tmux copy-mode; tmux send-keys -X page-up` |
| Scroll Down | `tmux send-keys -X page-down` |
| Go to End | `tmux send-keys -X cancel` |
| Refresh | (WebSocket reconnect) |

## Directory Structure

```
claude-watch/
├── ralph.yml
├── PROMPT.md
├── .agent/scratchpad.md
├── specs/
│   ├── PROTOCOL.md
│   ├── BACKEND.md
│   └── FRONTEND.md
├── packages/shared/src/types.ts
├── apps/
│   ├── server/src/
│   │   ├── services/{tmux,parser,streamer}.ts
│   │   └── index.ts
│   └── web/src/
│       ├── components/{SessionList,Output,Actions}.tsx
│       └── App.tsx
└── package.json
```

## Success Criteria

- [ ] **Git初期化完了（最優先）**
- [ ] tmuxセッション一覧取得
- [ ] セッション状態（RUNNING/IDLE/ERROR）検出
- [ ] Claude Code進捗パース（Step X, Editing, etc.）
- [ ] ライブ出力ストリーミング
- [ ] Quick Actions動作
- [ ] PWAインストール可能
- [ ] iPhone実機で動作確認
- [ ] LOOP_COMPLETE
