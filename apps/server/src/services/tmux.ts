import { $ } from "bun";
import type { RawSession, RawWindow, QuickAction } from "@claude-watch/shared";

export class TmuxService {
  /**
   * セッション一覧取得
   */
  async listSessions(): Promise<RawSession[]> {
    try {
      const result =
        await $`tmux list-sessions -F "#{session_name}|#{session_attached}|#{session_activity}|#{session_windows}"`.text();

      return result
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          const [name, attached, activity, windows] = line.split("|");
          return {
            name,
            attached: attached === "1",
            lastActivity: new Date(parseInt(activity) * 1000).toISOString(),
            windows: parseInt(windows) || 1,
          };
        });
    } catch (error) {
      // tmuxが無い、またはセッションが無い場合
      return [];
    }
  }

  /**
   * ウィンドウ一覧取得
   */
  async listWindows(session: string): Promise<RawWindow[]> {
    try {
      const result =
        await $`tmux list-windows -t ${session} -F "#{window_index}|#{window_name}|#{window_active}"`.text();

      return result
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          const [index, name, active] = line.split("|");
          return {
            index: parseInt(index),
            name,
            active: active === "1",
          };
        });
    } catch (error) {
      return [];
    }
  }

  /**
   * ペイン内容取得（直近N行）
   */
  async capturePane(
    session: string,
    window: number = 0,
    lines: number = 100
  ): Promise<string[]> {
    try {
      const result =
        await $`tmux capture-pane -t ${session}:${window} -p -S -${lines}`.text();
      return result.split("\n");
    } catch (error) {
      return [];
    }
  }

  /**
   * Quick Action実行
   */
  async executeAction(session: string, action: QuickAction): Promise<void> {
    try {
      switch (action) {
        case "prev_window":
          await $`tmux select-window -t ${session}:-`.quiet();
          break;
        case "next_window":
          await $`tmux select-window -t ${session}:+`.quiet();
          break;
        case "scroll_up":
          await $`tmux copy-mode -t ${session}`.quiet();
          await $`tmux send-keys -t ${session} -X page-up`.quiet();
          break;
        case "scroll_down":
          await $`tmux send-keys -t ${session} -X page-down`.quiet();
          break;
        case "scroll_end":
          await $`tmux send-keys -t ${session} -X cancel`.quiet();
          break;
        case "refresh":
          // refresh はクライアント側で再リクエスト
          break;
        case "send_y":
          await $`tmux send-keys -t ${session} y Enter`.quiet();
          break;
        case "send_n":
          await $`tmux send-keys -t ${session} n Enter`.quiet();
          break;
        case "send_enter":
          await $`tmux send-keys -t ${session} Enter`.quiet();
          break;
        case "send_ctrl_c":
          await $`tmux send-keys -t ${session} C-c`.quiet();
          break;
      }
    } catch (error) {
      console.error(`Failed to execute action ${action} on ${session}:`, error);
    }
  }
}
