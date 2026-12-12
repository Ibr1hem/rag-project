import React from "react";
import { motion } from "framer-motion";

export default function OrbAvatar({ size = "sm", animated = false }) {
  const dims =
    size === "lg"
      ? "w-28 h-28 sm:w-32 sm:h-32"
      : size === "md"
      ? "w-11 h-11"
      : "w-8 h-8";

  const eyeSize =
    size === "lg"
      ? "w-4 h-5"
      : size === "md"
      ? "w-1.5 h-2"
      : "w-1 h-1.5";

  const eyeGap = size === "lg" ? "gap-4" : "gap-1.5";

  return (
    <motion.div
      animate={
        animated
          ? { y: [0, -6, 0], scale: [1, 1.02, 1] }
          : undefined
      }
      transition={
        animated
          ? { duration: 3.4, repeat: Infinity, ease: "easeInOut" }
          : undefined
      }
      className={`relative rounded-full shrink-0 flex items-center justify-center shadow-lg ${dims}`}
      style={{
        background:
          "radial-gradient(circle at 28% 25%, #F9C6D7 0%, #D957A8 34%, #7A5AF8 70%, #5245E5 100%)",
        boxShadow:
          size === "lg"
            ? "0 22px 45px -10px rgba(122, 90, 248, 0.42), inset 0 -10px 24px rgba(255, 168, 120, 0.45)"
            : "0 6px 16px -4px rgba(122, 90, 248, 0.35), inset 0 -3px 8px rgba(255, 168, 120, 0.4)",
      }}
    >
      {/* Subtle warm bottom-left glow */}
      <div
        className="absolute inset-0 rounded-full opacity-70 pointer-events-none"
        style={{
          background:
            "radial-gradient(circle at 25% 82%, rgba(255, 164, 118, 0.75) 0%, transparent 52%)",
        }}
      />

      {/* Glowing eyes */}
      <div className={`relative z-10 flex items-center ${eyeGap} -mt-0.5`}>
        <motion.span
          animate={animated ? { scaleY: [1, 0.15, 1] } : undefined}
          transition={
            animated
              ? { duration: 4, repeat: Infinity, times: [0, 0.04, 0.08], repeatDelay: 2 }
              : undefined
          }
          className={`block bg-white rounded-full shadow-[0_0_8px_rgba(255,255,255,0.95)] ${eyeSize}`}
          style={{ clipPath: "polygon(50% 0%, 100% 100%, 72% 85%, 28% 85%, 0% 100%)" }}
        />
        <motion.span
          animate={animated ? { scaleY: [1, 0.15, 1] } : undefined}
          transition={
            animated
              ? { duration: 4, repeat: Infinity, times: [0, 0.04, 0.08], repeatDelay: 2 }
              : undefined
          }
          className={`block bg-white rounded-full shadow-[0_0_8px_rgba(255,255,255,0.95)] ${eyeSize}`}
          style={{ clipPath: "polygon(50% 0%, 100% 100%, 72% 85%, 28% 85%, 0% 100%)" }}
        />
      </div>
    </motion.div>
  );
}
