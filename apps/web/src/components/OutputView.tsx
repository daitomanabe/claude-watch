import { useRef, useEffect, useState } from "react";

interface Props {
  lines: string[];
}

export function OutputView({ lines }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  useEffect(() => {
    if (autoScroll && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [lines, autoScroll]);

  const handleScroll = () => {
    if (!containerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    setAutoScroll(scrollHeight - scrollTop - clientHeight < 50);
  };

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="flex-1 overflow-y-auto p-3 font-mono text-xs leading-relaxed"
    >
      {lines.length === 0 ? (
        <p className="text-slate-500 text-center mt-8">
          Select a session to view output
        </p>
      ) : (
        lines.map((line, i) => (
          <div
            key={i}
            className={`whitespace-pre-wrap break-all ${
              /error|failed/i.test(line) ? "text-red-400" :
              /✓|success|complete/i.test(line) ? "text-green-400" :
              ""
            }`}
          >
            {line || "\u00A0"}
          </div>
        ))
      )}
    </div>
  );
}
