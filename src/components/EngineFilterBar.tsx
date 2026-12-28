import React, { useMemo } from "react";
import { GlassTabs, type GlassTabOption } from "@/components/liquid-glass";
import { GlassCounter } from "@/components/liquid-glass/glass-counter";
import { FileItem, formatBytes, PlatformFilter } from "../lib/springs";

interface EngineFilterBarProps {
  filter: PlatformFilter;
  onChangeFilter: (next: PlatformFilter) => void;
  items: FileItem[];
}

export const EngineFilterBar: React.FC<EngineFilterBarProps> = ({
  filter,
  onChangeFilter,
  items,
}) => {
  const counts = useMemo(
    () => ({
      all: items.length,
      qmc: items.filter((f) => f.platform === "qmc").length,
      kgm: items.filter((f) => f.platform === "kgm").length,
      ncm: items.filter((f) => f.platform === "ncm").length,
    }),
    [items]
  );

  const doneCount = useMemo(
    () => items.filter((f) => f.status === "done").length,
    [items]
  );

  const totalBytes = useMemo(
    () => items.reduce((acc, f) => acc + f.sizeBytes, 0),
    [items]
  );

  const options: GlassTabOption<PlatformFilter>[] = useMemo(
    () => [
      {
        value: "all",
        label: `全部 (${counts.all})`,
      },
      {
        value: "qmc",
        label: `QQ QMC (${counts.qmc})`,
      },
      {
        value: "kgm",
        label: `酷狗 KGM (${counts.kgm})`,
      },
      {
        value: "ncm",
        label: `网易云 NCM (${counts.ncm})`,
      },
    ],
    [counts]
  );

  return (
    <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-5 pb-3">
      <GlassTabs
        aria-label="音频平台筛选"
        size="md"
        value={filter}
        onValueChange={onChangeFilter}
        options={options}
      />

      {/* Live Queue Stats with rolling digit drums */}
      <div className="glass-panel flex items-center gap-2.5 rounded-full px-3.5 py-1.5 text-[12px] text-[var(--text-secondary)]">
        <span className="flex items-center gap-1">
          队列
          <strong className="font-semibold text-[var(--text-primary)] tabular-nums">
            <GlassCounter value={items.length} />
          </strong>
          首
        </span>
        <span className="opacity-30">|</span>
        <span className="flex items-center gap-1">
          已解锁
          <strong className="font-semibold text-emerald-400 tabular-nums">
            <GlassCounter value={doneCount} />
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
  );
};
