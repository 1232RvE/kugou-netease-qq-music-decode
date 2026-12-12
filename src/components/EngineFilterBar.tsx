import React from "react";
import { motion } from "framer-motion";
import {
  FileItem,
  formatBytes,
  PLATFORM_META,
  PlatformFilter,
  SPRING_BOUNCY,
  SPRING_FLUID,
} from "../lib/springs";

interface EngineFilterBarProps {
  filter: PlatformFilter;
  onChangeFilter: (next: PlatformFilter) => void;
  items: FileItem[];
}

const TABS: { id: PlatformFilter; label: string; dotColor?: string }[] = [
  { id: "all", label: "全部格式" },
  { id: "qmc", label: PLATFORM_META.qmc.name, dotColor: "#34d399" },
  { id: "kgm", label: PLATFORM_META.kgm.name, dotColor: "#38bdf8" },
  { id: "ncm", label: PLATFORM_META.ncm.name, dotColor: "#fb7185" },
];

export const EngineFilterBar: React.FC<EngineFilterBarProps> = ({
  filter,
  onChangeFilter,
  items,
}) => {
  const counts: Record<PlatformFilter, number> = {
    all: items.length,
    qmc: items.filter((f) => f.platform === "qmc").length,
    kgm: items.filter((f) => f.platform === "kgm").length,
    ncm: items.filter((f) => f.platform === "ncm").length,
  };

  const doneCount = items.filter((f) => f.status === "done").length;
  const totalBytes = items.reduce((acc, f) => acc + f.sizeBytes, 0);

  return (
    <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-5 pb-3">
      {/* Sliding Liquid Glass Pill Tabs */}
      <div className="liquid-glass-pill relative flex items-center gap-1 rounded-2xl p-1">
        {TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeFilter(tab.id)}
              className="relative flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer"
              style={{
                color: active
                  ? "var(--text-primary)"
                  : "var(--text-secondary)",
              }}
            >
              {active && (
                <motion.div
                  layoutId="engine-filter-pill"
                  transition={SPRING_FLUID}
                  className="absolute inset-0 rounded-xl border border-white/25"
                  style={{
                    background: "var(--glass-pill-active)",
                    boxShadow:
                      "0 4px 14px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.4)",
                  }}
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                {tab.dotColor && (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: tab.dotColor,
                      boxShadow: `0 0 8px ${tab.dotColor}`,
                    }}
                  />
                )}
                <span>{tab.label}</span>
                <motion.span
                  key={counts[tab.id]}
                  initial={{ scale: 0.78 }}
                  animate={{ scale: 1 }}
                  transition={SPRING_BOUNCY}
                  className="rounded-full bg-white/10 px-1.5 py-0.2 text-[10.5px] tabular-nums"
                >
                  {counts[tab.id]}
                </motion.span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Live Queue Stats */}
      <div className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
        <div className="liquid-glass-pill flex items-center gap-2.5 rounded-full px-3.5 py-1.5">
          <span>
            队列{" "}
            <strong className="font-semibold text-[var(--text-primary)] tabular-nums">
              {items.length}
            </strong>{" "}
            首
          </span>
          <span className="opacity-30">|</span>
          <span>
            已解锁{" "}
            <strong className="font-semibold text-emerald-400 tabular-nums">
              {doneCount}
            </strong>
          </span>
          {totalBytes > 0 && (
            <>
              <span className="opacity-30">|</span>
              <span className="tabular-nums">{formatBytes(totalBytes)}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
