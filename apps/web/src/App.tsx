import { useState } from "react";
import type { Session, QuickAction } from "@claude-watch/shared";

// TODO: Import components
// import { SessionList } from "./components/SessionList";
// import { OutputView } from "./components/OutputView";
// import { QuickActions } from "./components/QuickActions";
// import { useClaudeWatch } from "./hooks/useWebSocket";

function App() {
  // Placeholder state - replace with useClaudeWatch hook
  const [sessions] = useState<Session[]>([
    {
      name: "claude-code",
      status: "RUNNING",
      statusText: "Step 12: Editing file",
      windows: 3,
      attached: true,
      lastActivity: new Date().toISOString(),
      hasError: false,
    },
    {
      name: "build-job",
      status: "IDLE",
      statusText: "",
      windows: 1,
      attached: false,
      lastActivity: new Date().toISOString(),
      hasError: false,
    },
  ]);
  const [activeSession, setActiveSession] = useState<string | null>(null);
  const [outputLines] = useState<string[]>([
    "> Starting task...",
    "> Editing apps/server/src/index.ts",
    "> Running: bun test",
    "> ✓ 12 tests passed",
  ]);
  const isConnected = false;

  const handleSelectSession = (name: string) => {
    setActiveSession(name);
    // TODO: Send session:select message
  };

  const handleAction = (action: QuickAction) => {
    console.log("Action:", action);
    // TODO: Send action:execute message
  };

  return (
    <div className="h-screen flex flex-col bg-slate-900 text-slate-100">
      {/* Header */}
      <header className="h-14 bg-slate-800 border-b border-slate-700 flex items-center justify-between px-4 safe-top">
        <h1 className="text-lg font-semibold">🔭 Claude Watch</h1>
        <span className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
      </header>

      {/* Sessions */}
      <div className="p-3 border-b border-slate-700">
        <h2 className="text-xs font-semibold text-slate-400 uppercase mb-2">
          Sessions
        </h2>
        <div className="space-y-2">
          {sessions.map((s) => (
            <button
              key={s.name}
              onClick={() => handleSelectSession(s.name)}
              className={`w-full p-3 rounded-lg text-left transition
                ${s.name === activeSession ? "bg-slate-700" : "bg-slate-800 active:bg-slate-700"}
              `}
            >
              <div className="flex items-center gap-3">
                <span className={`w-3 h-3 rounded-full ${
                  s.status === "RUNNING" ? "bg-green-500" :
                  s.status === "ERROR" ? "bg-red-500" :
                  s.status === "COMPLETE" ? "bg-blue-500" : "bg-slate-500"
                }`} />
                <span className="font-medium flex-1 truncate">{s.name}</span>
                <span className="text-xs text-slate-400">{s.status}</span>
              </div>
              {s.statusText && (
                <p className="mt-1 ml-6 text-sm text-slate-400 truncate">
                  {s.statusText}
                </p>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Output */}
      <div className="flex-1 flex flex-col min-h-0 border-b border-slate-700">
        <div className="flex items-center justify-between p-2 border-b border-slate-800">
          <h2 className="text-xs font-semibold text-slate-400 uppercase">Output</h2>
        </div>
        <div className="flex-1 overflow-y-auto p-3 font-mono text-sm">
          {outputLines.map((line, i) => (
            <div key={i} className="whitespace-pre-wrap break-all">
              {line}
            </div>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="p-3 bg-slate-800 safe-bottom">
        <div className="flex gap-2 mb-2">
          {["◀ Prev", "Next ▶", "⟳ Refresh"].map((label) => (
            <button
              key={label}
              onClick={() => handleAction("refresh")}
              className="flex-1 py-4 rounded-lg bg-slate-700 text-slate-100 font-medium active:bg-slate-600"
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {["↑ Up", "↓ Down", "⤓ End"].map((label) => (
            <button
              key={label}
              onClick={() => handleAction("scroll_up")}
              className="flex-1 py-4 rounded-lg bg-slate-700 text-slate-100 font-medium active:bg-slate-600"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default App;
