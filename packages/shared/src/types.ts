// ============================================
// Session Types
// ============================================

export type SessionStatus = "RUNNING" | "IDLE" | "ERROR" | "COMPLETE";

export interface Session {
  name: string;
  status: SessionStatus;
  statusText: string;
  windows: number;
  attached: boolean;
  lastActivity: string;
  hasError: boolean;
}

// ============================================
// Quick Actions
// ============================================

export type QuickAction =
  | "prev_window"
  | "next_window"
  | "scroll_up"
  | "scroll_down"
  | "scroll_end"
  | "refresh"
  | "send_y"
  | "send_n"
  | "send_enter"
  | "send_ctrl_c";

// ============================================
// Client → Server Messages
// ============================================

export interface SessionsListRequest {
  type: "sessions:list";
}

export interface SessionSelectRequest {
  type: "session:select";
  payload: {
    name: string;
  };
}

export interface ActionExecuteRequest {
  type: "action:execute";
  payload: {
    action: QuickAction;
  };
}

export interface PingMessage {
  type: "ping";
}

export type ClientMessage =
  | SessionsListRequest
  | SessionSelectRequest
  | ActionExecuteRequest
  | PingMessage;

// ============================================
// Server → Client Messages
// ============================================

export interface SessionsListResponse {
  type: "sessions:list";
  payload: {
    sessions: Session[];
  };
}

export interface SessionUpdateEvent {
  type: "session:update";
  payload: Session;
}

export interface OutputDataEvent {
  type: "output:data";
  payload: {
    session: string;
    lines: string[];
    append: boolean;
  };
}

export interface PongMessage {
  type: "pong";
}

export interface ErrorMessage {
  type: "error";
  payload: {
    message: string;
  };
}

export type ServerMessage =
  | SessionsListResponse
  | SessionUpdateEvent
  | OutputDataEvent
  | PongMessage
  | ErrorMessage;

// ============================================
// Internal Types (Backend)
// ============================================

export interface RawSession {
  name: string;
  attached: boolean;
  lastActivity: string;
  windows: number;
}

export interface RawWindow {
  index: number;
  name: string;
  active: boolean;
}

export interface ParsedStatus {
  status: SessionStatus;
  statusText: string;
  hasError: boolean;
}
