import React, { useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen,
  Calculator,
  FileSearch,
  FileText,
  RefreshCw,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Plus,
  MessageSquare,
  Brain,
  Upload,
  Loader2,
  Wrench,
  X,
} from "lucide-react";
import ModelPicker from "./ModelPicker";
import OrbAvatar from "./OrbAvatar";

const THINKING_STEPS = ["off", "low", "medium", "high"];
const THINKING_LABELS = { off: "Off", low: "Low", medium: "Medium", high: "High" };

function SidebarInner({
  status,
  lectures,
  models,
  selectedModel,
  onModelChange,
  thinkingLevel,
  onThinkingChange,
  useTools,
  onToggleTools,
  onUploadPdf,
  uploadingPdf,
  uploadMessage,
  onNewChat,
  conversations,
  activeChatId,
  onSelectChat,
  onDeleteChat,
  onOpenPersonalization,
  memoryCount,
  onReloadIndex,
  reloading,
  onCloseMobile,
}) {
  const fileInputRef = useRef(null);
  const thinkingIdx = Math.max(0, THINKING_STEPS.indexOf(thinkingLevel));

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadPdf(file);
      e.target.value = "";
    }
  };

  return (
    <div className="h-full flex flex-col justify-between p-4 overflow-y-auto bg-white/85 backdrop-blur-xl">
      <div className="space-y-4">
        {/* Brand + New Chat */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <OrbAvatar size="sm" />
            <div>
              <div className="text-sm font-bold text-slate-900 tracking-tight">InstruRAG</div>
              <div className="text-[11px] text-slate-400">Smart Assistant</div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => {
                onNewChat();
                onCloseMobile?.();
              }}
              title="New Conversation"
              className="p-2 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-600 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </motion.button>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="md:hidden p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* New Conversation Button */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => {
            onNewChat();
            onCloseMobile?.();
          }}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#6D5DF6] hover:bg-[#5B4AE5] text-xs font-medium text-white shadow-md shadow-violet-500/20 transition-all cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          New Conversation
        </motion.button>

        {/* Conversations History */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-1">
            History
          </div>
          <div className="space-y-1 max-h-32 overflow-y-auto pr-0.5">
            {conversations.map((chat) => {
              const isActive = chat.id === activeChatId;
              return (
                <div
                  key={chat.id}
                  onClick={() => {
                    onSelectChat(chat.id);
                    onCloseMobile?.();
                  }}
                  className={`group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs cursor-pointer transition-colors border ${
                    isActive
                      ? "bg-violet-50 border-violet-200 text-violet-900 font-medium"
                      : "bg-transparent border-transparent hover:bg-slate-100/80 text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MessageSquare
                      className={`w-3.5 h-3.5 shrink-0 ${isActive ? "text-violet-600" : "text-slate-400"}`}
                    />
                    <span className="truncate">{chat.title || "New Conversation"}</span>
                  </div>
                  {conversations.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteChat(chat.id);
                      }}
                      className="sm:opacity-0 sm:group-hover:opacity-100 text-slate-400 hover:text-rose-500 transition-opacity cursor-pointer"
                      title="Delete conversation"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Model Picker */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-1">
            Model (OpenAI • Google • Anthropic)
          </label>
          <ModelPicker models={models} selectedModel={selectedModel} onChange={onModelChange} />
        </div>

        {/* Thinking Level Slider */}
        <div className="p-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-700 font-medium">Thinking Level</span>
            <span className="px-2 py-0.5 rounded-md bg-violet-100 text-violet-700 font-mono text-[10px] font-semibold uppercase">
              {THINKING_LABELS[thinkingLevel] || "Medium"}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={3}
            step={1}
            value={thinkingIdx}
            onChange={(e) => onThinkingChange(THINKING_STEPS[Number(e.target.value)])}
            className="w-full accent-[#6D5DF6] cursor-pointer h-1.5 bg-slate-200 rounded-lg"
          />
          <div className="flex justify-between text-[10px] text-slate-400 font-mono">
            {THINKING_STEPS.map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => onThinkingChange(step)}
                className={`cursor-pointer capitalize ${
                  thinkingLevel === step ? "text-violet-700 font-semibold" : "hover:text-slate-700"
                }`}
              >
                {step}
              </button>
            ))}
          </div>
        </div>

        {/* Tools Calling Lever */}
        <div className="p-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs">
              <Wrench className={`w-3.5 h-3.5 ${useTools ? "text-violet-600" : "text-slate-400"}`} />
              <span className="text-slate-700 font-medium">Tool Calling</span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={useTools}
              onClick={onToggleTools}
              className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer border ${
                useTools
                  ? "bg-[#6D5DF6] border-[#6D5DF6]"
                  : "bg-slate-200 border-slate-300"
              }`}
            >
              <motion.span
                layout
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                className={`absolute top-0.5 w-4.5 h-4.5 rounded-full bg-white shadow-sm ${
                  useTools ? "left-5.5" : "left-0.5"
                }`}
              />
            </button>
          </div>

          <div
            className={`grid grid-cols-2 gap-1.5 text-[11px] transition-opacity ${
              useTools ? "opacity-100" : "opacity-40 pointer-events-none"
            }`}
          >
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-violet-50 border border-violet-200/70 text-violet-700">
              <FileSearch className="w-3 h-3 shrink-0" />
              <span className="truncate">search</span>
            </div>
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200/70 text-amber-700">
              <Calculator className="w-3 h-3 shrink-0" />
              <span className="truncate">calculator</span>
            </div>
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-indigo-50 border border-indigo-200/70 text-indigo-700">
              <FileText className="w-3 h-3 shrink-0" />
              <span className="truncate">read_page</span>
            </div>
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200/70 text-emerald-700">
              <Brain className="w-3 h-3 shrink-0" />
              <span className="truncate">memory</span>
            </div>
          </div>
        </div>

        {/* Knowledge Base + Upload PDF */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Knowledge Base ({status?.chunk_count || 0} ch)
            </span>
            <button
              type="button"
              onClick={onReloadIndex}
              disabled={reloading}
              title="Reload index"
              className="text-slate-400 hover:text-violet-600 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${reloading ? "animate-spin" : ""}`} />
            </button>
          </div>

          {!status?.api_key_configured && status !== null && (
            <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Set OPENROUTER_API_KEY in backend/.env</span>
            </div>
          )}

          <div className="space-y-1 max-h-28 overflow-y-auto">
            {lectures.map((lec) => (
              <div
                key={lec.name}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200/60 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {lec.indexed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  ) : (
                    <BookOpen className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  )}
                  <span className="text-slate-700 truncate">{lec.name}</span>
                </div>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                  {lec.indexed ? `${lec.chunks} ch` : `${lec.size_kb} KB`}
                </span>
              </div>
            ))}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            className="hidden"
          />

          <motion.button
            type="button"
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            disabled={uploadingPdf}
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-dashed border-violet-300 bg-violet-50/60 hover:bg-violet-50 text-xs font-medium text-violet-700 transition-colors cursor-pointer disabled:opacity-60"
          >
            {uploadingPdf ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Parsing & Indexing...
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5" />
                Upload PDF to Vector DB
              </>
            )}
          </motion.button>

          {uploadMessage && (
            <div className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
              {uploadMessage}
            </div>
          )}
        </div>
      </div>

      {/* Personalization & Memory Trigger */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => {
          onOpenPersonalization();
          onCloseMobile?.();
        }}
        className="mt-4 w-full flex items-center justify-between py-2.5 px-3 rounded-xl border border-slate-200/80 bg-white hover:bg-violet-50 hover:border-violet-200 text-xs font-medium text-slate-700 transition-colors cursor-pointer shadow-xs"
      >
        <span className="flex items-center gap-2">
          <Brain className="w-4 h-4 text-violet-600" />
          Personalization & Memory
        </span>
        <span className="px-1.5 py-0.5 rounded-md bg-violet-100 text-violet-700 font-mono text-[10px]">
          {memoryCount}
        </span>
      </motion.button>
    </div>
  );
}

export default function Sidebar({ mobileOpen, onCloseMobile, ...props }) {
  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="w-76 shrink-0 border-r border-slate-200/80 hidden md:block">
        <SidebarInner {...props} />
      </aside>

      {/* Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs z-40 md:hidden"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="fixed left-0 top-0 bottom-0 w-[85vw] max-w-xs z-50 md:hidden shadow-2xl border-r border-slate-200"
            >
              <SidebarInner {...props} onCloseMobile={onCloseMobile} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
