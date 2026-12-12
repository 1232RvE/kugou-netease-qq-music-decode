import React from "react";
import { motion } from "framer-motion";
import {
  FileAudio2,
  FolderPlus,
  Music2,
  Plus,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import {
  PLATFORM_META,
  SPRING_BOUNCY,
  SPRING_FLUID,
  SPRING_SNAPPY,
} from "../lib/springs";

interface DropZoneProps {
  hasFiles: boolean;
  isDraggingOver: boolean;
  onPickFiles: () => void;
  onPickFolder: () => void;
}

export const DropZone: React.FC<DropZoneProps> = ({
  hasFiles,
  isDraggingOver,
  onPickFiles,
  onPickFolder,
}) => {
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  if (hasFiles) {
    return (
      <motion.div
        layout
        transition={SPRING_FLUID}
        onMouseMove={handleMouseMove}
        animate={{
          scale: isDraggingOver ? 1.015 : 1,
          borderColor: isDraggingOver
            ? "rgba(56, 189, 248, 0.8)"
            : "var(--glass-card-border)",
        }}
        className="liquid-glass-card liquid-sheen mx-5 mb-3 flex items-center justify-between gap-4 rounded-2xl px-4 py-2.5"
      >
        <div className="flex items-center gap-3">
          <motion.div
            animate={
              isDraggingOver
                ? { scale: [1, 1.15, 1], rotate: [0, 8, -8, 0] }
                : { scale: 1, rotate: 0 }
            }
            transition={SPRING_BOUNCY}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-300"
          >
            <UploadCloud className="h-4.5 w-4.5" />
          </motion.div>
          <div>
            <p className="text-[13px] font-medium text-[var(--text-primary)]">
              {isDraggingOver
                ? "松开即可批量加入解码队列"
                : "继续拖入加密音频文件或文件夹"}
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              自动识别 .qmc0 / .qmc3 / .qmcflac / .kgm / .vpr / .ncm 并保留元数据
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            onClick={onPickFiles}
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.95 }}
            transition={SPRING_SNAPPY}
            className="liquid-glass-pill flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-white/15 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-cyan-300" />
            <span>添加文件</span>
          </motion.button>

          <motion.button
            type="button"
            onClick={onPickFolder}
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.95 }}
            transition={SPRING_SNAPPY}
            className="liquid-glass-pill flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-white/15 cursor-pointer"
          >
            <FolderPlus className="h-3.5 w-3.5 text-indigo-300" />
            <span>扫描文件夹</span>
          </motion.button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      layout
      transition={SPRING_FLUID}
      onMouseMove={handleMouseMove}
      animate={{
        scale: isDraggingOver ? 1.02 : 1,
      }}
      className="liquid-glass-card liquid-sheen relative mx-5 mb-4 flex flex-1 flex-col items-center justify-center overflow-hidden rounded-[24px] px-6 py-10 text-center"
      style={{
        borderColor: isDraggingOver
          ? "rgba(56, 189, 248, 0.85)"
          : "var(--glass-card-border)",
        boxShadow: isDraggingOver
          ? "0 0 48px rgba(56, 189, 248, 0.25), inset 0 1px 0 rgba(255,255,255,0.45)"
          : undefined,
      }}
    >
      {/* Subtle animated concentric glass rings */}
      <motion.div
        animate={{
          scale: isDraggingOver ? [1, 1.12, 1] : [1, 1.04, 1],
          opacity: isDraggingOver ? [0.45, 0.75, 0.45] : [0.22, 0.35, 0.22],
        }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute h-72 w-72 rounded-full border border-cyan-300/25"
      />
      <motion.div
        animate={{
          scale: isDraggingOver ? [1.08, 1.22, 1.08] : [1.05, 1.12, 1.05],
          opacity: isDraggingOver ? [0.3, 0.6, 0.3] : [0.12, 0.22, 0.12],
        }}
        transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute h-[24rem] w-[24rem] rounded-full border border-indigo-300/20"
      />

      {/* Central floating liquid crystal icon */}
      <motion.div
        animate={{
          y: isDraggingOver ? -8 : [0, -6, 0],
          scale: isDraggingOver ? 1.12 : 1,
        }}
        transition={
          isDraggingOver
            ? SPRING_BOUNCY
            : { duration: 4, repeat: Infinity, ease: "easeInOut" }
        }
        className="relative mb-5 flex h-20 w-20 items-center justify-center rounded-[26px] border border-white/35 shadow-2xl"
        style={{
          background:
            "linear-gradient(145deg, rgba(34,211,238,0.28), rgba(129,140,248,0.30) 55%, rgba(244,114,182,0.26))",
          boxShadow:
            "0 16px 36px rgba(56, 189, 248, 0.22), inset 0 1.5px 1px rgba(255,255,255,0.6)",
        }}
      >
        <Music2 className="h-9 w-9 text-white drop-shadow-md" />
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 16, repeat: Infinity, ease: "linear" }}
          className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border border-white/40 bg-white/15 backdrop-blur-md"
        >
          <Sparkles className="h-3.5 w-3.5 text-cyan-200" />
        </motion.div>
      </motion.div>

      <h2 className="text-[20px] font-semibold tracking-wide text-[var(--text-primary)]">
        {isDraggingOver
          ? "松开鼠标，立即导入音频队列"
          : "拖入 QQ音乐 / 酷狗 / 网易云 加密音频"}
      </h2>
      <p className="mt-2 max-w-lg text-[13px] leading-relaxed text-[var(--text-secondary)]">
        全格式纯本地 Rust 高速无损解密，无需联网、不上传文件，自动还原 MP3 / FLAC 原生音质与专辑封面元数据
      </p>

      {/* Format crystal pills */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {(["qmc", "kgm", "ncm"] as const).map((plat, idx) => {
          const meta = PLATFORM_META[plat];
          return (
            <motion.div
              key={plat}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING_BOUNCY, delay: idx * 0.06 }}
              whileHover={{ y: -2, scale: 1.04 }}
              className="flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11.5px] font-medium backdrop-blur-md"
              style={{
                background: meta.badgeBg,
                color: meta.badgeText,
                border: `1px solid ${meta.badgeBorder}`,
              }}
            >
              <span className="font-semibold">{meta.shortName}</span>
              <span className="opacity-75">{meta.extsLabel}</span>
            </motion.div>
          );
        })}
      </div>

      {/* Action Buttons */}
      <div className="mt-7 flex items-center gap-3.5">
        <motion.button
          type="button"
          onClick={onPickFiles}
          whileHover={{ scale: 1.05, y: -2 }}
          whileTap={{ scale: 0.94 }}
          transition={SPRING_BOUNCY}
          className="flex items-center gap-2 rounded-2xl border border-white/35 px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-lg cursor-pointer"
          style={{
            background:
              "linear-gradient(135deg, rgba(14,165,233,0.92), rgba(99,102,241,0.92))",
            boxShadow:
              "0 10px 26px rgba(56, 189, 248, 0.34), inset 0 1px 0 rgba(255,255,255,0.55)",
          }}
        >
          <FileAudio2 className="h-4 w-4" />
          <span>选择音乐文件</span>
        </motion.button>

        <motion.button
          type="button"
          onClick={onPickFolder}
          whileHover={{ scale: 1.05, y: -2 }}
          whileTap={{ scale: 0.94 }}
          transition={SPRING_BOUNCY}
          className="liquid-glass-pill flex items-center gap-2 rounded-2xl px-5 py-2.5 text-[13.5px] font-medium text-[var(--text-primary)] hover:bg-white/15 cursor-pointer"
        >
          <FolderPlus className="h-4 w-4 text-cyan-300" />
          <span>扫描整个文件夹</span>
        </motion.button>
      </div>
    </motion.div>
  );
};
