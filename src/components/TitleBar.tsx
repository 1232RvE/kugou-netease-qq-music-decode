import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  Disc3,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { EngineStatus, SPRING_BOUNCY, SPRING_SNAPPY } from "../lib/springs";

interface TitleBarProps {
  theme: "dark" | "light";
  onToggleTheme: () => void;
  engineStatus: EngineStatus | null;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  theme,
  onToggleTheme,
  engineStatus,
}) => {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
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

  const handleMinimize = () => {
    getCurrentWindow().minimize().catch(() => {});
  };

  const handleMaximize = () => {
    getCurrentWindow().toggleMaximize().catch(() => {});
  };

  const handleClose = () => {
    getCurrentWindow().close().catch(() => {});
  };

  return (
    <header
      data-tauri-drag-region
      className="relative z-20 flex items-center justify-between px-5 pt-4 pb-2.5 select-none"
    >
      {/* Brand identity */}
      <div
        data-tauri-drag-region
        className="flex items-center gap-3.5 pointer-events-none"
      >
        <motion.div
          whileHover={{ rotate: 18, scale: 1.06 }}
          transition={SPRING_BOUNCY}
          className="pointer-events-auto relative flex h-10 w-10 items-center justify-center rounded-2xl border border-white/25 shadow-lg"
          style={{
            background:
              "linear-gradient(135deg, rgba(34,211,238,0.85), rgba(129,140,248,0.88) 55%, rgba(244,114,182,0.85))",
            boxShadow:
              "0 8px 20px rgba(99, 102, 241, 0.35), inset 0 1px 1px rgba(255,255,255,0.65)",
          }}
        >
          <Disc3 className="h-5 w-5 text-white drop-shadow" />
        </motion.div>

        <div data-tauri-drag-region className="flex flex-col">
          <div className="flex items-center gap-2">
            <h1 className="text-[15px] font-semibold tracking-wide text-[var(--text-primary)]">
              音韵流光
            </h1>
            <span className="liquid-glass-pill rounded-full px-2 py-0.5 text-[10px] font-medium tracking-wider text-cyan-300 dark:text-cyan-300">
              v1.0 离线引擎
            </span>
          </div>
          <p className="text-[11.5px] text-[var(--text-secondary)]">
            QQ音乐 QMC · 酷狗 KGM/VPR · 网易云 NCM 统一解码工坊
          </p>
        </div>
      </div>

      {/* Right status & window controls */}
      <div className="flex items-center gap-2">
        {engineStatus && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={SPRING_SNAPPY}
            title={`支持 ${engineStatus.supportedExtensions.length} 种加密格式 · KGM掩码库 ${(engineStatus.kgmMaskBytes / 1024 / 1024).toFixed(1)} MB · ${engineStatus.concurrency} 线程并发`}
            className="hidden sm:flex items-center gap-1.5 liquid-glass-pill rounded-full px-3 py-1.5 text-[11px] text-[var(--text-secondary)]"
          >
            <ShieldCheck
              className={`h-3.5 w-3.5 ${
                engineStatus.kgmMaskReady ? "text-emerald-400" : "text-amber-400"
              }`}
            />
            <span>
              {engineStatus.kgmMaskReady
                ? `全引擎就绪 · ${engineStatus.concurrency} 线程`
                : "引擎初始化中"}
            </span>
          </motion.div>
        )}

        {/* Theme toggle */}
        <motion.button
          type="button"
          onClick={onToggleTheme}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.9 }}
          transition={SPRING_SNAPPY}
          title={theme === "dark" ? "切换为冰晶浅色玻璃" : "切换为深海流光玻璃"}
          className="liquid-glass-pill flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <motion.div
            key={theme}
            initial={{ rotate: -90, opacity: 0, scale: 0.6 }}
            animate={{ rotate: 0, opacity: 1, scale: 1 }}
            transition={SPRING_BOUNCY}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-300" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-500" />
            )}
          </motion.div>
        </motion.button>

        {/* Window Controls */}
        <div className="ml-1 flex items-center gap-1.5 liquid-glass-pill rounded-full px-1.5 py-1">
          <motion.button
            type="button"
            onClick={handleMinimize}
            whileHover={{ scale: 1.12 }}
            whileTap={{ scale: 0.88 }}
            transition={SPRING_SNAPPY}
            aria-label="最小化"
            className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-white/15 hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" />
          </motion.button>

          <motion.button
            type="button"
            onClick={handleMaximize}
            whileHover={{ scale: 1.12 }}
            whileTap={{ scale: 0.88 }}
            transition={SPRING_SNAPPY}
            aria-label="最大化"
            className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-white/15 hover:text-[var(--text-primary)] cursor-pointer"
          >
            {isMaximized ? (
              <Minimize2 className="h-3 w-3" />
            ) : (
              <Maximize2 className="h-3 w-3" />
            )}
          </motion.button>

          <motion.button
            type="button"
            onClick={handleClose}
            whileHover={{ scale: 1.12 }}
            whileTap={{ scale: 0.88 }}
            transition={SPRING_SNAPPY}
            aria-label="关闭"
            className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-rose-500/80 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </motion.button>
        </div>
      </div>
    </header>
  );
};
