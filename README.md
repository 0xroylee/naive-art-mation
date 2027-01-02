# Naiveit

*naive it* (verb): to carve it, paint it bright, and throw it across the room.

[![Naiveit: a flock of sheep on a small round earth](site/public/banner.png)](https://0xroylee.github.io/naiveit/)

**Try it first.** Open [the flock](https://0xroylee.github.io/naiveit/) in your browser. Pick up a sheep and throw it, poke one to start a wave, or drag the sun across the sky. There is nothing to install.

[简体中文](README.zh-CN.md) · [日本語](README.ja.md)

Naiveit is a workshop for puppet characters.

You tell an AI helper who you want, such as a sleepy baker with a floury apron. The helper carves the puppet, paints it, and stands it on a little stage in your browser.

The puppet is a character you keep. It has joints, a face, clothes and things to carry. Naiveit saves each choice in the puppet's folder. Open the folder next week and give it another coat, hand it a parcel, teach it a nervous bow, or change the light. Everything you did not mention stays as it was.

You don't need to draw or model anything. You describe the puppet, look at it, and say what to change.

Naiveit is free. Your AI helper's normal usage limits and charges still apply.

<a name="install"></a>
<a name="quick-start"></a>
<a name="make-one-by-hand"></a>

## What you need

Install [Git](https://git-scm.com/downloads) and [Node.js](https://nodejs.org/) 22.18 or later with npm and npx. For help editing your puppet, use [Codex](https://github.com/openai/codex) or [Claude Code](https://claude.com/claude-code).

## Start with one command

Run this command in the folder where you keep your projects.

```sh
npx github:0xroylee/naiveit
```

This creates a new `mypuppet` folder with a courier puppet and its studio. It installs Bun, the Naiveit CLI and AI helper skills inside that project. Setup stops if the folder already exists. To choose another name, try `npx github:0xroylee/naiveit pip`.

Open `mypuppet` in Codex or Claude Code and ask “Give the courier a blue coat and keep the cap.” Or preview it yourself.

```sh
cd mypuppet
npm run dev
```

Open the link printed in the terminal. Change clothes in **Cast**, reshape the cap in **Carve** or set the scene in **Light**. Choose a move in **Acting** and press **Play**. Press **Ctrl+C** to stop. For a QR code to scan on the same Wi-Fi, run `npm run naiveit -- dev --lan`.

In **Cast**, choose **Proof saved recipe** to see the finished puppet. [Sculta](https://github.com/wrong-nebula/sculta) builds the parts in your browser using WebAssembly. Three.js adds the surface detail and exports a jointed GLB or a three-view PNG. You can do this without installing Blender.

<a name="run-from-this-checkout"></a>

Already have [Bun](https://bun.sh/) 1.4.4 or later? Install [`naiveit` from npm](https://www.npmjs.com/package/naiveit) to use the CLI in any folder.

```sh
npm install -g naiveit
naiveit
```

Run `naiveit character create mypuppet` to create a Studio project. See [global installation](docs/advanced.md#install-the-cli-globally) for details.

<a name="start-with-a-prompt"></a>
<a name="use-with-an-agent"></a>
<a name="make-your-first-puppet"></a>

## Start with an AI helper

Already have `mypuppet`? [Keep going](#keep-going) in that folder. To have your helper set up a checkout from scratch instead, install [Bun](https://bun.sh/docs/installation) 1.4.4 or newer first.

### 1. Open an empty folder

Make a new, empty folder. Open it in the Claude Code or Codex app, or go into it in a terminal and run `claude` or `codex`.

### 2. Paste this

```text
Install https://github.com/0xroylee/naiveit in this workspace.
Follow skills/naiveit/SKILL.md in the checkout to set up the tools.
Then help me create my first character.
```

The helper downloads Naiveit into the folder and sets it up. It may ask before it runs a command.

### 3. Answer its questions

The helper asks who to make. It may also ask what should stand out about them. A few words for each is enough. Say "surprise me" to let the helper choose.

### What you get

- A folder that holds your puppet. Naiveit saves its body, clothes and moves there.
- A picture of the puppet from several sides
- A link that shows the puppet in your browser

## Keep going

Stay in the same chat and say what you want.

| To | Tell the helper |
| --- | --- |
| Change the look | What to change and what to keep |
| Dress it | Which piece to swap, such as the coat or the parcel |
| Make it move | What the puppet does and how it feels |
| Stand it on grass | "Stand it in a meadow." The grass parts around its shoes. |
| See it on your phone | "Open the phone preview and show me the QR code." Scan it with a phone on the same Wi-Fi. |
| Save a video | "Save a video of it." This needs FFmpeg. |
| Try a game style | "Show me the courier in clay, then export it for my game." [Style proofs and GLB exports](docs/commands.md#finish-a-puppet-for-a-game) run locally in your browser for carved wood, clay, felt and vintage toy. |

Next time, open your puppet's folder in your helper. Start your message with `/naiveit` in Claude Code or `$naiveit` in Codex.

## Performance benchmark

For your own game, [measure live frames and inspect stalls](docs/performance.md#measure-a-running-game) with the checkout CLI. Run `naiveit benchmark` and `naiveit inspect` separately on the same build and inputs.

[Zero to sheeeeep](examples/zero-to-sheep/) builds a flock of 67 sheep every 31 seconds. We measured the optimized film before the round-earth update in #28. On an Apple M4, desktop Chromium 145 rendered that 1080 × 1920 version at **60.00 FPS** on average. The slowest 10 seconds averaged **59.91 FPS**.

![Five-second samples of frame rate, browser work per frame and JavaScript heap. Yellow marks warm-up.](docs/performance/flock.svg)

The **15-minute limit** included setup, 31 seconds of warm-up and 14 minutes 20 seconds of measurements. After garbage collection, the JavaScript heap measured **6.08 MiB** at the start and **6.07 MiB** at the end.

[Five-second samples (CSV)](docs/performance/flock.csv) · [Run the benchmark](docs/performance.md#reproduce-the-flock-benchmark)

<a name="docs"></a>
<a name="development"></a>
<a name="maintain-the-toolkit"></a>

## Learn more

- [Words we use](docs/glossary.md) explains Sculta, Studio, base, take and the other names.
- [All commands](docs/commands.md) lists every `naiveit` command.
- [Advanced](docs/advanced.md) covers ready-made games, puppets in your own app, tests and export, and work on Naiveit itself.
- [Fix a problem](examples/README.md#preview-and-test-problems) helps when setup or the preview fails.
- [All guides](docs/README.md) links every guide in the repo.

## Thanks

[Claymation](https://github.com/fournarin/claymation) inspired the share links. [Three.js](https://threejs.org/) draws the 3D scenes, [Sculta](https://github.com/wrong-nebula/sculta) builds the models, and [Playwright](https://playwright.dev/) runs the test browsers. Juan Montoreano designed the Lilita One typeface used by the *Chomp!* game.

## License

Original code and examples use the [MIT License](LICENSE). See the [asset inventory](ASSETS.md) for the separate font licenses and the sources of models, artwork and audio.
