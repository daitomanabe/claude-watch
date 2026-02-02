import { useState, useEffect, useRef, useCallback } from "react";
import type { Session, QuickAction, ServerMessage } from "@claude-watch/shared";

export function useClaudeWatch(url: string) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeSession, setActiveSession] = useState<string | null>(null);
  const [outputLines, setOutputLines] = useState<string[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  const send = useCallback((data: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  const selectSession = useCallback((name: string) => {
    setActiveSession(name);
    setOutputLines([]);
    send({ type: "session:select", payload: { name } });
  }, [send]);

  const executeAction = useCallback((action: QuickAction) => {
    send({ type: "action:execute", payload: { action } });
  }, [send]);

  useEffect(() => {
    let reconnectTimeout: ReturnType<typeof setTimeout>;

    const connect = () => {
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        ws.send(JSON.stringify({ type: "sessions:list" }));
      };

      ws.onmessage = (e) => {
        const msg: ServerMessage = JSON.parse(e.data);
        switch (msg.type) {
          case "sessions:list":
            setSessions(msg.payload.sessions);
            break;
          case "session:update":
            setSessions((prev) =>
              prev.map((s) => s.name === msg.payload.name ? { ...s, ...msg.payload } : s)
            );
            break;
          case "output:data":
            if (msg.payload.append) {
              setOutputLines((prev) => [...prev, ...msg.payload.lines].slice(-500));
            } else {
              setOutputLines(msg.payload.lines);
            }
            break;
        }
      };

      ws.onclose = () => {
        setIsConnected(false);
        reconnectTimeout = setTimeout(connect, 3000);
      };
    };

    connect();

    return () => {
      clearTimeout(reconnectTimeout);
      wsRef.current?.close();
    };
  }, [url]);

  // Heartbeat
  useEffect(() => {
    if (!isConnected) return;
    const interval = setInterval(() => send({ type: "ping" }), 30000);
    return () => clearInterval(interval);
  }, [isConnected, send]);

  return { sessions, activeSession, outputLines, isConnected, selectSession, executeAction };
}
