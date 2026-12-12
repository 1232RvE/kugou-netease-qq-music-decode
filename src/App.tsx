import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open } from "@tauri-apps/plugin-dialog";
import { motion } from "framer-motion";
import { ActionDock } from "./components/ActionDock";
import { DropZone } from "./components/DropZone";
import { EngineFilterBar } from "./components/EngineFilterBar";
import { FileQueueList } from "./components/FileQueueList";
import { GlassToast, ToastMessage } from "./components/GlassToast";
import { TitleBar } from "./components/TitleBar";
import {
  BatchSummary,
  ConversionProgressEvent,
  EngineStatus,
  FileItem,
  FILTER_AURORA,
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
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback(
    (kind: ToastMessage["kind"], text: string) => {
      if (toastTimer.current) {
        window.clearTimeout(toastTimer.current);
      }
      setToast({ id: Date.now(), kind, text });
      toastTimer.current = window.setTimeout(() => {
        setToast(null);
      }, 4200);
    },
    []
  );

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

  const addScannedPaths = useCallback(
    async (paths: string[]) => {
      if (!paths.length) return;
      try {
        const scanned = await invoke<ScannedFile[]>("scan_paths", { paths });
        if (scanned.length === 0) {
          showToast(
            "info",
            "未发现支持的加密音频格式 (.qmc0/.qmc3/.qmcflac/.kgm/.vpr/.ncm)"
          );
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
          showToast("success", `已加入 ${added} 首加密音频到解码队列`);
        } else {
          showToast("info", "所选音频已在队列中");
        }
      } catch (err) {
        showToast("error", `扫描文件失败: ${String(err)}`);
      }
    },
    [showToast]
  );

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
      showToast("error", `打开文件对话框失败: ${String(err)}`);
    }
  }, [addScannedPaths, showToast]);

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
      showToast("error", `打开文件夹对话框失败: ${String(err)}`);
    }
  }, [addScannedPaths, showToast]);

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

  const handleStartConvert = async () => {
    if (isConverting || pendingItems.length === 0) return;
    if (outputMode === "custom" && !customOutputDir) {
      showToast("info", "请先选择自定义输出目录");
      return;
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
        showToast(
          "success",
          `成功解锁 ${summary.succeeded} 首音乐，总耗时 ${formatDuration(
            summary.elapsedMs
          )}`
        );
      } else {
        showToast(
          "info",
          `解锁完成：成功 ${summary.succeeded} 首，失败 ${summary.failed} 首`
        );
      }
    } catch (err) {
      showToast("error", `批量转换出错: ${String(err)}`);
    } finally {
      setIsConverting(false);
    }
  };

  const handleReveal = (outputPath: string) => {
    invoke("reveal_in_explorer", { path: outputPath }).catch((err) => {
      showToast("error", String(err));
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
  };

  const aurora = FILTER_AURORA[filter];

  return (
    <div
      className={`liquid-glass-shell relative flex h-full w-full flex-col overflow-hidden ${
        isMaximized ? "rounded-none border-0" : "rounded-[22px]"
      }`}
    >
        {/* Ambient Drifting Aurora Mesh */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <motion.div
            animate={{ backgroundColor: aurora.a }}
            transition={{ duration: 0.9 }}
            className="aurora-blob-a absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full blur-[95px]"
          />
          <motion.div
            animate={{ backgroundColor: aurora.b }}
            transition={{ duration: 0.9 }}
            className="aurora-blob-b absolute -right-24 top-1/4 h-[440px] w-[440px] rounded-full blur-[105px]"
          />
          <motion.div
            animate={{ backgroundColor: aurora.c }}
            transition={{ duration: 0.9 }}
            className="aurora-blob-c absolute bottom-[-140px] left-1/3 h-[380px] w-[380px] rounded-full blur-[100px]"
          />
        </div>

        {/* Custom Frameless Titlebar */}
        <TitleBar
          theme={theme}
          onToggleTheme={() =>
            setTheme((t) => (t === "dark" ? "light" : "dark"))
          }
          engineStatus={engineStatus}
        />

        {/* Engine Filter & Stats */}
        <EngineFilterBar
          filter={filter}
          onChangeFilter={setFilter}
          items={items}
        />

        {/* DropZone (Full Hero when empty, Compact Bar when queued) */}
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

        {/* Floating Bottom Control Dock */}
        <ActionDock
          outputMode={outputMode}
          customOutputDir={customOutputDir}
          overwrite={overwrite}
          isConverting={isConverting}
          totalCount={items.length}
          pendingCount={pendingItems.length}
          doneCount={doneCount}
          onChangeOutputMode={setOutputMode}
          onPickOutputDir={handlePickOutputDir}
          onToggleOverwrite={() => setOverwrite((v) => !v)}
          onClearDone={handleClearDone}
          onClearAll={handleClearAll}
          onStartConvert={handleStartConvert}
        />

        {/* Toast Notification */}
        <GlassToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default App;
