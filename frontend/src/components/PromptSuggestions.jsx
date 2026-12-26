import React from "react";
import { motion } from "framer-motion";
import { Calculator, Cpu, Gauge, Activity } from "lucide-react";
import OrbAvatar from "./OrbAvatar";

const SUGGESTIONS = [
  {
    icon: Calculator,
    iconBg: "bg-amber-100 text-amber-600",
    title: "Solve a Problem",
    prompt: "Pick a practice problem on measurement errors from my lectures, solve it step by step and check it with the calculator.",
    tag: "Error Math",
  },
  {
    icon: Gauge,
    iconBg: "bg-violet-100 text-violet-600",
    title: "Multirange Voltmeter",
    prompt: "Explain how series multiplier resistors give a voltmeter several ranges.",
    tag: "DC Meters",
  },
  {
    icon: Activity,
    iconBg: "bg-rose-100 text-rose-600",
    title: "Rectifier AC Meter",
    prompt: "Why does a half-wave rectifier voltmeter use a shunt resistor and a second diode?",
    tag: "AC Circuits",
  },
  {
    icon: Cpu,
    iconBg: "bg-indigo-100 text-indigo-600",
    title: "Ayrton Shunt Ranges",
    prompt: "Show how to calculate the ranges of an ammeter with an Ayrton shunt.",
    tag: "Calculator",
  },
];

export default function PromptSuggestions({ onSelect, userName }) {
  return (
    <div className="max-w-2xl mx-auto w-full px-2 sm:px-4 py-4 sm:py-8 flex flex-col items-center">
      {/* Hero with Floating Orb */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="text-center mb-7 flex flex-col items-center"
      >
        <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight mb-5">
          {userName ? (
            <>
              Hi, <span className="text-[#6D5DF6]">{userName}</span>!
              <br />
              How may I help today?
            </>
          ) : (
            <>
              Your <span className="text-[#6D5DF6]">Smart Assistant</span>
              <br />
              for Instrumentation
            </>
          )}
        </h1>

        <div className="relative my-1">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 320, damping: 20 }}
            className="absolute -top-3 -left-14 z-20 px-3 py-1 rounded-full bg-white border border-slate-200/80 shadow-md text-xs font-medium text-slate-700"
          >
            Hello!
          </motion.div>
          <OrbAvatar size="lg" animated />
        </div>

        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto mt-5">
          Search your lecture PDFs, solve formulas with the built-in calculator, or upload new PDFs from the menu.
        </p>
      </motion.div>

      {/* Suggestion Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 w-full">
        {SUGGESTIONS.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.button
              key={item.title}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.06 * idx, duration: 0.32 }}
              whileHover={{ y: -2, boxShadow: "0 10px 25px -8px rgba(109, 93, 246, 0.18)" }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onSelect(item.prompt)}
              className="group text-left p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 bg-white hover:border-violet-300 transition-all cursor-pointer shadow-xs"
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`p-2 rounded-xl ${item.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-medium text-slate-400 group-hover:text-violet-600 transition-colors hidden sm:inline">
                  {item.tag}
                </span>
              </div>
              <div className="text-xs sm:text-sm font-semibold text-slate-900 mb-0.5">{item.title}</div>
              <div className="text-[11px] sm:text-xs text-slate-500 line-clamp-2">{item.prompt}</div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
