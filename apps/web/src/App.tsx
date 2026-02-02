import { SessionList } from "./components/SessionList";
import { OutputView } from "./components/OutputView";
import { QuickActions } from "./components/QuickActions";
import { useClaudeWatch } from "./hooks/useClaudeWatch";

const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:3001/ws";

function App() {
  const {
    sessions,
    activeSession,
    outputLines,
    isConnected,
    selectSession,
    executeAction,
  } = useClaudeWatch(WS_URL);

  return (
    <div className="h-screen flex flex-col bg-slate-900 text-slate-100">
      {/* Header */}
      <header className="h-12 bg-slate-800 border-b border-slate-700 flex items-center justify-between px-4 safe-top">
        <h1 className="font-semibold">🔭 Claude Watch</h1>
        <span
          className={`w-2.5 h-2.5 rounded-full ${
            isConnected ? "bg-green-500" : "bg-red-500 animate-pulse"
          }`}
        />
      </header>

      {/* Sessions */}
      <SessionList
        sessions={sessions}
        activeSession={activeSession}
        onSelect={selectSession}
      />

      {/* Output */}
      <OutputView lines={outputLines} />

      {/* Actions */}
      <QuickActions
        onAction={executeAction}
        disabled={!activeSession || !isConnected}
      />
    </div>
  );
}

export default App;
