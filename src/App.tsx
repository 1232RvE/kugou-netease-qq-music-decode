import { useCallback, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open } from "@tauri-apps/plugin-dialog";
import { GlassSurfaceProvider } from "@/components/liquid-glass";
import { GlassToaster, toast } from "@/components/liquid-glass/glass-toast";
import { ActionDock } from "./components/ActionDock";
import { DropZone } from "./components/DropZone";
import { EngineFilterBar } from "./components/EngineFilterBar";
import { FileQueueList } from "./components/FileQueueList";
import { TitleBar } from "./components/TitleBar";
import {
  BatchSummary,
  ConversionProgressEvent,
  EngineStatus,
  FileItem,
  FILTER_AURORA_DARK,
  FILTER_AURORA_LIGHT,
  formatDuration,
  PlatformFilter,
  ScannedFile,
} from "./lib/springs";

export function App() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [filter, setFilter] = useState<PlatformFilter>("all");
  const [items, setItems] = useState<FileItem[]>([]);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [outputMode, setOutputMode] = useState<"source" | "custom">("source");
  const [customOutputDir, setCustomOutputDir] = useState("");
  const [overwrite, setOverwrite] = useState(false);
  const [engineStatus, setEngineStatus] = useState<EngineStatus | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const [actionResetKey, setActionResetKey] = useState(0);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    invoke<EngineStatus>("get_engine_status")
      .then(setEngineStatus)
      .catch(() => {});

    const win = getCurrentWindow();
    win.isMaximized().then(setIsMaximized).catch(() => {});
    const unlistenPromise = win.onResized(async () => {
      try {
        setIsMaximized(await win.isMaximized());
      } catch {
        // ignore
      }
    });
    return () => {
      unlistenPromise.then((u) => u()).catch(() => {});
    };
  }, []);

  const addScannedPaths = useCallback(async (paths: string[]) => {
    if (!paths.length) return;
    try {
      const scanned = await invoke<ScannedFile[]>("scan_paths", { paths });
      if (scanned.length === 0) {
        toast.info("未发现支持的加密音频", {
          description: "支持 .qmc0 / .qmc3 / .qmcflac / .kgm / .vpr / .ncm",
        });
        return;
      }
      let added = 0;
      setItems((prev) => {
        const existing = new Set(prev.map((p) => p.id.toLowerCase()));
        const next = [...prev];
        for (const f of scanned) {
          if (!existing.has(f.id.toLowerCase())) {
            existing.add(f.id.toLowerCase());
            next.push({
              ...f,
              status: "queued",
              progress: 0,
            });
            added++;
          }
        }
        return next;
      });
      if (added > 0) {
        setActionResetKey((k) => k + 1);
        toast.success(`已加入 ${added} 首加密音频到解码队列`);
      } else {
        toast.info("所选音频已在队列中");
      }
    } catch (err) {
      toast.error("扫描文件失败", { description: String(err) });
    }
  }, []);

  // Listen to native Tauri v2 file drag & drop
  useEffect(() => {
    let unlistenDrag: (() => void) | undefined;
    getCurrentWebview()
      .onDragDropEvent((event) => {
        const payload = event.payload;
        if (payload.type === "enter" || payload.type === "over") {
          setIsDraggingOver(true);
        } else if (payload.type === "leave") {
          setIsDraggingOver(false);
        } else if (payload.type === "drop") {
          setIsDraggingOver(false);
          if (payload.paths && payload.paths.length > 0) {
            addScannedPaths(payload.paths);
          }
        }
      })
      .then((fn) => {
        unlistenDrag = fn;
      })
      .catch(() => {});

    return () => {
      if (unlistenDrag) unlistenDrag();
    };
  }, [addScannedPaths]);

  // Listen to live per-file progress events from Rust backend
  useEffect(() => {
    let unlistenProgress: (() => void) | undefined;
    listen<ConversionProgressEvent>("conversion-progress", (event) => {
      const p = event.payload;
      setItems((prev) =>
        prev.map((item) =>
          item.id === p.id
            ? {
                ...item,
                status: p.status,
                progress: p.progress,
                outputPath: p.outputPath ?? item.outputPath,
                outputFormat: p.outputFormat ?? item.outputFormat,
                title: p.title ?? item.title,
                artist: p.artist ?? item.artist,
                album: p.album ?? item.album,
                coverDataUrl: p.coverDataUrl ?? item.coverDataUrl,
                durationMs: p.durationMs ?? item.durationMs,
                error: p.error ?? item.error,
              }
            : item
        )
      );
    })
      .then((fn) => {
        unlistenProgress = fn;
      })
      .catch(() => {});

    return () => {
      if (unlistenProgress) unlistenProgress();
    };
  }, []);

  const handlePickFiles = useCallback(async () => {
    try {
      const selected = await open({
        multiple: true,
        title: "选择 QQ音乐 / 酷狗 / 网易云 加密音频文件",
        filters: [
          {
            name: "加密音频文件",
            extensions: [
              "qmc0",
              "qmc3",
              "qmc2",
              "qmc4",
              "qmc6",
              "qmc8",
              "qmcflac",
              "qmcogg",
              "tkm",
              "bkcmp3",
              "bkcflac",
              "kgm",
              "kgma",
              "vpr",
              "ncm",
            ],
          },
          { name: "所有文件", extensions: ["*"] },
        ],
      });
      if (Array.isArray(selected) && selected.length > 0) {
        addScannedPaths(selected);
      } else if (typeof selected === "string") {
        addScannedPaths([selected]);
      }
    } catch (err) {
      toast.error("打开文件对话框失败", { description: String(err) });
    }
  }, [addScannedPaths]);

  const handlePickFolder = useCallback(async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: true,
        title: "选择包含加密音乐的文件夹",
      });
      if (Array.isArray(selected) && selected.length > 0) {
        addScannedPaths(selected);
      } else if (typeof selected === "string") {
        addScannedPaths([selected]);
      }
    } catch (err) {
      toast.error("打开文件夹对话框失败", { description: String(err) });
    }
  }, [addScannedPaths]);

  const handlePickOutputDir = useCallback(async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: "选择解锁后的音频输出目录",
      });
      if (typeof selected === "string" && selected) {
        setCustomOutputDir(selected);
        setOutputMode("custom");
      } else if (!customOutputDir) {
        setOutputMode("source");
      }
    } catch {
      // ignore cancel
    }
  }, [customOutputDir]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "o") {
        e.preventDefault();
        handlePickFiles();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handlePickFiles]);

  const filteredItems = useMemo(() => {
    if (filter === "all") return items;
    return items.filter((item) => item.platform === filter);
  }, [items, filter]);

  const pendingItems = useMemo(
    () =>
      items.filter(
        (item) => item.status === "queued" || item.status === "error"
      ),
    [items]
  );

  const doneCount = useMemo(
    () => items.filter((item) => item.status === "done").length,
    [items]
  );

  const handleStartConvert = async (): Promise<void> => {
    if (isConverting || pendingItems.length === 0) return;
    if (outputMode === "custom" && !customOutputDir) {
      toast.info("请先选择自定义输出目录");
      throw new Error("未选择自定义输出目录");
    }

    setIsConverting(true);
    try {
      const jobs = pendingItems.map((i) => ({ id: i.id, path: i.path }));
      const summary = await invoke<BatchSummary>("convert_files", {
        jobs,
        options: {
          outputDir: outputMode === "custom" ? customOutputDir : null,
          overwrite,
        },
      });
      if (summary.failed === 0) {
        toast.success(`成功解锁 ${summary.succeeded} 首音乐`, {
          description: `总耗时 ${formatDuration(summary.elapsedMs)}`,
        });
      } else if (summary.succeeded === 0) {
        toast.error(`全部解锁失败 (${summary.failed} 首)`, {
          description: "请检查文件是否完整或格式受支持",
        });
        throw new Error(`全部解锁失败 (${summary.failed})`);
      } else {
        toast.warning(
          `解锁完成：成功 ${summary.succeeded} 首，失败 ${summary.failed} 首`
        );
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("全部解锁失败")) {
        throw err;
      }
      toast.error("批量转换出错", { description: String(err) });
      throw err;
    } finally {
      setIsConverting(false);
    }
  };

  const handleReveal = (outputPath: string) => {
    invoke("reveal_in_explorer", { path: outputPath }).catch((err) => {
      toast.error("打开资源管理器失败", { description: String(err) });
    });
  };

  const handleRemove = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearDone = () => {
    setItems((prev) => prev.filter((item) => item.status !== "done"));
  };

  const handleClearAll = () => {
    setItems([]);
    setActionResetKey((k) => k + 1);
  };

  const auroraBg =
    theme === "dark" ? FILTER_AURORA_DARK[filter] : FILTER_AURORA_LIGHT[filter];

  return (
    <GlassSurfaceProvider surface="liquid">
      <div
        className={`liquid-glass-shell relative flex h-full w-full flex-col overflow-hidden ${
          isMaximized ? "rounded-none border-0" : "rounded-[22px]"
        }`}
      >
        {/* Snapshot-friendly pure CSS aurora radial gradients + subtle 40px refraction grid */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 transition-[background] duration-700"
          style={{ background: auroraBg }}
        />
        <div
          aria-hidden
          className="refraction-grid pointer-events-none absolute inset-0"
        />

        {/* Custom Frameless Titlebar */}
        <TitleBar
          theme={theme}
          onToggleTheme={() =>
            setTheme((t) => (t === "dark" ? "light" : "dark"))
          }
          engineStatus={engineStatus}
        />

        {/* Engine Filter Tabs & Rolling Counter Stats */}
        <EngineFilterBar
          filter={filter}
          onChangeFilter={setFilter}
          items={items}
        />

        {/* DropZone (Hero WebGL2 GlassCard when empty, Compact Bar when queued) */}
        <DropZone
          hasFiles={items.length > 0}
          isDraggingOver={isDraggingOver}
          onPickFiles={handlePickFiles}
          onPickFolder={handlePickFolder}
        />

        {/* Spring-Animated Conversion Queue */}
        {items.length > 0 && (
          <FileQueueList
            items={filteredItems}
            onRemove={handleRemove}
            onReveal={handleReveal}
          />
        )}

        {/* Bottom Control Dock */}
        <ActionDock
          outputMode={outputMode}
          customOutputDir={customOutputDir}
          overwrite={overwrite}
          isConverting={isConverting}
          totalCount={items.length}
          pendingCount={pendingItems.length}
          doneCount={doneCount}
          actionResetKey={actionResetKey}
          onChangeOutputMode={setOutputMode}
          onPickOutputDir={handlePickOutputDir}
          onToggleOverwrite={() => setOverwrite((v) => !v)}
          onClearDone={handleClearDone}
          onClearAll={handleClearAll}
          onStartConvert={handleStartConvert}
        />

        {/* WebGL2 GlassToaster */}
        <GlassToaster
          side="top"
          align="end"
          title="解码通知"
          labels={{ less: "收起", clear: "清空" }}
          aria-label="解码通知"
        />
      </div>
    </GlassSurfaceProvider>
  );
}

export default App;
