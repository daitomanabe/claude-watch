import type { QuickAction } from "@claude-watch/shared";

interface Props {
  onAction: (action: QuickAction) => void;
  disabled: boolean;
}

export function QuickActions({ onAction, disabled }: Props) {
  return (
    <div className="bg-slate-800 p-3 safe-bottom space-y-2">
      {/* Key inputs - most used */}
      <div className="flex gap-2">
        <Btn action="send_y" onAction={onAction} disabled={disabled} className="flex-1 bg-green-600 active:bg-green-500">
          Y
        </Btn>
        <Btn action="send_n" onAction={onAction} disabled={disabled} className="flex-1 bg-red-600 active:bg-red-500">
          N
        </Btn>
        <Btn action="send_enter" onAction={onAction} disabled={disabled} className="flex-1">
          Enter
        </Btn>
        <Btn action="send_ctrl_c" onAction={onAction} disabled={disabled} className="flex-1 bg-orange-600 active:bg-orange-500">
          Ctrl+C
        </Btn>
      </div>

      {/* Navigation */}
      <div className="flex gap-2">
        <Btn action="scroll_up" onAction={onAction} disabled={disabled} className="flex-1">
          ↑
        </Btn>
        <Btn action="scroll_down" onAction={onAction} disabled={disabled} className="flex-1">
          ↓
        </Btn>
        <Btn action="scroll_end" onAction={onAction} disabled={disabled} className="flex-1">
          ⤓
        </Btn>
        <Btn action="refresh" onAction={onAction} disabled={disabled} className="flex-1">
          ⟳
        </Btn>
      </div>
    </div>
  );
}

interface BtnProps {
  action: QuickAction;
  onAction: (action: QuickAction) => void;
  disabled: boolean;
  className?: string;
  children: React.ReactNode;
}

function Btn({ action, onAction, disabled, className = "", children }: BtnProps) {
  return (
    <button
      onClick={() => {
        if ("vibrate" in navigator) navigator.vibrate(10);
        onAction(action);
      }}
      disabled={disabled}
      className={`
        py-3 rounded-lg font-medium text-sm
        transition active:scale-95
        ${disabled ? "bg-slate-700/50 text-slate-600" : "bg-slate-700 text-white"}
        ${className}
      `}
    >
      {children}
    </button>
  );
}
