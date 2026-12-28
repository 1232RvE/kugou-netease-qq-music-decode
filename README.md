# 音韵流光 · MusicUnlockGlass

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)

基于 **Tauri v2 + Rust + React 19 + Framer Motion + Tailwind CSS v4** 构建的现代 **Liquid Glass（液态玻璃）** 音乐格式解锁工坊。

将原本分散在三个独立归档中的解锁工具统一打包为单个原生 Windows 桌面 `.exe`（完全离线运行，无外部网络请求、无弹窗）：

| 原始归档 | 支持加密格式 | 解锁输出格式 | 本工程实现 |
| :--- | :--- | :--- | :--- |
| `qq音乐QMC转MP3.7z` | `.qmc0` `.qmc3` `.qmc2` `.qmc4` `.qmc6` `.qmc8` `.qmcflac` `.qmcogg` `.tkm` `.bkcmp3` `.bkcflac` | MP3 / FLAC / OGG 自动识别 | 原生 Rust 静态密码表流式解码（移除原工具死链网络依赖） |
| `酷狗KGM转MP3或者FLAC.7z` | `.kgm` `.kgma` `.vpr` | MP3 / FLAC 自动识别 | 内嵌原始 `kgm.mask` 掩码库，纯 Rust 解压与字节级对齐解码 |
| `网易云NCM转MP3.zip` | `.ncm` | MP3 / FLAC 自动识别 | 原生 Rust AES-128-ECB + RC4 解码，自动写回 ID3v2/FLAC 标签与专辑封面 |

## 特性亮点

- **WebGL2 折射液态玻璃（v1.1.0）**：完整接入 [`bilalgursen/liquid-glass`](https://github.com/bilalgursen/liquid-glass)（MIT 许可）原生 WebGL2 折射组件库（`GlassButton`、`GlassActionButton`、`GlassTabs`、`GlassCard`、`GlassBadge`、`GlassButtonGroup`、`GlassCounter`、`Switch`、`GlassToaster`），配合纯 CSS 极光径向渐变与 40px 几何细网格，使每个按钮、标签透镜、开关与卡片都能实时折射背景色彩与线条。
- **弹簧物理动效与双主题**：队列增删布局平滑重排、液体融滴异步动作按钮（`GlassActionButton`）、滚动数字鼓（`GlassCounter`）、磁吸拖拽扩展区，支持**深海流光（暗色）**与**冰晶透亮（浅色）**双主题实时切换。
- **多核并发批处理**：支持直接拖拽文件/文件夹或批量扫描，Tokio 多线程并发解码并实时推送逐文件进度与专辑封面预览。
- **单文件绿色分发**：前端静态资源、`kgm.mask` 掩码库与应用图标全部编译内嵌于单个 `MusicUnlockGlass.exe`。

## 开发与构建

```powershell
# 安装前端依赖
npm install

# 运行 Rust 解码器单元与对比测试
cd src-tauri
cargo test

# 构建独立便携 Windows EXE
npx tauri build --no-bundle
```

构建产物：`release/MusicUnlockGlass.exe`（同时保留在 `src-tauri/target/release/music-unlock-glass.exe`）。

## 许可协议

本项目采用 **MIT + NO CLAUDE License (MITNC-1.0)**（`SPDX-License-Identifier: LicenseRef-MITNC-1.0`）授权，完整条款见 [LICENSE](./LICENSE)。
