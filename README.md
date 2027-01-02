# Naiveit

*naive it* (verb): to carve it, paint it bright, and throw it across the room.

[![Naiveit: a flock of sheep on a small round earth](site/public/banner.png)](https://0xroylee.github.io/naiveit/)

**Try it first.** Open [the flock](https://0xroylee.github.io/naiveit/) in your browser. Pick up a sheep and throw it, poke one to start a wave, or drag the sun across the sky. There is nothing to install.

[简体中文](README.zh-CN.md)

Naiveit is a workshop for puppet characters.

You tell an AI helper who you want, such as a sleepy baker with a floury apron. The helper carves the puppet, paints it, and stands it on a little stage in your browser.

The puppet is a character you keep. It has joints, a face, clothes and things to carry. Naiveit saves each choice in the puppet's folder. Open the folder next week and give it another coat, hand it a parcel, teach it a nervous bow, or change the light. Everything you did not mention stays as it was.

You don't need to draw or model anything. You describe the puppet, look at it, and say what to change.

Naiveit is free. Your AI helper's normal usage limits and charges still apply.

## What you need

Install these first.

| What | Why |
| --- | --- |
| [Git](https://git-scm.com/downloads) | Downloads Naiveit |
| [Bun](https://bun.sh/docs/installation) 1.4.4 or newer | Runs Naiveit |
| [Node.js](https://nodejs.org/) 22.18 or newer, or 24 LTS | Runs the preview page |
| [Claude Code](https://claude.com/claude-code) or [Codex](https://github.com/openai/codex) | The AI helper that makes your puppet |

Install these later, only if you need them.

| What | When |
| --- | --- |
| Test browsers | Making pictures and videos of your puppet, and checking it at phone sizes. Your AI helper installs them when it needs them. If you work by hand, run `naiveit browsers` once. |
| [FFmpeg](https://ffmpeg.org/download.html) | Saving your puppet as a video |

Bigger projects use a few more tools. [Advanced](docs/advanced.md#extra-tools) lists them.

<a name="quick-start"></a>
<a name="start-with-a-prompt"></a>
<a name="use-with-an-agent"></a>

## Make your first puppet

### 1. Open an empty folder

Make a new, empty folder. Open it in the Claude Code or Codex app, or go into it in a terminal and run `claude` or `codex`.

### 2. Paste this

```text
Install https://github.com/0xroylee/naiveit in this workspace.
Follow skills/naiveit/SKILL.md in the checkout to set up the tools.
Then help me create my first character.
```

The helper downloads Naiveit into the folder and sets it up. It may ask before it runs a command. Say yes.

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

Next time, open your puppet's folder in your helper. Start your message with `/naiveit` in Claude Code or `$naiveit` in Codex.

<a name="install"></a>
<a name="run-from-this-checkout"></a>

## Make one by hand

You can also make a puppet without an AI helper.

### 1. Install Naiveit once

Open a terminal and run:

```sh
git clone https://github.com/0xroylee/naiveit.git
cd naiveit
bun install --frozen-lockfile
bun run pack:cli && bun add -g ./naiveit-0.2.0.tgz
naiveit --help
```

If the last line says `command not found`, read [The terminal can't find naiveit](examples/README.md#if-the-terminal-cannot-find-naiveit).

### 2. Make a puppet

Step out of the `naiveit` folder, then make the puppet beside it:

```sh
cd ..
naiveit character create mypuppet
cd mypuppet
naiveit dev --lan
```

You can replace `mypuppet` with another name. Use lowercase letters and numbers, with single hyphens between words and no spaces.

### 3. Play with it

Scan the QR code in your terminal with a phone on the same Wi-Fi, or open the printed link on this computer. The page is your puppet's studio. **Cast** changes the body and clothes, **Carve** reshapes the cap, **Light** changes the light and the ground, and **Acting** picks a move. Press **Play** to watch it.

Press **Ctrl+C** in the terminal to stop.

## Performance benchmark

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
