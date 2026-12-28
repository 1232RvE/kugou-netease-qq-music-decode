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
import {
  GlassBadge,
  GlassButtonGroup,
  GlassButtonGroupItem,
} from "@/components/liquid-glass";
import { EngineStatus, SPRING_BOUNCY } from "../lib/springs";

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
          className="pointer-events-auto relative flex h-10 w-10 items-center justify-center rounded-2xl border border-white/25"
          style={{
            background:
              "linear-gradient(135deg, rgba(14,165,233,0.92), rgba(99,102,241,0.92) 55%, rgba(236,72,153,0.9))",
          }}
        >
          <Disc3 className="h-5 w-5 text-white" />
        </motion.div>

        <div data-tauri-drag-region className="flex flex-col">
          <div className="flex items-center gap-2.5">
            <h1 className="text-[15px] font-semibold tracking-wide text-[var(--text-primary)]">
              音韵流光
            </h1>
            <GlassBadge
              className="pointer-events-auto bg-sky-500 text-white"
              dotColor="#bae6fd"
            >
              V1.1
            </GlassBadge>
          </div>
          <p className="text-[11.5px] text-[var(--text-secondary)]">
            QQ音乐 QMC · 酷狗 KGM/VPR · 网易云 NCM 离线解码工坊
          </p>
        </div>
      </div>

      {/* Right status & WebGL2 GlassButtonGroup window controls */}
      <div className="flex items-center gap-2.5">
        {engineStatus && (
          <div
            title={`支持 ${engineStatus.supportedExtensions.length} 种加密格式 · KGM掩码库 ${(engineStatus.kgmMaskBytes / 1024 / 1024).toFixed(1)} MB · ${engineStatus.concurrency} 线程并发`}
            className="hidden sm:flex items-center gap-1.5 glass-panel rounded-full px-3 py-1.5 text-[11px] text-[var(--text-secondary)]"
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
          </div>
        )}

        <GlassButtonGroup size="sm" aria-label="窗口与主题控制">
          <GlassButtonGroup>
            <GlassButtonGroupItem
              reveal={theme === "dark" ? "浅色" : "深色"}
              onClick={onToggleTheme}
            >
              {theme === "dark" ? (
                <Sun className="text-amber-300" />
              ) : (
                <Moon className="text-indigo-500" />
              )}
            </GlassButtonGroupItem>
          </GlassButtonGroup>

          <GlassButtonGroup>
            <GlassButtonGroupItem
              aria-label="最小化"
              onClick={handleMinimize}
            >
              <Minus />
            </GlassButtonGroupItem>
            <GlassButtonGroupItem
              aria-label={isMaximized ? "还原" : "最大化"}
              onClick={handleMaximize}
            >
              {isMaximized ? <Minimize2 /> : <Maximize2 />}
            </GlassButtonGroupItem>
            <GlassButtonGroupItem
              aria-label="关闭"
              onClick={handleClose}
              className="hover:text-rose-400"
            >
              <X />
            </GlassButtonGroupItem>
          </GlassButtonGroup>
        </GlassButtonGroup>
      </div>
    </header>
  );
};
