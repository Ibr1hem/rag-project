import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Check } from "lucide-react";

const PROVIDER_BADGE = {
  Google: "bg-violet-50 text-violet-700 border-violet-200",
  OpenAI: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Anthropic: "bg-amber-50 text-amber-700 border-amber-200",
};

function getProvider(model) {
  if (model?.provider) return model.provider;
  const prefix = (model?.id || "").split("/")[0].toLowerCase();
  if (prefix === "google") return "Google";
  if (prefix === "openai") return "OpenAI";
  if (prefix === "anthropic") return "Anthropic";
  return "Other";
}

export default function ModelPicker({ models, selectedModel, onChange }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const current = models.find((m) => m.id === selectedModel);
  const currentProvider = getProvider(current || { id: selectedModel });
  const providers = ["Google", "OpenAI", "Anthropic", "Other"];

  return (
    <div ref={containerRef} className="space-y-1.5">
      <motion.button
        type="button"
        whileTap={{ scale: 0.985 }}
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white hover:border-violet-300 px-3 py-2 text-xs text-slate-800 transition-colors cursor-pointer shadow-xs"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border shrink-0 ${
              PROVIDER_BADGE[currentProvider] || "bg-slate-100 text-slate-600 border-slate-200"
            }`}
          >
            {currentProvider}
          </span>
          <span className="truncate font-medium">{current?.name || selectedModel}</span>
        </div>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.18 }}>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </motion.span>
      </motion.button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="rounded-2xl border border-slate-200/90 bg-white shadow-lg overflow-hidden"
          >
            <div className="max-h-64 overflow-y-auto p-1.5 space-y-2">
              {models.length === 0 ? (
                <div className="p-3 text-center text-xs text-slate-400">No models loaded</div>
              ) : (
                providers.map((provider) => {
                  const group = models.filter((m) => getProvider(m) === provider);
                  if (group.length === 0) return null;
                  return (
                    <div key={provider} className="space-y-0.5">
                      <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {provider}
                      </div>
                      {group.map((m) => {
                        const isSelected = m.id === selectedModel;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              onChange(m.id);
                              setOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left transition-colors cursor-pointer ${
                              isSelected
                                ? "bg-violet-50 text-violet-900"
                                : "hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-medium truncate">{m.name || m.id}</div>
                              <div className="text-[10px] font-mono text-slate-400 truncate">
                                {m.id}
                              </div>
                            </div>
                            {isSelected && <Check className="w-3.5 h-3.5 text-violet-600 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
