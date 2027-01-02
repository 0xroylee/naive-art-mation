# Naiveit

*naive it*（动词）：把它雕出来，涂上鲜亮的颜色，再扔到房间另一头。

[![Naiveit：小小圆地球上的一群羊](site/public/banner.png)](https://0xroylee.github.io/naiveit/)

**先玩一下。** 在浏览器里打开[羊群](https://0xroylee.github.io/naiveit/)。把一只羊拎起来扔出去，戳一下让整群羊跳起来，或者拖着太阳在天上走。什么都不用装。

[English](README.md) · [日本語](README.ja.md)

Naiveit 是一间木偶角色工作坊。

你告诉 AI 助手想要谁，比如一个围裙上沾着面粉、总犯困的面包师。助手就把木偶雕出来、上好颜色，放到浏览器里的小舞台上。

做出来的木偶是一个留得住的角色。它有关节、有脸、有衣服，还有能拿在手里的东西。每一项选择 Naiveit 都存在木偶自己的文件夹里。下周再打开这个文件夹，可以给它换件外套、递给它一个包裹、教它紧张地鞠个躬，或者换一种光。你没提到的地方都保持原样。

你不用会画画，也不用会建模。说出想要的样子，看一眼，再说哪里要改。

Naiveit 本身免费。AI 助手自己的用量限制和费用照常计算。

<a name="环境要求"></a>
<a name="安装"></a>
<a name="不用助手自己动手"></a>

## 需要安装什么

准备好 [Git](https://git-scm.com/downloads) 和 [Node.js](https://nodejs.org/) 22.18 或更高版本（含 npm 和 npx）。想用 AI 助手改木偶，再装 [Codex](https://github.com/openai/codex) 或 [Claude Code](https://claude.com/claude-code)。

## 一条命令创建木偶

在准备存放项目的文件夹里打开终端，运行这条命令。

```sh
npx github:0xroylee/naiveit
```

命令会新建 `mypuppet` 文件夹，放入快递员木偶和工作室，并在里面安装 Bun、Naiveit 命令行工具和 AI 助手技能。如果文件夹已存在，命令会停止。想换个名字，可以运行 `npx github:0xroylee/naiveit pip`。

用 Codex 或 Claude Code 打开 `mypuppet`，试着说「给快递员换一件蓝外套，保留帽子」。也可以直接预览。

```sh
cd mypuppet
npm run dev
```

打开终端显示的链接。在 **Cast** 里换装，在 **Carve** 里改帽子，在 **Light** 里调光。选好 **Acting** 里的动作后，按 **Play**。按 **Ctrl+C** 停止预览。想在同一 Wi-Fi 下用手机扫码预览，运行 `npm run naiveit -- dev --lan`。

在 **Cast** 中点击 **Proof saved recipe**，就能查看按已保存配方制作的木偶。[Sculta](https://github.com/wrong-nebula/sculta) 通过 WebAssembly 在浏览器中生成零件，Three.js 添加表面细节，并导出带关节的 GLB 模型或三个角度的 PNG 预览图。无需安装 Blender。

如果已经安装了 [Bun](https://bun.sh/) 1.4.4 或更高版本，可以从 [npm](https://www.npmjs.com/package/naiveit) 全局安装 `naiveit`，在任意文件夹中使用。

```sh
npm install -g naiveit
naiveit
```

运行 `naiveit character create mypuppet` 即可创建工作室项目。详见[全局安装（英文）](docs/advanced.md#install-the-cli-globally)。

<a name="快速开始"></a>
<a name="用智能体修改游戏"></a>
<a name="做第一个木偶"></a>

## 让 AI 助手从头开始

如果想让助手从空文件夹开始搭建项目，先装好 [Bun](https://bun.sh/docs/installation) 1.4.4 或更高版本。已经有了 `mypuppet` 文件夹，可以直接[接着改](#接着改)。

### 1. 打开一个空文件夹

新建一个空文件夹。在 Claude Code 或 Codex 应用里打开它，或在终端里进入这个文件夹，运行 `claude` 或 `codex`。

### 2. 粘贴这段话

```text
Install https://github.com/0xroylee/naiveit in this workspace.
Follow skills/naiveit/SKILL.md in the checkout to set up the tools.
Then help me create my first character.
```

助手会把 Naiveit 下载到这个文件夹并装好。它运行命令前可能会先问你。

### 3. 回答助手的问题

助手会问你想做谁，也可能再问它身上最显眼的是什么。每个问题说几个词就够了。说「surprise me」就让助手自己决定。

### 你会得到

- 一个放着你的木偶的文件夹，它的身体、衣服和动作都存在里面
- 一张从几个角度看木偶的图
- 一个在浏览器里看木偶的链接

## 接着改

留在同一个对话里，直接说你想要什么。

| 想要 | 告诉助手 |
| --- | --- |
| 改样子 | 要改哪里、哪里保持不变 |
| 换装 | 要换哪一件，比如外套或包裹 |
| 让它动 | 木偶做什么、是什么心情 |
| 站到草地上 | 「让它站在草地上」，草会在鞋子周围分开 |
| 在手机上看 | 「打开手机预览，把二维码给我看」，然后用连着同一个 Wi-Fi 的手机扫码 |
| 导出游戏模型 | 「先看看粘土风格的邮差，再导出游戏模型。」浏览器可直接生成木雕、粘土、毛毡和复古玩具四种风格的[预览图和 GLB 模型](docs/commands.md#finish-a-puppet-for-a-game)。 |
| 存成视频 | 「把它存成视频」，需要先装 FFmpeg |

下次打开木偶所在的文件夹，在 Claude Code 里用 `/naiveit` 开头，或在 Codex 里用 `$naiveit` 开头。

## 性能基准测试

[《Zero to sheeeeep》](examples/zero-to-sheep/) 每 31 秒循环一次，羊群从 1 只增加到 67 只。这次测试用的是 #28 引入球形地面之前的优化版。我们在 Apple M4 上用桌面版 Chromium 145 以 1080 × 1920 播放，平均帧率为 **60.00 FPS**，最慢的 10 秒平均为 **59.91 FPS**。

![每 5 秒采样一次。从上到下依次为帧率、浏览器每帧耗时和 JavaScript 堆内存。黄色区域为预热阶段。](docs/performance/flock.svg)

**15 分钟的总时限**包括环境准备、31 秒预热和 14 分 20 秒的正式采样。采样开始和结束时各做了一次垃圾回收，回收后的 JavaScript 堆内存分别为 **6.08 MiB** 和 **6.07 MiB**。

[每 5 秒的采样数据（CSV）](docs/performance/flock.csv) · [复现测试（英文）](docs/performance.md#reproduce-the-flock-benchmark)

<a name="文档"></a>
<a name="开发"></a>

## 了解更多

- [名词解释（英文）](docs/glossary.md)说明 Sculta、Studio、base、take 等名字的意思。
- [全部命令（英文）](docs/commands.md)列出所有 `naiveit` 命令。
- [进阶说明（英文）](docs/advanced.md)讲现成的小游戏、把木偶放进自己的应用、测试与导出，以及怎么修改 Naiveit 本身。
- [常见问题](examples/README.zh-CN.md#预览与测试排错)在安装或预览出错时用。
- [指南目录](docs/README.md#中文指南)列出仓库里的所有指南。

## 致谢

分享链接的设计灵感来自 [Claymation](https://github.com/fournarin/claymation)。[Three.js](https://threejs.org/) 负责画出三维场景，[Sculta](https://github.com/wrong-nebula/sculta) 负责构建模型，[Playwright](https://playwright.dev/) 驱动测试浏览器。小游戏 *Chomp!* 使用的 Lilita One 字体由 Juan Montoreano 设计。

## 许可证

原创代码和示例采用 [MIT 许可证](LICENSE)。字体的独立许可及模型、插图与音频来源见[素材清单](ASSETS.md)。
