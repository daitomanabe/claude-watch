import type { ParsedStatus } from "@claude-watch/shared";
import type { TmuxService } from "./tmux";
import type { StatusParser } from "./parser";

interface StreamCallback {
  onOutput: (lines: string[], append: boolean) => void;
  onStatusChange: (status: ParsedStatus) => void;
}

interface WatcherState {
  timer: ReturnType<typeof setInterval>;
  lastOutput: string[];
  lastStatus: ParsedStatus | null;
  callbacks: Set<StreamCallback>;
}

export class OutputStreamer {
  private watchers = new Map<string, WatcherState>();

  // ポーリング間隔（ミリ秒）
  private readonly POLL_INTERVAL = 500;
  // キャプチャ行数
  private readonly CAPTURE_LINES = 100;

  constructor(
    private tmux: TmuxService,
    private parser: StatusParser
  ) {}

  /**
   * セッション監視開始
   */
  startWatching(session: string, callbacks: StreamCallback): void {
    // 既存のウォッチャーがあればコールバックを追加
    const existing = this.watchers.get(session);
    if (existing) {
      existing.callbacks.add(callbacks);
      // 既存のデータを即座に送信
      if (existing.lastOutput.length > 0) {
        callbacks.onOutput(existing.lastOutput, false);
      }
      if (existing.lastStatus) {
        callbacks.onStatusChange(existing.lastStatus);
      }
      return;
    }

    // 新規ウォッチャー作成
    const state: WatcherState = {
      timer: null as unknown as ReturnType<typeof setInterval>,
      lastOutput: [],
      lastStatus: null,
      callbacks: new Set([callbacks]),
    };

    // 初回取得
    this.fetchAndNotify(session, state, false);

    // 定期ポーリング開始
    state.timer = setInterval(() => {
      this.fetchAndNotify(session, state, true);
    }, this.POLL_INTERVAL);

    this.watchers.set(session, state);
  }

  /**
   * セッション監視停止
   */
  stopWatching(session: string, callbacks?: StreamCallback): void {
    const state = this.watchers.get(session);
    if (!state) return;

    if (callbacks) {
      state.callbacks.delete(callbacks);
      // まだ他のコールバックがあれば継続
      if (state.callbacks.size > 0) return;
    }

    // 全コールバックがなくなったら停止
    clearInterval(state.timer);
    this.watchers.delete(session);
  }

  /**
   * 出力取得と通知
   */
  private async fetchAndNotify(
    session: string,
    state: WatcherState,
    checkDiff: boolean
  ): Promise<void> {
    try {
      const lines = await this.tmux.capturePane(
        session,
        0,
        this.CAPTURE_LINES
      );

      if (checkDiff) {
        // 差分検出
        const newLines = this.findNewLines(state.lastOutput, lines);
        if (newLines.length > 0) {
          state.lastOutput = lines;
          this.notifyOutput(state, newLines, true);

          // ステータス更新
          const status = this.parser.parse(lines);
          if (this.statusChanged(state.lastStatus, status)) {
            state.lastStatus = status;
            this.notifyStatus(state, status);
          }
        }
      } else {
        // 初回: 全出力送信
        state.lastOutput = lines;
        this.notifyOutput(state, lines, false);

        const status = this.parser.parse(lines);
        state.lastStatus = status;
        this.notifyStatus(state, status);
      }
    } catch (error) {
      console.error(`Error fetching output for ${session}:`, error);
    }
  }

  /**
   * 新しい行を検出
   */
  private findNewLines(oldLines: string[], newLines: string[]): string[] {
    if (newLines.length === 0) return [];
    if (oldLines.length === 0) return newLines;

    // 末尾から一致する位置を探す
    const oldHash = this.hashLines(oldLines.slice(-10));
    const newHash = this.hashLines(newLines.slice(-10));

    // 完全一致なら変化なし
    if (oldHash === newHash) return [];

    // 最後の非空行で比較
    const lastOldLine = this.findLastNonEmpty(oldLines);
    if (!lastOldLine) return newLines;

    // 新しい行から最後の旧行を探す
    const lastOldIndex = this.findLastIndex(newLines, lastOldLine);
    if (lastOldIndex >= 0 && lastOldIndex < newLines.length - 1) {
      return newLines.slice(lastOldIndex + 1);
    }

    // 見つからない場合は全体が変わった可能性
    const nonEmptyNew = newLines.filter((l) => l.trim());
    const nonEmptyOld = oldLines.filter((l) => l.trim());
    if (nonEmptyNew.length > nonEmptyOld.length) {
      return newLines.slice(-Math.min(10, newLines.length));
    }

    return [];
  }

  /**
   * ステータスが変化したかチェック
   */
  private statusChanged(
    prev: ParsedStatus | null,
    next: ParsedStatus
  ): boolean {
    if (!prev) return true;
    return (
      prev.status !== next.status ||
      prev.statusText !== next.statusText ||
      prev.hasError !== next.hasError
    );
  }

  /**
   * 全コールバックに出力通知
   */
  private notifyOutput(
    state: WatcherState,
    lines: string[],
    append: boolean
  ): void {
    for (const cb of state.callbacks) {
      try {
        cb.onOutput(lines, append);
      } catch (error) {
        console.error("Error in output callback:", error);
      }
    }
  }

  /**
   * 全コールバックにステータス通知
   */
  private notifyStatus(state: WatcherState, status: ParsedStatus): void {
    for (const cb of state.callbacks) {
      try {
        cb.onStatusChange(status);
      } catch (error) {
        console.error("Error in status callback:", error);
      }
    }
  }

  private hashLines(lines: string[]): string {
    return lines.join("\n").slice(-500);
  }

  private findLastNonEmpty(lines: string[]): string | null {
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i].trim()) return lines[i];
    }
    return null;
  }

  private findLastIndex(lines: string[], target: string): number {
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i] === target) return i;
    }
    return -1;
  }
}
