import type { Session } from "@claude-watch/shared";

interface Props {
  sessions: Session[];
  activeSession: string | null;
  onSelect: (name: string) => void;
}

export function SessionList({ sessions, activeSession, onSelect }: Props) {
  if (sessions.length === 0) {
    return (
      <div className="p-4 text-center text-slate-500 text-sm">
        Searching for sessions...
      </div>
    );
  }

  return (
    <div className="flex gap-2 p-3 overflow-x-auto scrollbar-hide">
      {sessions.map((s) => (
        <button
          key={s.name}
          onClick={() => onSelect(s.name)}
          className={`
            flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium
            flex items-center gap-2 transition-all
            ${s.name === activeSession
              ? "bg-blue-600 text-white"
              : "bg-slate-800 text-slate-300 active:bg-slate-700"
            }
          `}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              s.status === "RUNNING" ? "bg-green-400 animate-pulse" :
              s.status === "ERROR" ? "bg-red-400" :
              s.status === "COMPLETE" ? "bg-blue-400" :
              "bg-slate-500"
            }`}
          />
          <span className="truncate max-w-[100px]">{s.name}</span>
        </button>
      ))}
    </div>
  );
}
