import katex from "katex";
import { useMemo } from "react";
import { splitLatexSegments } from "../../utils/format";

interface LatexBlockProps {
  text: string;
  className?: string;
}

export function LatexBlock({ text, className = "" }: LatexBlockProps) {
  const rendered = useMemo(() => {
    return splitLatexSegments(text).map((seg, idx) => {
      if (seg.kind === "text") {
        return { key: idx, kind: "text" as const, html: seg.content };
      }
      const html = katex.renderToString(seg.content, {
        displayMode: seg.kind === "display",
        throwOnError: false,
        strict: false,
      });
      return { key: idx, kind: seg.kind, html };
    });
  }, [text]);

  return (
    <div className={`leading-relaxed whitespace-pre-wrap break-words ${className}`}>
      {rendered.map((item) => {
        if (item.kind === "text") {
          return <span key={item.key}>{item.html}</span>;
        }
        if (item.kind === "display") {
          return (
            <div
              key={item.key}
              className="my-2 overflow-x-auto rounded-lg bg-black/30 px-3 py-2 border border-white/5"
              dangerouslySetInnerHTML={{ __html: item.html }}
            />
          );
        }
        return (
          <span
            key={item.key}
            className="mx-0.5 align-baseline"
            dangerouslySetInnerHTML={{ __html: item.html }}
          />
        );
      })}
    </div>
  );
}
