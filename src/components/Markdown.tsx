import { Check, Copy } from "lucide-react";
import { useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

function CodeBlock({ children, lang }: { children: ReactNode; lang?: string }) {
  const [done, setDone] = useState(false);
  const text = String(Array.isArray(children) ? children.join("") : children ?? "").replace(/\n$/, "");
  return (
    <div className="group relative my-2 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-950 text-zinc-100 dark:border-zinc-800">
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-1 text-[11px] text-zinc-500 dark:text-zinc-400">
        <span>{lang ?? "code"}</span>
        <button onClick={() => { void navigator.clipboard?.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-zinc-800" aria-label="Kodu kopyala (copy)">
          {done ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}{done ? "Kopyalandı" : "Kopyala"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-[13px] leading-relaxed"><code>{text}</code></pre>
    </div>
  );
}

/** Safe markdown: raw HTML is NOT rendered (no rehype-raw), unsafe URL schemes are stripped by react-markdown. */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="prose-chat text-[14.5px]">
      <ReactMarkdown remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer nofollow">{children}</a>,
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children }) => {
            const m = /language-(\w+)/.exec(className ?? "");
            const block = m || String(children).includes("\n");
            return block ? <CodeBlock lang={m?.[1]}>{children}</CodeBlock> : <code>{children}</code>;
          },
          img: ({ alt }) => <span className="text-xs text-zinc-500">[şəkil: {alt}]</span>,
        }}>
        {text}
      </ReactMarkdown>
    </div>
  );
}
