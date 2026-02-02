# Claude Watch 🔭

> Remote monitoring dashboard for Claude Code and tmux sessions

iPhone-optimized PWA for monitoring your home server's Claude Code sessions and other tmux processes.

## Features

- 📱 **Mobile First** - Designed for iPhone
- 👀 **Session Monitoring** - View all tmux sessions at a glance
- 🤖 **Claude Code Status** - Auto-detect progress (Step X, Editing, etc.)
- 📺 **Live Output** - Real-time streaming from selected session
- ⚡ **Quick Actions** - Window switching, scrolling with tap
- 🔒 **Secure** - Tailscale-only access

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  iPhone (PWA)                                               │
│  ├── Session List (status overview)                        │
│  ├── Live Output (streaming)                               │
│  └── Quick Actions (tap controls)                          │
└─────────────────────────────────────────────────────────────┘
                    │ WebSocket (Tailscale)
                    ▼
┌─────────────────────────────────────────────────────────────┐
│  Server (Bun + Hono)                                        │
│  ├── TmuxWatcher (session monitoring)                      │
│  ├── StatusParser (Claude Code detection)                  │
│  └── OutputStreamer (real-time output)                     │
└─────────────────────────────────────────────────────────────┘
```

## Quick Start

```bash
# Install dependencies
bun install

# Start development servers
bun dev

# Open in browser
open http://localhost:5173
```

## Production Deployment

```bash
# Build
bun run build

# Start server
cd apps/server && bun start &

# Expose via Tailscale Funnel
tailscale funnel 3001
```

## Tech Stack

- **Frontend**: React + Vite + Tailwind + PWA
- **Backend**: Bun + Hono + WebSocket
- **Network**: Tailscale

## License

MIT
