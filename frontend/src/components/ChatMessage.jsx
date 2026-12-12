import React, { useState } from "react";
import { motion } from "framer-motion";
import { Copy, Check, BookOpen } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import ToolCallPill from "./ToolCallPill";
import OrbAvatar from "./OrbAvatar";

export default function ChatMessage({ message, isStreaming, onSelectSource }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  const handleCopy = () => {
    if (!message.content) return;
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  if (isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: "easeOut" }}
        className="flex justify-end"
      >
        <div className="max-w-[85%] sm:max-w-xl rounded-2xl rounded-tr-sm bg-[#ECECF6] border border-slate-200/70 px-4 py-2.5 text-sm text-slate-800 leading-relaxed shadow-xs whitespace-pre-wrap">
          {message.content}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      className="group space-y-2.5"
    >
      {/* AI Header (no bubble!) */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <OrbAvatar size="sm" animated={isStreaming} />
          <div>
            <div className="text-xs font-semibold text-slate-900 leading-none">AI-Assistant</div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              {isStreaming ? "Thinking & writing..." : "Instrumentation Tutor"}
            </div>
          </div>
        </div>

        {message.content && !isStreaming && (
          <motion.button
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            onClick={handleCopy}
            title="Copy response"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/80 hover:bg-white border border-slate-200/80 text-[11px] text-slate-500 hover:text-slate-800 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer shadow-xs"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-500" />
                <span className="text-emerald-600">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </>
            )}
          </motion.button>
        )}
      </div>

      {/* Tool Calls */}
      {message.toolCalls && message.toolCalls.length > 0 && (
        <div className="space-y-1.5 pl-0 sm:pl-10">
          {message.toolCalls.map((tool) => (
            <ToolCallPill key={tool.id} tool={tool} />
          ))}
        </div>
      )}

      {/* Open Editorial AI Response (No Message Bubble!) */}
      {(message.content || isStreaming) && (
        <div className="pl-0 sm:pl-10 text-[14.5px] leading-relaxed text-slate-800">
          <div className="prose prose-slate prose-sm sm:prose-base max-w-none prose-headings:text-slate-900 prose-strong:text-slate-900 prose-p:my-2 prose-pre:bg-slate-900 prose-pre:text-slate-100 prose-pre:rounded-xl prose-code:text-violet-700 prose-code:bg-violet-50 prose-code:px-1 prose-code:py-0.5 prose-code:rounded">
            {message.content ? (
              <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
                {message.content}
              </ReactMarkdown>
            ) : isStreaming ? (
              <span className="inline-flex items-center gap-1.5 text-slate-500 text-xs py-1">
                <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-bounce" />
                <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-bounce [animation-delay:0.15s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-bounce [animation-delay:0.3s]" />
                <span className="ml-1">Reasoning...</span>
              </span>
            ) : null}
            {isStreaming && message.content && (
              <span className="inline-block w-2 h-4 ml-1 bg-violet-500 animate-pulse align-middle rounded-xs" />
            )}
          </div>
        </div>
      )}

      {/* Source Citations */}
      {message.sources && message.sources.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="pl-0 sm:pl-10 flex flex-wrap items-center gap-1.5 pt-1"
        >
          <span className="text-[11px] text-slate-400 mr-0.5">Sources:</span>
          {message.sources.map((src) => (
            <motion.button
              key={src.id}
              type="button"
              whileHover={{ scale: 1.03, y: -1 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onSelectSource(src)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white hover:bg-violet-50 border border-slate-200/80 hover:border-violet-300 text-[11px] text-slate-600 hover:text-violet-700 transition-colors cursor-pointer shadow-xs"
            >
              <BookOpen className="w-3 h-3 text-violet-500" />
              <span>
                {src.source} • p.{src.page}
              </span>
            </motion.button>
          ))}
        </motion.div>
      )}
    </motion.div>
  );
}
