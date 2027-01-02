# Naiveit

*naive it*（动词）：把它雕出来，涂上鲜亮的颜色，再扔到房间另一头。

[![Naiveit：小小圆地球上的一群羊](site/public/banner.png)](https://0xroylee.github.io/naiveit/)

**先玩一下。** 在浏览器里打开[羊群](https://0xroylee.github.io/naiveit/)。把一只羊拎起来扔出去，戳一下让整群羊跳起来，或者拖着太阳在天上走。什么都不用装。

[English](README.md)

Naiveit 是一间木偶角色工作坊。

你告诉 AI 助手想要谁，比如一个围裙上沾着面粉、总犯困的面包师。助手就把木偶雕出来、上好颜色，放到浏览器里的小舞台上。

做出来的木偶是一个留得住的角色。它有关节、有脸、有衣服，还有能拿在手里的东西。每一项选择 Naiveit 都存在木偶自己的文件夹里。下周再打开这个文件夹，可以给它换件外套、递给它一个包裹、教它紧张地鞠个躬，或者换一种光。你没提到的地方都保持原样。

你不用会画画，也不用会建模。说出想要的样子，看一眼，再说哪里要改。

Naiveit 本身免费。AI 助手自己的用量限制和费用照常计算。

<a name="环境要求"></a>

## 需要安装什么

先装好这些。

| 软件 | 用途 |
| --- | --- |
| [Git](https://git-scm.com/downloads) | 下载 Naiveit |
| [Bun](https://bun.sh/docs/installation) 1.4.4 或更新 | 运行 Naiveit |
| [Node.js](https://nodejs.org/) 22.18 或更新，或 24 LTS | 运行预览页面 |
| [Claude Code](https://claude.com/claude-code) 或 [Codex](https://github.com/openai/codex) | 帮你做木偶的 AI 助手 |

下面这些用到时再装。

| 软件 | 什么时候需要 |
| --- | --- |
| 测试浏览器 | 给木偶拍图、录视频，以及在手机尺寸下检查它。AI 助手需要时会自己装；自己动手时运行一次 `naiveit browsers`。 |
| [FFmpeg](https://ffmpeg.org/download.html) | 把木偶存成视频 |

更大的项目还会用到几样工具，见[进阶说明（英文）](docs/advanced.md#extra-tools)。

<a name="快速开始"></a>
<a name="用智能体修改游戏"></a>

## 做第一个木偶

### 1. 打开一个空文件夹

新建一个空文件夹。在 Claude Code 或 Codex 应用里打开它，或在终端里进入这个文件夹，运行 `claude` 或 `codex`。

### 2. 粘贴这段话

```text
Install https://github.com/0xroylee/naiveit in this workspace.
Follow skills/naiveit/SKILL.md in the checkout to set up the tools.
Then help me create my first character.
```

助手会把 Naiveit 下载到这个文件夹并装好。它运行命令前可能会先问你，选允许就行。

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
| 存成视频 | 「把它存成视频」，需要先装 FFmpeg |

下次打开木偶所在的文件夹，在 Claude Code 里用 `/naiveit` 开头，或在 Codex 里用 `$naiveit` 开头。

<a name="安装"></a>

## 不用助手，自己动手

不用 AI 助手也能做木偶。

### 1. 安装 Naiveit（只需一次）

打开终端，运行：

```sh
git clone https://github.com/0xroylee/naiveit.git
cd naiveit
bun install --frozen-lockfile
bun run pack:cli && bun add -g ./naiveit-0.2.0.tgz
naiveit --help
```

如果最后一行提示 `command not found`，看[终端找不到 naiveit](examples/README.zh-CN.md#终端找不到-naiveit)。

### 2. 做一个木偶

先离开 `naiveit` 文件夹，在它旁边做木偶：

```sh
cd ..
naiveit character create mypuppet
cd mypuppet
naiveit dev --lan
```

`mypuppet` 可以换成别的名字：只用小写英文字母和数字，单词之间用一个连字符，不要空格。

### 3. 玩起来

用连着同一个 Wi-Fi 的手机扫描终端里的二维码，或在这台电脑上打开终端打印的链接。打开的页面就是木偶的工作室：**Cast** 改身材和衣服，**Carve** 改帽子，**Light** 改光线和地面，**Acting** 选动作。按 **Play** 看它演。

在终端按 **Ctrl+C** 停止。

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
