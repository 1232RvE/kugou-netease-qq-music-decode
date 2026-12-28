import React, { type CSSProperties } from "react";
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
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassCard,
} from "@/components/liquid-glass";
import { PLATFORM_META, SPRING_BOUNCY, SPRING_FLUID } from "../lib/springs";

interface DropZoneProps {
  hasFiles: boolean;
  isDraggingOver: boolean;
  onPickFiles: () => void;
  onPickFolder: () => void;
}

const MARQUEE_COLORS = [
  "#0ea5e9",
  "#6366f1",
  "#ec4899",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
];

const FADE_MASK = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 1" preserveAspectRatio="none"><linearGradient id="f"><stop offset="0" stop-opacity="0"/><stop offset=".12"/><stop offset=".88"/><stop offset="1" stop-opacity="0"/></linearGradient><rect width="100" height="1" fill="url(#f)"/></svg>'
)}")`;

const fadeStyle: CSSProperties = {
  maskImage: FADE_MASK,
  WebkitMaskImage: FADE_MASK,
  maskSize: "100% 100%",
  WebkitMaskSize: "100% 100%",
  maskRepeat: "no-repeat",
  WebkitMaskRepeat: "no-repeat",
};

function MarqueeRow({
  shift,
  seconds,
  reverse = false,
}: {
  shift: number;
  seconds: number;
  reverse?: boolean;
}) {
  const pills = [...MARQUEE_COLORS, ...MARQUEE_COLORS].map(
    (_, i) => MARQUEE_COLORS[(i + shift) % MARQUEE_COLORS.length]
  );
  return (
    <div
      data-glass-marquee
      className="flex w-max"
      style={
        {
          "--glass-marquee-duration": `${seconds}s`,
          animationDirection: reverse ? "reverse" : undefined,
        } as CSSProperties
      }
    >
      {[0, 1].map((half) => (
        <div key={half} className="flex gap-3 pr-3">
          {pills.map((color, i) => (
            <span
              key={i}
              className="h-11 w-24 shrink-0 rounded-full opacity-80"
              style={{ background: color }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export const DropZone: React.FC<DropZoneProps> = ({
  hasFiles,
  isDraggingOver,
  onPickFiles,
  onPickFolder,
}) => {
  if (hasFiles) {
    return (
      <motion.div
        layout
        transition={SPRING_FLUID}
        animate={{
          scale: isDraggingOver ? 1.01 : 1,
          borderColor: isDraggingOver
            ? "rgba(56, 189, 248, 0.85)"
            : "var(--panel-border)",
        }}
        className="glass-panel mx-5 mb-3 flex items-center justify-between gap-4 rounded-2xl px-4 py-2.5"
      >
        <div className="flex items-center gap-3">
          <motion.div
            animate={
              isDraggingOver
                ? { scale: [1, 1.14, 1], rotate: [0, 8, -8, 0] }
                : { scale: 1, rotate: 0 }
            }
            transition={SPRING_BOUNCY}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/35 bg-sky-500/15 text-sky-400"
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

        <GlassButtonGroup size="md" aria-label="添加音频">
          <GlassButtonGroupItem onClick={onPickFiles}>
            <Plus className="mr-1 h-4 w-4 text-sky-400" />
            添加文件
          </GlassButtonGroupItem>
          <GlassButtonGroupItem onClick={onPickFolder}>
            <FolderPlus className="mr-1 h-4 w-4 text-indigo-400" />
            扫描文件夹
          </GlassButtonGroupItem>
        </GlassButtonGroup>
      </motion.div>
    );
  }

  return (
    <div className="relative mx-5 mb-4 flex flex-1 flex-col items-center justify-center overflow-hidden rounded-[24px] px-6 py-8">
      {/* Moving pure-CSS color ribbons refracted by the hero GlassCard rim */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 flex flex-col justify-center gap-4 overflow-hidden"
        style={fadeStyle}
      >
        <MarqueeRow shift={0} seconds={42} />
        <MarqueeRow shift={2} seconds={50} reverse />
        <MarqueeRow shift={4} seconds={46} />
      </div>

      {/* Hero WebGL2 GlassCard */}
      <motion.div
        layout
        transition={SPRING_FLUID}
        animate={{ scale: isDraggingOver ? 1.025 : 1 }}
        className="relative z-10 w-full max-w-2xl"
      >
        <GlassCard
          live
          surface="frosted"
          adaptive
          className="flex w-full flex-col items-center rounded-[28px] px-8 py-9 text-center"
        >
          <motion.div
            animate={{
              y: isDraggingOver ? -6 : [0, -5, 0],
              scale: isDraggingOver ? 1.1 : 1,
            }}
            transition={
              isDraggingOver
                ? SPRING_BOUNCY
                : { duration: 4, repeat: Infinity, ease: "easeInOut" }
            }
            className="relative mb-5 flex h-18 w-18 items-center justify-center rounded-[24px] border border-white/40"
            style={{
              background:
                "linear-gradient(145deg, rgba(14,165,233,0.9), rgba(99,102,241,0.92) 55%, rgba(236,72,153,0.88))",
            }}
          >
            <Music2 className="h-8 w-8 text-white" />
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 16, repeat: Infinity, ease: "linear" }}
              className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border border-white/40 bg-slate-900/40 text-cyan-200"
            >
              <Sparkles className="h-3.5 w-3.5" />
            </motion.div>
          </motion.div>

          <h2 className="text-[20px] font-semibold tracking-wide">
            {isDraggingOver
              ? "松开鼠标，立即导入音频队列"
              : "拖入 QQ音乐 / 酷狗 / 网易云 加密音频"}
          </h2>
          <p className="mt-2 max-w-lg text-[13px] leading-relaxed opacity-80">
            纯本地 Rust 高速无损解密，无需联网、不上传文件，自动还原 MP3 / FLAC 原生音质与专辑封面元数据
          </p>

          {/* Format indicator pills */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {(["qmc", "kgm", "ncm"] as const).map((plat, idx) => {
              const meta = PLATFORM_META[plat];
              return (
                <motion.div
                  key={plat}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...SPRING_BOUNCY, delay: idx * 0.05 }}
                  className="flex items-center gap-2 rounded-full px-3 py-1 text-[11.5px] font-medium"
                  style={{
                    background: meta.badgeBg,
                    color: meta.badgeText,
                    border: `1px solid ${meta.badgeBorder}`,
                  }}
                >
                  <span className="font-semibold">{meta.shortName}</span>
                  <span className="opacity-80">{meta.extsLabel}</span>
                </motion.div>
              );
            })}
          </div>

          {/* Action buttons: uniform size="lg", gap-3 (>= 8px) */}
          <div className="mt-7 flex items-center gap-3">
            <GlassButton
              size="lg"
              material="tinted"
              className="bg-sky-500 text-white"
              icon={<FileAudio2 />}
              iconPosition="start"
              onClick={onPickFiles}
            >
              选择音乐文件
            </GlassButton>

            <GlassButton
              size="lg"
              icon={<FolderPlus />}
              iconPosition="start"
              onClick={onPickFolder}
            >
              扫描整个文件夹
            </GlassButton>
          </div>
        </GlassCard>
      </motion.div>
    </div>
  );
};
