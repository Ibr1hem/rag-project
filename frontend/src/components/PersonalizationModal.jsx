import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Brain, Sparkles, Plus, Trash2, Check } from "lucide-react";

const STYLES = [
  { id: "step-by-step", label: "Step-by-Step", desc: "Full derivations & math" },
  { id: "concise", label: "Concise", desc: "Direct & key formulas" },
  { id: "exam-prep", label: "Exam Prep", desc: "Pitfalls & verification" },
];

export default function PersonalizationModal({ open, onClose, profile, onSave }) {
  const [form, setForm] = useState(profile);
  const [newMemory, setNewMemory] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (profile) setForm(profile);
  }, [profile, open]);

  const handleAddMemory = () => {
    const trimmed = newMemory.trim();
    if (!trimmed) return;
    if (!form.memories.includes(trimmed)) {
      setForm((prev) => ({ ...prev, memories: [...prev.memories, trimmed] }));
    }
    setNewMemory("");
  };

  const handleRemoveMemory = (idx) => {
    setForm((prev) => ({
      ...prev,
      memories: prev.memories.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
      setSavedToast(true);
      setTimeout(() => {
        setSavedToast(false);
        onClose();
      }, 650);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs z-40"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
          >
            <form
              onSubmit={handleSubmit}
              className="pointer-events-auto w-full max-w-lg rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-violet-50 border border-violet-200 text-violet-600">
                    <Brain className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">Personalization & Memory</h2>
                    <p className="text-[11px] text-slate-500">
                      Persists across all new conversations
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Your Name</label>
                    <input
                      type="text"
                      value={form?.name || ""}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="e.g. Jasmin"
                      className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-violet-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Role / Focus</label>
                    <input
                      type="text"
                      value={form?.role || ""}
                      onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                      placeholder="Electrical Engineering Student"
                      className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-violet-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1.5">
                    Explanation Style
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {STYLES.map((s) => {
                      const active = form?.style === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, style: s.id }))}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? "border-violet-400 bg-violet-50 text-violet-900"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          <div className="text-xs font-semibold">{s.label}</div>
                          <div className="text-[10px] opacity-75 mt-0.5 leading-tight">{s.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Custom Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={form?.custom_instructions || ""}
                    onChange={(e) => setForm((p) => ({ ...p, custom_instructions: e.target.value }))}
                    placeholder="e.g. Always highlight final answers and use SI units..."
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-violet-400 resize-none"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-violet-500" />
                      Saved Memories ({form?.memories?.length || 0})
                    </label>
                    <span className="text-[10px] text-slate-400">Auto-updated by AI or added below</span>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newMemory}
                      onChange={(e) => setNewMemory(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddMemory();
                        }
                      }}
                      placeholder="Add a memory (e.g. Midterm is next Tuesday)..."
                      className="flex-1 rounded-xl bg-slate-50 border border-slate-200 px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-violet-400"
                    />
                    <button
                      type="button"
                      onClick={handleAddMemory}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {(form?.memories || []).length === 0 ? (
                      <div className="text-[11px] text-slate-400 italic py-1">
                        No memories saved yet. Tell the AI "remember that..." in any chat!
                      </div>
                    ) : (
                      form.memories.map((mem, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200/70 text-xs text-slate-700"
                        >
                          <span className="truncate">{mem}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveMemory(idx)}
                            className="text-slate-400 hover:text-rose-500 shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/60 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 rounded-xl text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#6D5DF6] hover:bg-[#5B4AE5] text-xs font-medium text-white shadow-md shadow-violet-500/25 cursor-pointer"
                >
                  {savedToast ? <Check className="w-3.5 h-3.5" /> : null}
                  {savedToast ? "Saved!" : saving ? "Saving..." : "Save Preferences"}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
