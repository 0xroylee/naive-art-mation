# Naive Art Mation

一个基于 Bun 的移动端竖屏 3D 木偶小游戏工具包与示例合集。可以生成独立的 Three.js 项目、通过局域网二维码在手机上试玩、用 Playwright 做构图与触控测试，或交由 Codex 和 Claude Code 协作修改。

**留意店员的眼神。你会在什么时候递上茶杯？**

[![左边的彩绘木偶店员接住了茶杯，右边的店员被茶水洒了一身](examples/skit/booth.png)](#快速开始)

[安装](#安装) · [在手机上试玩](#快速开始) · [FREEZE 竖屏游戏](#freeze-竖屏游戏) · [用智能体修改游戏](#用智能体修改游戏) · [构建剧场](#构建剧场) · [English](README.md)

《递杯子》是默认的示例短剧，一出能玩的无声木偶剧。[Sculta](examples/skit/art/clerk.sculta)（用文本描述参数化三维模型的格式）用一层层截面塑出店员的身形。[Three.js](examples/skit/src/stage.ts) 转动他的手腕，让手正好握住杯把。茶洒出来时，沾了茶渍的领带会在原位替换干净的领带。

两种结局都能打开 **Remix**。只改 **Eye cue**，在同一时刻递杯子，看看会发生什么。

| 眼神提示 | 眼珠开始转动 | 第 1.75 秒递杯子 |
| --- | --- | --- |
| Original | 1.10 秒 | 店员接住茶杯。 |
| Late | 1.35 秒 | 茶洒在领带上。 |

**Copy link** 把时机和领带颜色分享给朋友，朋友可以自己决定什么时候递杯子。**Copy recipe** 可以复制[可编辑的参数](examples/skit/README.md#remix-a-round)，例如 `{"v":1,"tie":"indigo","cue":"late"}`。

## 选择创作路线

本仓库在一个 Bun 工作区里包含两套创作工具，开始前按需求二选一：

| 路线 | 命令行 | 适合场景 | 美术管线 | 入口 |
| --- | --- | --- | --- | --- |
| **Web Game Lab**（默认） | `naivemation` | 3D 雕刻木偶短剧（如《递杯子》）与 2D/3D Chomp! 追逐小游戏，内置手机扫码预览和智能体技能 | `.sculta` 参数化 3D 模型、GLB、SVG、PNG | [快速开始](#快速开始) |
| **FREEZE 竖屏引擎** | `naivemation portrait` | 基于无动画骨骼人偶、时间戳动作表、动作预览台和 500 KB gzip 体积预算的竖屏 3D 游戏 | Blender + MPFB（MakeHuman）`.glb` 模型 | [FREEZE 竖屏游戏](#freeze-竖屏游戏) |

## 安装

### 环境要求

- **必需：** [Bun](https://bun.sh/) 1.4.4 及以上版本，以及 [Node.js](https://nodejs.org/) 22.18+ 或 24 LTS（供 Vite 和 Playwright 工具链使用）。
- **可选：** Playwright 浏览器（`naivemation browsers` 或 `bunx playwright install chromium`，用于自动试玩）、FFmpeg（用于导出 1080 × 1920 竖屏 MP4）、[uv](https://docs.astral.sh/uv/) 与 Python 3（用于[构建剧场](#构建剧场)），以及 Blender 5.3 + MPFB 2.0.18（仅在重新导出 FREEZE 骨骼角色时需要）。

### 克隆并安装依赖

```sh
git clone https://github.com/0xroylee/naive-art-mation.git
cd naive-art-mation
bun install --frozen-lockfile
```

### 安装 `naivemation` 命令

推荐全局安装 `naivemation`，这样在新建终端和无状态智能体会话（Codex、Claude Code）里都能直接调用：

```sh
bun run pack:cli && bun add -g ./naivemation-0.2.0.tgz
naivemation --help
```

请确认 Bun 的全局可执行文件目录（`~/.bun/bin`）已在 `PATH` 中。命令列表开头应该是 `naivemation init` 和 `naivemation create`。

如果不希望全局安装，也可以在单个交互终端里执行 `export PATH="$PWD/bin:$PATH"`，直接调用 `/path/to/naive-art-mation/bin/naivemation`，或在仓库根目录运行 `bun run naivemation -- <命令>`。注意 `export PATH` 不会保留到新终端或智能体的下一次命令调用中。详见[排错说明](examples/README.zh-CN.md#终端找不到-naivemation)。

使用 **FREEZE 竖屏引擎**无需配置 `PATH`，在仓库根目录运行 `bun run nam help` 即可。

## 快速开始

完成[安装](#安装)后，在与工具包并列的位置创建一个新的 `handoff` 目录。目标目录必须为空。

```sh
naivemation create ../handoff &&
  cd ../handoff &&
  naivemation dev --lan
```

手机连上同一个 Wi-Fi，扫描终端里的二维码。点 **Start** 开始，留意店员的眼神，等他的肩膀放低后点 **Pass the cup**。递早了，茶会洒到领带上。两种结局都可以保存一张没有操作按钮的 1080 × 1920 剧照。

分享预览链接时，请保持服务器运行。能访问预览端口的人都可以玩。修改脚本后刷新页面，修改 `.sculta` 模型后重启预览。按 **Ctrl+C** 停止分享。只想在本机预览时，用 `naivemation dev`。

## 在浏览器里雕刻帽子

运行 `naivemation character create postie --base courier`，进入 `postie` 目录，运行 `naivemation dev`。打开 **Carve** 调整帽檐和帽冠，按 **Bow** 检查木偶鞠躬时帽子是否跟随头部。可以下载 GLB 或保存 Sculta 源文件。只有打开雕刻面板时才会加载编译器。

独立 Three.js 应用可在仓库根目录运行 `bun run pack:puppet`，使用[木偶 SDK](packages/puppet/README.md) 提供的关节、彩绘、道具挂点和动作工具。

## FREEZE 竖屏游戏

统一入口是 `naivemation portrait`，原有的 `nam` 命令仍然可用。

FREEZE 是一个独立的竖屏 3D 游戏模板：守卫转头时按住前进，画面变暗时松手躲避。

在仓库根目录可直接试玩，也可以生成独立项目：

```sh
# 在当前仓库中试玩 FREEZE
bun run dev        # 试玩游戏
bun run studio     # 动作预览台（另开终端运行）

# 或生成独立项目
bun run naivemation portrait create ../my-game
cd ../my-game
bun run dev
```

在游戏目录运行 `bun run verify` 检查角色模型、体积预算、对比度和 Playwright 触控流程。详见 [nam 指南](docs/portrait.md)（英文）。

## 用智能体修改游戏

`naivemation create` 会把 [naive-art-mation](skills/naive-art-mation/SKILL.md)、[web-game-lab](skills/web-game-lab/SKILL.md) 和 [character-direction](skills/character-direction/SKILL.md) 安装到 `.agents/skills/` 和 `.claude/skills/`。已有项目可以运行 `naivemation init`。使用 Skills CLI 时，也可以在另一个项目中运行 `npx skills add /absolute/path/to/naive-art-mation`，换成仓库绝对路径并选择需要的技能。

由于智能体每次执行命令都在新的 shell 中运行，建议在[安装](#安装)阶段全局安装 `naivemation`，或在提示中提供绝对路径 `/path/to/naive-art-mation/bin/naivemation`。技能只提供指引，执行仍依赖本地 CLI。

停止预览，留在 `handoff` 目录，启动 `codex` 或 `claude`。使用 Codex 时在请求开头加上 `$web-game-lab`，使用 Claude Code 时加上 `/web-game-lab`。

> 试试 #v1.indigo.late。让杯把和手的位置保持对齐。在两种手机屏幕宽度下展示眼神提示和两种结局。

建模前，在 Codex 中使用 `$character-direction`，在 Claude Code 中使用 `/character-direction`。角色和茶杯模型在 `art/`，关节和握杯位置在 `src/stage.ts`，动作时序在 `src/script.ts`。

如果要用智能体修改 **FREEZE（`nam`）** 游戏，请让智能体先读 [AGENTS.md](AGENTS.md) 和 [portrait 指南](docs/portrait.md)。

Web Game Lab 无需注册账号。所用智能体的额度限制和费用仍然适用。

## 测试与导出

在 `naivemation` 游戏目录里运行以下命令。浏览器只需安装一次。

```sh
naivemation browsers
naivemation check
naivemation playtest
naivemation critique
```

`check` 验证关节、握杯和重置。`playtest` 会构建短剧并重放两种结局，把截图和 `result.json` 保存到 `.scratch/playtest/<run>/`。`critique` 检查画面构图及操作按钮是否遮挡主体。操作手感还需要在真机上验证。

运行 `naivemation build` 静态导出，然后通过 HTTP 提供 `dist/` 里的文件。安装 FFmpeg 后，运行 `naivemation film --take handoff --out handoff.mp4` 将顺利递杯的结局导出为 1080 × 1920 竖屏短片。用 `--take spill` 可以导出茶洒出来的结局。

## 制作木偶

用 `naivemation cast list` 查看现有角色，用 `naivemation parts list` 查看可调部件。运行 `naivemation character create postie --base courier` 创建邮差，进入新目录后运行 `naivemation character sheet postie` 查看角色图。更多选项见[角色工作室](examples/studio/README.md#build-a-character)和[造型对照](docs/art-direction.md)。

要创建 Chomp! 追逐游戏，用 `naivemation create ../chomp --2d` 创建 Canvas 版，或用 `naivemation create ../chomp --3d` 创建 Three.js 版。[观看 Chomp! 演示](docs/chomp.mp4)

## 构建剧场

完成[安装](#安装)后，在仓库根目录构建六个场景。剧集字体需要 [uv](https://docs.astral.sh/uv/)，本地服务器使用 Python 3。观众只需要浏览器。

```sh
(
  set -e
  for scene in skit studio elevator episode show flair; do
    (cd "examples/$scene" && bun install --no-save && bun run build)
  done
  bun scripts/site.ts
  python3 -m http.server --bind 127.0.0.1 --directory dist 8000
)
```

在本机打开[递杯子](http://127.0.0.1:8000/skit/)或[靛蓝领带、延迟眼神提示版](http://127.0.0.1:8000/skit/#v1.indigo.late)。在完整剧场中，**Remix** 可以通往角色工作室、电梯、灯笼剧集和[借来的光](examples/show/README.md)。单独生成的短剧也可以独立运行。

## 文档

[指南目录](docs/README.md#中文指南) · [竖屏游戏指南（英文）](docs/portrait.md) · [三维示例](examples/README.zh-CN.md#试试立体小蜜蜂) · [素材格式](examples/README.zh-CN.md#使用自己的素材) · [常见问题](examples/README.zh-CN.md#预览与测试排错)

## 致谢

分享参数的设计灵感来自 [Claymation](https://github.com/fournarin/claymation)。[Three.js](https://threejs.org/) 负责三维渲染，[Sculta](https://github.com/wrong-nebula/sculta) 负责构建模型，[Playwright](https://playwright.dev/) 驱动浏览器测试。游戏使用的 Lilita One 字体由 Juan Montoreano 设计。

## 智能体指引

[工具包说明](AGENTS.md) · [功能地图](docs/feature-map.md) · [组件边界](docs/components.md) · [游戏说明](packages/game/AGENTS.md) · [智能体技能](skills/web-game-lab/SKILL.md)（均为英文）

## 开发

完成[安装](#安装)并安装 Playwright 浏览器后，保持网络连接，在仓库根目录运行以下命令。

```sh
bun run check
bun run test:e2e
```

第一条命令运行 Oxlint、Biome、类型检查、两套模板构建和单元测试。第二条命令验证短剧、两个 Chomp! 版本、二维码预览和 FREEZE 触控流程。[构建剧场](#构建剧场)后，运行 `bun test --timeout 180000 ./tests/site.e2e.mjs` 验证完整站点。[工作区说明](examples/README.zh-CN.md#开发工具包)

## 许可证

原创代码和示例采用 [MIT 许可证](LICENSE)。字体的独立许可及模型、插图与音频来源见[素材清单](ASSETS.md)。
