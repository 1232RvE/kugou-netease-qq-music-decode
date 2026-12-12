import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { SPRING_BOUNCY } from "../lib/springs";

export interface ToastMessage {
  id: number;
  kind: "success" | "error" | "info";
  text: string;
}

interface GlassToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const GlassToast: React.FC<GlassToastProps> = ({ toast, onDismiss }) => {
  return (
    <div className="pointer-events-none fixed right-6 top-16 z-50 flex flex-col items-end gap-2">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -16, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.92 }}
            transition={SPRING_BOUNCY}
            className="pointer-events-auto liquid-glass-card flex items-center gap-2.5 rounded-2xl px-4 py-2.5 shadow-2xl"
          >
            {toast.kind === "success" && (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            )}
            {toast.kind === "error" && (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            )}
            {toast.kind === "info" && (
              <Info className="h-4 w-4 shrink-0 text-cyan-400" />
            )}
            <span className="text-[12.5px] font-medium text-[var(--text-primary)]">
              {toast.text}
            </span>
            <button
              type="button"
              onClick={onDismiss}
              className="ml-1 rounded-full p-0.5 text-[var(--text-muted)] hover:bg-white/10 hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
