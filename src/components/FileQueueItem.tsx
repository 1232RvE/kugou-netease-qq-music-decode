import React from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Disc3,
  FolderOpen,
  Loader2,
  Trash2,
} from "lucide-react";
import {
  FileItem,
  formatBytes,
  formatDuration,
  PLATFORM_META,
  SPRING_BOUNCY,
  SPRING_FLUID,
  SPRING_SNAPPY,
} from "../lib/springs";

interface FileQueueItemProps {
  item: FileItem;
  onRemove: (id: string) => void;
  onReveal: (outputPath: string) => void;
}

export const FileQueueItem: React.FC<FileQueueItemProps> = ({
  item,
  onRemove,
  onReveal,
}) => {
  const meta = PLATFORM_META[item.platform];

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  const displayTitle = item.title || item.fileName;
  const subText = item.artist
    ? `${item.artist}${item.album ? ` · ${item.album}` : ""}`
    : item.path;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: -24, scale: 0.94 }}
      transition={SPRING_FLUID}
      onMouseMove={handleMouseMove}
      className="liquid-glass-card liquid-sheen group relative overflow-hidden rounded-2xl px-4 py-3"
    >
      {/* Liquid fill progress bar at bottom edge during/after conversion */}
      {(item.status === "converting" || item.status === "done") && (
        <motion.div
          initial={{ width: "0%" }}
          animate={{ width: `${item.progress}%` }}
          transition={SPRING_FLUID}
          className={`pointer-events-none absolute bottom-0 left-0 h-[3px] ${
            item.status === "done"
              ? "bg-emerald-400/90"
              : "liquid-progress-wave"
          }`}
        />
      )}

      <div className="flex items-center gap-3.5">
        {/* Album Cover or Stylized Glass Disc */}
        <div
          className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/20"
          style={{
            background: meta.badgeBg,
            boxShadow: `0 4px 16px ${meta.glow}`,
          }}
        >
          {item.coverDataUrl ? (
            <motion.img
              initial={{ scale: 1.15, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRING_BOUNCY}
              src={item.coverDataUrl}
              alt={displayTitle}
              className="h-full w-full object-cover"
            />
          ) : (
            <Disc3
              className={`h-5.5 w-5.5 ${
                item.status === "converting" ? "animate-spin" : ""
              }`}
              style={{ color: meta.badgeText }}
            />
          )}
        </div>

        {/* Song Info */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wider"
              style={{
                background: meta.badgeBg,
                color: meta.badgeText,
                border: `1px solid ${meta.badgeBorder}`,
              }}
            >
              {meta.shortName}
            </span>

            <p className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">
              {displayTitle}
            </p>
          </div>

          <div className="mt-1 flex items-center gap-2 text-[11.5px] text-[var(--text-secondary)]">
            <span className="truncate max-w-[380px]">{subText}</span>
            <span className="opacity-35">·</span>
            <span className="shrink-0 tabular-nums">
              {formatBytes(item.sizeBytes)}
            </span>
          </div>

          {item.status === "error" && item.error && (
            <p className="mt-1 truncate text-[11px] text-rose-400">
              {item.error}
            </p>
          )}
        </div>

        {/* Format Transform Pill */}
        <div className="hidden md:flex items-center gap-1.5 liquid-glass-pill rounded-full px-2.5 py-1 text-[11px] font-medium uppercase">
          <span className="text-[var(--text-secondary)]">{item.ext}</span>
          <ArrowRight className="h-3 w-3 text-[var(--text-muted)]" />
          <span
            className={
              item.outputFormat
                ? "text-emerald-400 font-semibold"
                : "text-cyan-300"
            }
          >
            {item.outputFormat
              ? item.outputFormat
              : item.ext.includes("flac")
              ? "FLAC"
              : "AUTO"}
          </span>
        </div>

        {/* Status & Actions */}
        <div className="flex shrink-0 items-center gap-2">
          {item.status === "queued" && (
            <span className="liquid-glass-pill rounded-full px-2.5 py-1 text-[11px] text-[var(--text-secondary)]">
              等待解锁
            </span>
          )}

          {item.status === "converting" && (
            <div className="flex items-center gap-1.5 rounded-full bg-cyan-500/15 border border-cyan-400/35 px-2.5 py-1 text-[11px] font-medium text-cyan-300 tabular-nums">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{Math.round(item.progress)}%</span>
            </div>
          )}

          {item.status === "done" && (
            <motion.div
              initial={{ scale: 0.75, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRING_BOUNCY}
              className="flex items-center gap-1.5"
            >
              <div className="flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-1 text-[11px] font-medium text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  完成{" "}
                  {item.durationMs !== undefined
                    ? `(${formatDuration(item.durationMs)})`
                    : ""}
                </span>
              </div>

              {item.outputPath && (
                <motion.button
                  type="button"
                  onClick={() => onReveal(item.outputPath!)}
                  whileHover={{ scale: 1.07 }}
                  whileTap={{ scale: 0.92 }}
                  transition={SPRING_SNAPPY}
                  title="在资源管理器中定位文件"
                  className="liquid-glass-pill flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-white/20 cursor-pointer"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-cyan-300" />
                  <span>打开位置</span>
                </motion.button>
              )}
            </motion.div>
          )}

          {item.status === "error" && (
            <motion.div
              initial={{ scale: 0.75, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRING_BOUNCY}
              className="flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-400/35 px-2.5 py-1 text-[11px] font-medium text-rose-400"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>失败</span>
            </motion.div>
          )}

          {item.status !== "converting" && (
            <motion.button
              type="button"
              onClick={() => onRemove(item.id)}
              whileHover={{ scale: 1.12 }}
              whileTap={{ scale: 0.88 }}
              transition={SPRING_SNAPPY}
              title="从队列移除"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] opacity-70 transition-opacity hover:bg-rose-500/20 hover:text-rose-400 group-hover:opacity-100 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </motion.button>
          )}
        </div>
      </div>
    </motion.div>
  );
};
