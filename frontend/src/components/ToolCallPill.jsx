import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calculator,
  Search,
  FileText,
  CheckCircle2,
  Loader2,
  ChevronDown,
  AlertCircle,
  Brain,
} from "lucide-react";

const TOOL_META = {
  calculator: {
    label: "Calculator",
    icon: Calculator,
    accent: "text-amber-700 border-amber-200 bg-amber-50",
  },
  search_lectures: {
    label: "Search PDFs",
    icon: Search,
    accent: "text-violet-700 border-violet-200 bg-violet-50",
  },
  get_lecture_page: {
    label: "Read Page",
    icon: FileText,
    accent: "text-indigo-700 border-indigo-200 bg-indigo-50",
  },
  save_memory: {
    label: "Save Memory",
    icon: Brain,
    accent: "text-emerald-700 border-emerald-200 bg-emerald-50",
  },
};

export default function ToolCallPill({ tool }) {
  const [expanded, setExpanded] = useState(false);
  const meta = TOOL_META[tool.name] || {
    label: tool.name,
    icon: Search,
    accent: "text-slate-700 border-slate-200 bg-slate-50",
  };
  const Icon = meta.icon;
  const isRunning = tool.status === "running";
  const hasError = tool.result && tool.result.error;

  const summaryText = () => {
    if (tool.name === "calculator") {
      const expr = tool.arguments?.expression || "";
      if (!isRunning && tool.result?.formatted !== undefined) {
        return `${expr} = ${tool.result.formatted}`;
      }
      return expr;
    }
    if (tool.name === "search_lectures") {
      const q = tool.arguments?.query || "";
      if (!isRunning && tool.result?.count !== undefined) {
        return `"${q}" (${tool.result.count} hits)`;
      }
      return `"${q}"`;
    }
    if (tool.name === "get_lecture_page") {
      return `${tool.arguments?.source || ""} p.${tool.arguments?.page || ""}`;
    }
    if (tool.name === "save_memory") {
      return tool.arguments?.fact || "Remembered preference";
    }
    return JSON.stringify(tool.arguments || {});
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 420, damping: 28 }}
      className="rounded-xl border border-slate-200/80 bg-white/90 shadow-xs overflow-hidden"
    >
      <motion.button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        whileHover={{ backgroundColor: "rgba(248, 250, 252, 0.9)" }}
        whileTap={{ scale: 0.99 }}
        className="w-full flex items-center gap-2 px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer"
      >
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border font-medium shrink-0 ${meta.accent}`}>
          <Icon className="w-3 h-3" />
          {meta.label}
        </span>

        <span className="text-slate-600 font-mono text-[11px] truncate flex-1">{summaryText()}</span>

        <span className="flex items-center gap-1.5 shrink-0">
          {isRunning ? (
            <Loader2 className="w-3.5 h-3.5 text-violet-500 animate-spin" />
          ) : hasError ? (
            <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
          ) : (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 20 }}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            </motion.span>
          )}
          <motion.span animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </motion.span>
        </span>
      </motion.button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden border-t border-slate-100 bg-slate-50/80"
          >
            <div className="p-3 space-y-2 text-[11px] font-mono">
              <div>
                <div className="text-slate-400 uppercase tracking-wider mb-1">Arguments</div>
                <pre className="text-slate-700 whitespace-pre-wrap break-all bg-white p-2 rounded-lg border border-slate-200/70">
                  {JSON.stringify(tool.arguments, null, 2)}
                </pre>
              </div>
              {tool.result && (
                <div>
                  <div className="text-slate-400 uppercase tracking-wider mb-1">Result</div>
                  <pre className="text-emerald-700 whitespace-pre-wrap break-all bg-white p-2 rounded-lg border border-slate-200/70 max-h-48 overflow-y-auto">
                    {JSON.stringify(tool.result, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
