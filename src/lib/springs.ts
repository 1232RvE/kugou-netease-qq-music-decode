import type { Transition } from "framer-motion";

export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 520,
  damping: 32,
  mass: 0.75,
};

export const SPRING_FLUID: Transition = {
  type: "spring",
  stiffness: 360,
  damping: 26,
  mass: 0.9,
};

export const SPRING_BOUNCY: Transition = {
  type: "spring",
  stiffness: 430,
  damping: 20,
  mass: 0.85,
};

export const SPRING_GENTLE: Transition = {
  type: "spring",
  stiffness: 240,
  damping: 24,
  mass: 1,
};

export type Platform = "qmc" | "kgm" | "ncm";
export type PlatformFilter = "all" | Platform;
export type ItemStatus = "queued" | "converting" | "done" | "error";

export interface ScannedFile {
  id: string;
  path: string;
  fileName: string;
  ext: string;
  platform: Platform;
  sizeBytes: number;
}

export interface FileItem extends ScannedFile {
  status: ItemStatus;
  progress: number;
  outputPath?: string;
  outputFormat?: string;
  title?: string;
  artist?: string;
  album?: string;
  coverDataUrl?: string;
  durationMs?: number;
  error?: string;
}

export interface ConversionProgressEvent {
  id: string;
  status: ItemStatus;
  progress: number;
  outputPath?: string;
  outputFormat?: string;
  title?: string;
  artist?: string;
  album?: string;
  coverDataUrl?: string;
  durationMs?: number;
  error?: string;
}

export interface BatchSummary {
  total: number;
  succeeded: number;
  failed: number;
  elapsedMs: number;
}

export interface EngineStatus {
  supportedExtensions: string[];
  kgmMaskReady: boolean;
  kgmMaskBytes: number;
  concurrency: number;
}

export const PLATFORM_META: Record<
  Platform,
  {
    name: string;
    shortName: string;
    extsLabel: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
    glow: string;
  }
> = {
  qmc: {
    name: "QQ音乐 QMC",
    shortName: "QMC",
    extsLabel: "QMC0 · QMC3 · QMCFLAC",
    badgeBg: "rgba(16, 185, 129, 0.18)",
    badgeText: "#34d399",
    badgeBorder: "rgba(52, 211, 153, 0.36)",
    glow: "rgba(16, 185, 129, 0.35)",
  },
  kgm: {
    name: "酷狗 KGM/VPR",
    shortName: "KGM",
    extsLabel: "KGM · KGMA · VPR",
    badgeBg: "rgba(56, 189, 248, 0.18)",
    badgeText: "#38bdf8",
    badgeBorder: "rgba(56, 189, 248, 0.36)",
    glow: "rgba(56, 189, 248, 0.35)",
  },
  ncm: {
    name: "网易云 NCM",
    shortName: "NCM",
    extsLabel: "NCM (含封面/ID3标签)",
    badgeBg: "rgba(244, 63, 94, 0.18)",
    badgeText: "#fb7185",
    badgeBorder: "rgba(251, 113, 133, 0.36)",
    glow: "rgba(244, 63, 94, 0.35)",
  },
};

export const FILTER_AURORA_DARK: Record<PlatformFilter, string> = {
  all: [
    "radial-gradient(680px circle at 12% 10%, rgba(14, 165, 233, 0.36), transparent 62%)",
    "radial-gradient(640px circle at 88% 28%, rgba(139, 92, 246, 0.34), transparent 60%)",
    "radial-gradient(600px circle at 45% 96%, rgba(236, 72, 153, 0.26), transparent 60%)",
  ].join(", "),
  qmc: [
    "radial-gradient(680px circle at 15% 14%, rgba(16, 185, 129, 0.40), transparent 62%)",
    "radial-gradient(640px circle at 86% 32%, rgba(20, 184, 166, 0.32), transparent 60%)",
    "radial-gradient(580px circle at 46% 96%, rgba(56, 189, 248, 0.24), transparent 60%)",
  ].join(", "),
  kgm: [
    "radial-gradient(680px circle at 14% 12%, rgba(56, 189, 248, 0.42), transparent 62%)",
    "radial-gradient(640px circle at 86% 30%, rgba(99, 102, 241, 0.34), transparent 60%)",
    "radial-gradient(580px circle at 48% 96%, rgba(34, 211, 238, 0.26), transparent 60%)",
  ].join(", "),
  ncm: [
    "radial-gradient(680px circle at 14% 12%, rgba(244, 63, 94, 0.38), transparent 62%)",
    "radial-gradient(640px circle at 86% 30%, rgba(251, 146, 60, 0.28), transparent 60%)",
    "radial-gradient(580px circle at 48% 96%, rgba(168, 85, 247, 0.28), transparent 60%)",
  ].join(", "),
};

export const FILTER_AURORA_LIGHT: Record<PlatformFilter, string> = {
  all: [
    "radial-gradient(680px circle at 12% 10%, rgba(56, 189, 248, 0.34), transparent 62%)",
    "radial-gradient(640px circle at 88% 28%, rgba(167, 139, 250, 0.30), transparent 60%)",
    "radial-gradient(600px circle at 45% 96%, rgba(244, 114, 182, 0.24), transparent 60%)",
  ].join(", "),
  qmc: [
    "radial-gradient(680px circle at 15% 14%, rgba(52, 211, 153, 0.36), transparent 62%)",
    "radial-gradient(640px circle at 86% 32%, rgba(45, 212, 191, 0.28), transparent 60%)",
    "radial-gradient(580px circle at 46% 96%, rgba(96, 165, 250, 0.22), transparent 60%)",
  ].join(", "),
  kgm: [
    "radial-gradient(680px circle at 14% 12%, rgba(56, 189, 248, 0.38), transparent 62%)",
    "radial-gradient(640px circle at 86% 30%, rgba(129, 140, 248, 0.30), transparent 60%)",
    "radial-gradient(580px circle at 48% 96%, rgba(34, 211, 238, 0.24), transparent 60%)",
  ].join(", "),
  ncm: [
    "radial-gradient(680px circle at 14% 12%, rgba(251, 113, 133, 0.36), transparent 62%)",
    "radial-gradient(640px circle at 86% 30%, rgba(253, 186, 116, 0.28), transparent 60%)",
    "radial-gradient(580px circle at 48% 96%, rgba(192, 132, 252, 0.24), transparent 60%)",
  ].join(", "),
};

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(ms?: number): string {
  if (ms === undefined) return "";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}
