import React from "react";
import { motion } from "framer-motion";
import {
  Eraser,
  FolderCog,
  Loader2,
  Play,
  Sparkles,
  Trash,
} from "lucide-react";
import { SPRING_BOUNCY, SPRING_FLUID, SPRING_SNAPPY } from "../lib/springs";

interface ActionDockProps {
  outputMode: "source" | "custom";
  customOutputDir: string;
  overwrite: boolean;
  isConverting: boolean;
  totalCount: number;
  pendingCount: number;
  doneCount: number;
  onChangeOutputMode: (mode: "source" | "custom") => void;
  onPickOutputDir: () => void;
  onToggleOverwrite: () => void;
  onClearDone: () => void;
  onClearAll: () => void;
  onStartConvert: () => void;
}

export const ActionDock: React.FC<ActionDockProps> = ({
  outputMode,
  customOutputDir,
  overwrite,
  isConverting,
  totalCount,
  pendingCount,
  doneCount,
  onChangeOutputMode,
  onPickOutputDir,
  onToggleOverwrite,
  onClearDone,
  onClearAll,
  onStartConvert,
}) => {
  const canStart = !isConverting && pendingCount > 0;

  return (
    <footer className="relative z-20 mx-5 mb-4">
      <div className="liquid-glass-card flex flex-wrap items-center justify-between gap-3 rounded-[20px] px-4 py-2.5">
        {/* Left: Output Dir & Overwrite Toggle */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Output mode segmented control */}
          <div className="liquid-glass-pill relative flex items-center rounded-xl p-1 text-[11.5px]">
            <button
              type="button"
              onClick={() => onChangeOutputMode("source")}
              className="relative rounded-lg px-2.5 py-1 font-medium cursor-pointer"
              style={{
                color:
                  outputMode === "source"
                    ? "var(--text-primary)"
                    : "var(--text-secondary)",
              }}
            >
              {outputMode === "source" && (
                <motion.div
                  layoutId="output-mode-pill"
                  transition={SPRING_FLUID}
                  className="absolute inset-0 rounded-lg border border-white/25"
                  style={{ background: "var(--glass-pill-active)" }}
                />
              )}
              <span className="relative z-10">原目录输出</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onChangeOutputMode("custom");
                if (!customOutputDir) onPickOutputDir();
              }}
              className="relative rounded-lg px-2.5 py-1 font-medium cursor-pointer"
              style={{
                color:
                  outputMode === "custom"
                    ? "var(--text-primary)"
                    : "var(--text-secondary)",
              }}
            >
              {outputMode === "custom" && (
                <motion.div
                  layoutId="output-mode-pill"
                  transition={SPRING_FLUID}
                  className="absolute inset-0 rounded-lg border border-white/25"
                  style={{ background: "var(--glass-pill-active)" }}
                />
              )}
              <span className="relative z-10">自定义目录</span>
            </button>
          </div>

          {outputMode === "custom" && (
            <motion.button
              initial={{ opacity: 0, x: -8, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              transition={SPRING_BOUNCY}
              type="button"
              onClick={onPickOutputDir}
              title={customOutputDir || "点击选择输出文件夹"}
              className="liquid-glass-pill flex max-w-[190px] items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11.5px] text-[var(--text-primary)] hover:bg-white/15 cursor-pointer"
            >
              <FolderCog className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
              <span className="truncate">
                {customOutputDir || "选择输出目录..."}
              </span>
            </motion.button>
          )}

          {/* Overwrite Spring Switch */}
          <button
            type="button"
            onClick={onToggleOverwrite}
            className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <div
              className={`relative flex h-5 w-9 items-center rounded-full border p-0.5 transition-colors ${
                overwrite
                  ? "border-cyan-300/60 bg-cyan-500/45 justify-end"
                  : "border-white/20 bg-white/10 justify-start"
              }`}
            >
              <motion.div
                layout
                transition={SPRING_BOUNCY}
                className="h-3.5 w-3.5 rounded-full bg-white shadow-sm"
              />
            </div>
            <span>覆盖同名文件</span>
          </button>
        </div>

        {/* Right: Queue Cleanup & Primary Liquid CTA */}
        <div className="flex items-center gap-2">
          {doneCount > 0 && !isConverting && (
            <motion.button
              type="button"
              onClick={onClearDone}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.93 }}
              transition={SPRING_SNAPPY}
              className="liquid-glass-pill flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Eraser className="h-3.5 w-3.5" />
              <span>清除已完成</span>
            </motion.button>
          )}

          {totalCount > 0 && !isConverting && (
            <motion.button
              type="button"
              onClick={onClearAll}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.93 }}
              transition={SPRING_SNAPPY}
              className="liquid-glass-pill flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12px] text-[var(--text-secondary)] hover:text-rose-400 cursor-pointer"
            >
              <Trash className="h-3.5 w-3.5" />
              <span>清空</span>
            </motion.button>
          )}

          <motion.button
            type="button"
            disabled={!canStart}
            onClick={onStartConvert}
            whileHover={canStart ? { scale: 1.04, y: -1 } : undefined}
            whileTap={canStart ? { scale: 0.94 } : undefined}
            transition={SPRING_BOUNCY}
            className={`relative flex items-center gap-2 overflow-hidden rounded-2xl border px-5 py-2 text-[13px] font-semibold tracking-wide transition-opacity ${
              canStart
                ? "border-white/40 text-white shadow-lg cursor-pointer opacity-100"
                : "border-white/15 text-white/60 cursor-not-allowed opacity-55"
            }`}
            style={{
              background:
                "linear-gradient(135deg, rgba(14,165,233,0.92), rgba(129,140,248,0.94) 55%, rgba(236,72,153,0.9))",
              boxShadow: canStart
                ? "0 10px 28px rgba(99, 102, 241, 0.38), inset 0 1px 0 rgba(255,255,255,0.6)"
                : "none",
            }}
          >
            {isConverting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>正在极速解锁...</span>
              </>
            ) : pendingCount > 0 ? (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>开始解锁转换 ({pendingCount})</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>等待导入音频</span>
              </>
            )}
          </motion.button>
        </div>
      </div>
    </footer>
  );
};
