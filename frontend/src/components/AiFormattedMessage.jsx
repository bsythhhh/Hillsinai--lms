import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import { Check, Copy } from "lucide-react";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github-dark.css";

function extractText(node) {
  if (typeof node === "string") return node;
  if (typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (node?.props?.children) return extractText(node.props.children);
  return "";
}

function CodeBlock({ className, children, ...props }) {
  const [copied, setCopied] = useState(false);
  const match = /language-([\w-]+)/.exec(className || "");
  const language = match ? match[1] : "";
  const rawText = extractText(children);
  const isBlock = Boolean(match) || rawText.includes("\n");

  if (!isBlock) {
    return (
      <code className="ai-inline-code" {...props}>
        {children}
      </code>
    );
  }

  const codeText = rawText.replace(/\n$/, "");

  const handleCopy = () => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(codeText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="ai-code-container">
      <div className="ai-code-header">
        <span className="ai-code-lang">{language || "code"}</span>
        <button type="button" className="ai-code-copy" onClick={handleCopy}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? "Copied" : "Copy Code"}</span>
        </button>
      </div>
      <pre className="ai-code-pre">
        <code className={className} {...props}>
          {children}
        </code>
      </pre>
    </div>
  );
}

export default function AiFormattedMessage({ content = "" }) {
  const safeContent = typeof content === "string" ? content : String(content ?? "");

  return (
    <div className="ai-md-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, rehypeHighlight]}
        components={{
          pre: ({ children }) => <>{children}</>,
          code: CodeBlock,
          table: ({ children }) => (
            <div className="ai-table-wrap">
              <table>{children}</table>
            </div>
          )
        }}
      >
        {safeContent}
      </ReactMarkdown>
    </div>
  );
}
