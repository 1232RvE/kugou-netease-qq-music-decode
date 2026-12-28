import React from "react";
import { Eraser, FolderCog, Trash } from "lucide-react";
import {
  GlassActionButton,
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassTabs,
} from "@/components/liquid-glass";
import { Switch } from "@/components/liquid-glass/controls/Switch";

interface ActionDockProps {
  outputMode: "source" | "custom";
  customOutputDir: string;
  overwrite: boolean;
  isConverting: boolean;
  totalCount: number;
  pendingCount: number;
  doneCount: number;
  actionResetKey: number;
  onChangeOutputMode: (mode: "source" | "custom") => void;
  onPickOutputDir: () => void;
  onToggleOverwrite: () => void;
  onClearDone: () => void;
  onClearAll: () => void;
  onStartConvert: () => Promise<void>;
}

export const ActionDock: React.FC<ActionDockProps> = ({
  outputMode,
  customOutputDir,
  overwrite,
  isConverting,
  totalCount,
  pendingCount,
  doneCount,
  actionResetKey,
  onChangeOutputMode,
  onPickOutputDir,
  onToggleOverwrite,
  onClearDone,
  onClearAll,
  onStartConvert,
}) => {
  const dirLabel = customOutputDir
    ? customOutputDir.split(/[\\/]/).filter(Boolean).pop() || customOutputDir
    : "选择目录";

  return (
    <footer className="relative z-20 mx-5 mb-4">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-[22px] px-4 py-2.5">
        {/* Left: Output Mode Tabs, Custom Dir Button & WebGL Switch (uniform 40px row) */}
        <div className="flex flex-wrap items-center gap-3">
          <GlassTabs
            aria-label="输出目录模式"
            size="md"
            value={outputMode}
            onValueChange={(mode) => {
              onChangeOutputMode(mode);
              if (mode === "custom" && !customOutputDir) {
                onPickOutputDir();
              }
            }}
            options={[
              { value: "source", label: "原目录" },
              { value: "custom", label: "自定义" },
            ]}
          />

          {outputMode === "custom" && (
            <GlassButton
              size="md"
              icon={<FolderCog />}
              iconPosition="start"
              onClick={onPickOutputDir}
              title={customOutputDir || "点击选择输出文件夹"}
              className="max-w-[180px]"
            >
              <span className="truncate">{dirLabel}</span>
            </GlassButton>
          )}

          <Switch
            size="sm"
            label="覆盖同名"
            checked={overwrite}
            onChange={() => onToggleOverwrite()}
            color="#0ea5e9"
          />
        </div>

        {/* Right: Cleanup GlassButtonGroup & Primary GlassActionButton */}
        <div className="flex items-center gap-2.5">
          {totalCount > 0 && !isConverting && (
            <GlassButtonGroup size="md" aria-label="清理队列">
              {doneCount > 0 && (
                <GlassButtonGroupItem onClick={onClearDone}>
                  <Eraser className="mr-1 h-4 w-4" />
                  清除已完成
                </GlassButtonGroupItem>
              )}
              <GlassButtonGroupItem
                onClick={onClearAll}
                className="hover:text-rose-400"
              >
                <Trash className="mr-1 h-4 w-4" />
                清空
              </GlassButtonGroupItem>
            </GlassButtonGroup>
          )}

          <GlassActionButton
            size="md"
            material="tinted"
            className="bg-sky-500 text-white"
            disabled={pendingCount === 0}
            resetKey={actionResetKey}
            resetAfter={2600}
            pendingLabel="正在解锁"
            successLabel="解锁完成"
            errorLabel="解锁失败，重试"
            onAction={onStartConvert}
          >
            {pendingCount > 0 ? `开始解锁 (${pendingCount})` : "等待导入"}
          </GlassActionButton>
        </div>
      </div>
    </footer>
  );
};
