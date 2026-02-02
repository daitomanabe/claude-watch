import type { SessionStatus, ParsedStatus } from "@claude-watch/shared";

export class StatusParser {
  private patterns = {
    // Claude Code 特有パターン
    step: /(?:Step|Task)\s*(\d+)(?:\/(\d+))?/i,
    editing: /(?:Editing|Writing|Creating|Modifying)\s+[`"']?([^\s`"'\n]+)/i,
    running: /(?:Running|Executing|►)[\s:]*(.{1,50})/i,
    thinking: /(?:Thinking|Analyzing|Processing|Reading)/i,
    toolUse: /(?:Tool use|Using tool|Bash|Read|Write|Edit|Glob|Grep)/i,

    // 完了パターン
    complete: /(?:✓|✔|Done|Complete|Finished|Success|COMPLETE)/i,

    // エラーパターン
    error: /(?:Error|ERROR|Failed|FAILED|Exception|panic|PANIC|❌)/i,

    // ビルド/テストパターン
    testPass: /(\d+)\s*(?:tests?\s*)?(?:passed|✓)/i,
    testFail: /(\d+)\s*(?:tests?\s*)?(?:failed|✗)/i,
    progress: /(\d+)%/,

    // 待機パターン
    waiting: /(?:Waiting|Pending|Idle|❯\s*$)/i,
  };

  /**
   * 出力行からステータスを解析
   */
  parse(lines: string[]): ParsedStatus {
    // 直近20行を分析（最新の状態を優先）
    const recentLines = lines.slice(-20);
    const text = recentLines.join("\n");

    // 1. エラー検出（最優先）
    if (this.patterns.error.test(text)) {
      return {
        status: "ERROR",
        statusText: this.extractErrorMessage(recentLines),
        hasError: true,
      };
    }

    // 2. 完了検出
    if (
      this.patterns.complete.test(text) &&
      !this.hasRecentActivity(recentLines)
    ) {
      return {
        status: "COMPLETE",
        statusText: "Complete",
        hasError: false,
      };
    }

    // 3. Claude Code ステップ検出
    const stepMatch = text.match(this.patterns.step);
    if (stepMatch) {
      const detail = this.extractRunningDetail(text);
      const stepText = stepMatch[2]
        ? `Step ${stepMatch[1]}/${stepMatch[2]}`
        : `Step ${stepMatch[1]}`;

      return {
        status: "RUNNING",
        statusText: detail ? `${stepText}: ${detail}` : stepText,
        hasError: false,
      };
    }

    // 4. ツール使用検出（Claude Code）
    if (this.patterns.toolUse.test(text)) {
      const detail = this.extractRunningDetail(text);
      return {
        status: "RUNNING",
        statusText: detail || "Processing...",
        hasError: false,
      };
    }

    // 5. 進捗パーセンテージ検出
    const progressMatch = text.match(this.patterns.progress);
    if (progressMatch) {
      return {
        status: "RUNNING",
        statusText: `${progressMatch[1]}% complete`,
        hasError: false,
      };
    }

    // 6. 待機/アイドル検出
    if (this.isIdle(recentLines)) {
      return {
        status: "IDLE",
        statusText: "",
        hasError: false,
      };
    }

    // 7. デフォルト
    return {
      status: "IDLE",
      statusText: "",
      hasError: false,
    };
  }

  /**
   * 実行中の詳細を抽出
   */
  private extractRunningDetail(text: string): string {
    const editMatch = text.match(this.patterns.editing);
    if (editMatch) return `Editing ${this.truncatePath(editMatch[1])}`;

    const runMatch = text.match(this.patterns.running);
    if (runMatch) return runMatch[1].trim();

    if (this.patterns.thinking.test(text)) return "Thinking...";

    return "";
  }

  /**
   * エラーメッセージを抽出
   */
  private extractErrorMessage(lines: string[]): string {
    for (const line of [...lines].reverse()) {
      if (this.patterns.error.test(line)) {
        return line.slice(0, 60).trim() + (line.length > 60 ? "..." : "");
      }
    }
    return "Error detected";
  }

  /**
   * アイドル状態かどうかを判定
   */
  private isIdle(lines: string[]): boolean {
    const lastNonEmptyLine = [...lines]
      .reverse()
      .find((l) => l.trim().length > 0);

    if (!lastNonEmptyLine) return true;

    // プロンプト待ちの場合はIDLE
    return /[❯$#>]\s*$/.test(lastNonEmptyLine);
  }

  /**
   * 最近のアクティビティがあるかチェック
   */
  private hasRecentActivity(lines: string[]): boolean {
    const recent = lines.slice(-5);
    return recent.some((l) => l.trim().length > 0 && !/^[❯$#>]\s*$/.test(l));
  }

  /**
   * パスを短縮
   */
  private truncatePath(path: string): string {
    const parts = path.split("/");
    if (parts.length > 2) {
      return `.../${parts.slice(-2).join("/")}`;
    }
    return path;
  }
}
