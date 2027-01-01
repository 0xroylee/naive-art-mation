# Naive Art Mation

本仓库包含两套创作工具。下方介绍 Web Game Lab 的 Sculta 短剧。制作竖屏游戏时，在仓库根目录安装依赖后运行 `bun run dev` 试玩 FREEZE，运行 `bun run studio` 预览角色动作。用 `bun run nam create ../my-game` 生成独立项目。详见 [nam 指南](docs/portrait.md)。

<p align="center">
  <img src="examples/buddy.svg" alt="Web Game Lab 的小狐狸 Buddy" width="100" />
</p>

<p align="center">
  <a href="https://github.com/0xroylee/naive-art-mation">GitHub</a> · <a href="#安装">安装</a> · <a href="#快速开始">快速开始</a> · <a href="docs/README.md#中文指南">文档</a>
</p>
<p align="center">
  <a href="README.md">English</a> · 简体中文
</p>
<p align="center">
  <a href="package.json"><img src="https://img.shields.io/badge/Bun-1.4.4-666666?labelColor=333333" alt="Bun 1.4.4" /></a>
  <a href="examples/skit/src/stage.ts"><img src="https://img.shields.io/badge/3D-Three.js-666666?labelColor=333333" alt="Three.js 三维渲染" /></a>
</p>

---

**用 Codex 或 Claude Code 做一部可互动的 3D 短片，扫一扫二维码就能在手机上试玩。**

从[递杯子](#快速开始)开始。角色采用民间木雕风格，玩家要看准时机把茶杯递给店员。你可以在本地修改 Sculta 模型和 TypeScript 动作时序，在手机屏幕尺寸下验证两种结局，再导出静态网站或竖屏短片。

---

## 安装

准备好 [Bun](https://bun.sh/) 1.4.4 和 [Node.js](https://nodejs.org/) 22.18 及以上版本或 24 LTS。还没有本地副本时，先[克隆仓库](examples/README.zh-CN.md#准备工作)。在 `naive-art-mation` 根目录运行以下命令，安装依赖并把 `wgl` 加入当前终端的 PATH。

```sh
bun install --frozen-lockfile
export PATH="$PWD/bin:$PATH"
wgl --help
```

命令列表的开头应该是 `wgl init` 和 `wgl create`。换了终端后，请参考 [PATH 设置和全局安装](examples/README.zh-CN.md#终端找不到-wgl)。

## 快速开始

在同一个终端里，创建一个与工具包并列的 `handoff` 目录。如果目录已存在，请确保它是空的。

```sh
wgl create ../handoff &&
  cd ../handoff &&
  wgl dev --lan
```

手机连上同一个 Wi-Fi，扫描终端里的二维码。点 **Start** 开始，留意店员的眼神，等他的肩膀放低后点 **Pass the cup**。递早了，茶会洒到领带上。两种结局都可以保存一张没有操作按钮的 1080 × 1920 剧照。

能访问预览端口的人都可以玩。修改脚本后刷新页面，修改 `.sculta` 模型后重启预览。按 **Ctrl+C** 停止分享。只想在本机预览时，用 `wgl dev`。

默认模板是[递杯子](examples/skit/README.md)，也可以试试木偶剧[借来的光](examples/show/README.md)。要创建 Chomp! 追逐游戏，用 `wgl create ../chomp --2d` 创建 Canvas 版，或用 `wgl create ../chomp --3d` 创建 Three.js 版。[观看 Chomp! 演示](docs/chomp.mp4)

## 用智能体修改游戏

停止预览，留在 `handoff` 目录。在当前终端启动 `codex` 或 `claude`。使用 Codex 时，在请求开头加上 `$web-game-lab`。使用 Claude Code 时，加上 `/web-game-lab`。

> 店员放低肩膀前，让他多朝旁边看一会儿。递杯子时保持杯把和手的位置对齐。重放两种结局，并展示两种手机屏幕宽度下的提示动作。

建模前，在 Codex 中使用 `$character-direction`，在 Claude Code 中使用 `/character-direction`。角色和茶杯模型在 `art/`，关节和握杯位置在 `src/stage.ts`，动作时序在 `src/script.ts`。

Web Game Lab 无需注册账号。所用智能体的额度限制和费用仍然适用。

## 测试与导出

在游戏目录里运行以下命令。浏览器只需安装一次。

```sh
wgl browsers
wgl check
wgl playtest
wgl critique
```

`check` 验证关节、握杯和重置。`playtest` 会构建短剧并重放两种结局，把截图和 `result.json` 保存到 `.scratch/playtest/<run>/`。`critique` 检查画面构图及操作按钮是否遮挡主体。操作手感还需要在真机上验证。

运行 `wgl build` 静态导出，然后通过 HTTP 提供 `dist/` 里的文件。安装 FFmpeg 后，运行 `wgl film --take handoff --out handoff.mp4` 将顺利递杯的结局导出为 1080 × 1920 竖屏短片。用 `--take spill` 可以导出茶洒出来的结局。

## 文档

[指南目录](docs/README.md#中文指南) · [三维示例](examples/README.zh-CN.md#试试立体小蜜蜂) · [素材格式](examples/README.zh-CN.md#使用自己的素材) · [常见问题](examples/README.zh-CN.md#预览与测试排错)

## 致谢

[Three.js](https://threejs.org/) 负责三维渲染，[Sculta](https://github.com/wrong-nebula/sculta) 用来生成小蜜蜂，[Playwright](https://playwright.dev/) 驱动浏览器测试。游戏使用的 Lilita One 字体由 Juan Montoreano 设计。

## 智能体指引

[工具包说明](AGENTS.md) · [功能地图](docs/feature-map.md) · [组件边界](docs/components.md) · [游戏说明](packages/game/AGENTS.md) · [智能体技能](skills/web-game-lab/SKILL.md)（均为英文）

## 开发

完成[安装](#安装)并安装 Playwright 浏览器后，保持网络连接，在仓库根目录运行以下命令。

```sh
bun run check
bun run test:e2e
```

第一条命令运行 Oxlint、Biome、类型检查、Chomp! 构建和单元测试。第二条命令在临时目录里创建默认短剧和两个 Chomp! 版本，验证浏览器操作和二维码预览。[工作区说明](examples/README.zh-CN.md#开发工具包)

## 许可证

原创代码和示例采用 [MIT 许可证](LICENSE)。字体的独立许可及模型、插图与音频来源见[素材清单](ASSETS.md)。
