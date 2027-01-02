---
version: alpha
name: Naiveit
description: A sunny naive painting around a live flock of carved sheep on a small round earth. Flat poster paint, thick ink lines, wonky corners, hard shadows and hand lettering.
colors:
  primary: "#FFC62E"
  on-primary: "#1E2B4F"
  paper: "#FFF6E0"
  card: "#FFEBBB"
  ink: "#1E2B4F"
  sun: "#FFC62E"
  poppy: "#E8432A"
  poppy-ink: "#C4301A"
  coral: "#FF8164"
  sky: "#8FD0EE"
  grass: "#7CCB62"
  leaf: "#2F8F5B"
  pink: "#F9B4C2"
  lilac: "#CDBDF5"
  cream: "#FFF1CF"
  note: "#FFF9EA"
  morning: "#FFDFA6"
  wood: "#B9793F"
  focus: "#2777AC"
  on: "#1E2B4F"
  painted: "#1E2B4F"
  muted: "#1E2B4FB8"
  night: "#172043"
  night-card: "#243166"
  night-shadow: "#0A1029"
  board: "#223A3A"
  chalk: "#F4F1DE"
  chalk-faint: "#F4F1DE99"
  chalk-sun: "#FFE08A"
  chalk-coral: "#FFB3A0"
  chalk-leaf: "#A9D9B4"
  frame: "#C98B4B"
  light:
    surface: "#FFF6E0"
    surface-container: "#FFEBBB"
    on-surface: "#1E2B4F"
    outline: "#1E2B4F"
    shadow: "#1E2B4F"
    muted: "#1E2B4FB8"
  dark:
    surface: "#172043"
    surface-container: "#243166"
    on-surface: "#FFF1CF"
    outline: "#FFF1CF"
    shadow: "#0A1029"
    muted: "#FFF1CFB8"
typography:
  code:
    fontFamily: ui-monospace
    fontSize: 13.5px
    fontWeight: 400
    lineHeight: 1.58
  lg:
    display:
      fontFamily: Darumadrop One
      fontSize: 73px
      fontWeight: 400
      lineHeight: 0.98
    headline-lg:
      fontFamily: Darumadrop One
      fontSize: 43px
      fontWeight: 400
      lineHeight: 1
    headline-md:
      fontFamily: Darumadrop One
      fontSize: 39px
      fontWeight: 400
      lineHeight: 1
    title-md:
      fontFamily: Darumadrop One
      fontSize: 26px
      fontWeight: 400
      lineHeight: 1
    wordmark:
      fontFamily: Darumadrop One
      fontSize: 30px
      fontWeight: 400
      lineHeight: 1
    button-lg:
      fontFamily: Darumadrop One
      fontSize: 21px
      fontWeight: 400
      lineHeight: 1
    button:
      fontFamily: Darumadrop One
      fontSize: 17px
      fontWeight: 400
      lineHeight: 1
    body-md:
      fontFamily: Shantell Sans
      fontSize: 17px
      fontWeight: 400
      lineHeight: 1.45
    label-md:
      fontFamily: Shantell Sans
      fontSize: 15px
      fontWeight: 600
      lineHeight: 1
    label-sm:
      fontFamily: Shantell Sans
      fontSize: 14px
      fontWeight: 600
      lineHeight: 1.15
    label-xs:
      fontFamily: Shantell Sans
      fontSize: 13px
      fontWeight: 800
      lineHeight: 1
    hand-lg:
      fontFamily: Gochi Hand
      fontSize: 22px
      fontWeight: 400
      lineHeight: 1.15
    hand-md:
      fontFamily: Gochi Hand
      fontSize: 21px
      fontWeight: 400
      lineHeight: 1.15
  sm:
    display:
      fontFamily: Darumadrop One
      fontSize: 41px
      fontWeight: 400
      lineHeight: 0.98
    headline-lg:
      fontFamily: Darumadrop One
      fontSize: 30px
      fontWeight: 400
      lineHeight: 1
    headline-md:
      fontFamily: Darumadrop One
      fontSize: 28px
      fontWeight: 400
      lineHeight: 1
    title-md:
      fontFamily: Darumadrop One
      fontSize: 16px
      fontWeight: 400
      lineHeight: 1
    wordmark:
      fontFamily: Darumadrop One
      fontSize: 24px
      fontWeight: 400
      lineHeight: 1
    button-lg:
      fontFamily: Darumadrop One
      fontSize: 18px
      fontWeight: 400
      lineHeight: 1
    button:
      fontFamily: Darumadrop One
      fontSize: 16px
      fontWeight: 400
      lineHeight: 1
    body-md:
      fontFamily: Shantell Sans
      fontSize: 16px
      fontWeight: 400
      lineHeight: 1.45
    label-md:
      fontFamily: Shantell Sans
      fontSize: 14.5px
      fontWeight: 600
      lineHeight: 1
    label-sm:
      fontFamily: Shantell Sans
      fontSize: 12.5px
      fontWeight: 600
      lineHeight: 1.15
    label-xs:
      fontFamily: Shantell Sans
      fontSize: 12.5px
      fontWeight: 800
      lineHeight: 1
    hand-lg:
      fontFamily: Gochi Hand
      fontSize: 18px
      fontWeight: 400
      lineHeight: 1.15
    hand-md:
      fontFamily: Gochi Hand
      fontSize: 17px
      fontWeight: 400
      lineHeight: 1.15
rounded:
  sm: 10px
  md: 18px
  lg: 26px
  full: 999px
spacing:
  tap: 44px
  line-thin: 2px
  line-small: 2.5px
  line: 3px
  line-frame: 4px
  page-max: 1320px
  sm:
    margin: 16px
    gutter: 22px
    panel-padding: 16px
    panel-gap: 16px
  lg:
    margin: 60px
    gutter: 49px
    panel-padding: 29px
    panel-gap: 37px
motion:
  press:
    duration: 120ms
    delay: 0ms
    timingFunction: ease
  strike:
    duration: 300ms
    delay: 0ms
    timingFunction: ease
  day-night:
    duration: 500ms
    delay: 0ms
    timingFunction: ease
  sun-rays:
    duration: 6000ms
    delay: 0ms
    timingFunction: steps(12)
components:
  page:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.on-surface}"
    typography: "{typography.lg.body-md}"
  page-night:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.on-surface}"
  page-muted:
    textColor: "{colors.muted}"
  page-muted-day:
    textColor: "{colors.light.muted}"
  page-muted-night:
    textColor: "{colors.dark.muted}"
  line-day:
    textColor: "{colors.light.outline}"
  line-night:
    textColor: "{colors.dark.outline}"
  shadow-day:
    backgroundColor: "{colors.light.shadow}"
  shadow-night:
    backgroundColor: "{colors.dark.shadow}"
  shadow-night-paint:
    backgroundColor: "{colors.night-shadow}"
  headline:
    textColor: "{colors.ink}"
    typography: "{typography.lg.display}"
  headline-word-poppy:
    textColor: "{colors.poppy}"
  headline-word-leaf:
    textColor: "{colors.leaf}"
  kicker:
    textColor: "{colors.poppy-ink}"
    backgroundColor: "{colors.paper}"
    typography: "{typography.lg.hand-md}"
  wordmark:
    textColor: "{colors.ink}"
    typography: "{typography.lg.wordmark}"
  caption:
    textColor: "{colors.ink}"
    backgroundColor: "{colors.paper}"
    typography: "{typography.lg.hand-lg}"
  button:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.lg.button}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 46px
  button-sun:
    backgroundColor: "{colors.sun}"
    textColor: "{colors.on}"
  button-big:
    backgroundColor: "{colors.sun}"
    textColor: "{colors.on}"
    typography: "{typography.lg.button-lg}"
    rounded: "{rounded.md}"
    padding: 15px
  button-morning:
    backgroundColor: "{colors.morning}"
    textColor: "{colors.on}"
  button-sky:
    backgroundColor: "{colors.sky}"
    textColor: "{colors.on}"
  button-pink:
    backgroundColor: "{colors.pink}"
    textColor: "{colors.on}"
  button-grass:
    backgroundColor: "{colors.grass}"
    textColor: "{colors.on}"
  button-coral:
    backgroundColor: "{colors.coral}"
    textColor: "{colors.on}"
  button-lilac:
    backgroundColor: "{colors.lilac}"
    textColor: "{colors.on}"
  button-ghost:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
  text-link:
    textColor: "{colors.ink}"
    backgroundColor: "{colors.card}"
    typography: "{typography.lg.label-md}"
    height: "{spacing.tap}"
  verb-tile:
    backgroundColor: "{colors.sun}"
    textColor: "{colors.on}"
    typography: "{typography.lg.title-md}"
    rounded: "{rounded.lg}"
    padding: 10px
  verb-tile-label:
    typography: "{typography.lg.label-sm}"
  verb-tile-number:
    typography: "{typography.lg.label-xs}"
  chip:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    typography: "{typography.lg.label-md}"
    rounded: "{rounded.full}"
    height: "{spacing.tap}"
  chip-on:
    backgroundColor: "{colors.pink}"
    textColor: "{colors.on}"
  panel:
    backgroundColor: "{colors.light.surface-container}"
    textColor: "{colors.light.on-surface}"
    rounded: "{rounded.lg}"
    padding: "{spacing.lg.panel-padding}"
  panel-night:
    backgroundColor: "{colors.dark.surface-container}"
    textColor: "{colors.dark.on-surface}"
  panel-title:
    typography: "{typography.lg.headline-md}"
  panel-night-paint:
    backgroundColor: "{colors.night-card}"
    textColor: "{colors.cream}"
  night-paint:
    backgroundColor: "{colors.night}"
    textColor: "{colors.cream}"
  section-title:
    textColor: "{colors.ink}"
    typography: "{typography.lg.headline-lg}"
  tally:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.on}"
    rounded: "{rounded.lg}"
  ticket:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
  ticket-tab-on:
    textColor: "{colors.poppy-ink}"
    backgroundColor: "{colors.paper}"
  blackboard:
    backgroundColor: "{colors.board}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.sm}"
  blackboard-frame:
    backgroundColor: "{colors.frame}"
  blackboard-title:
    backgroundColor: "{colors.board}"
    textColor: "{colors.chalk-sun}"
  blackboard-file:
    backgroundColor: "{colors.board}"
    textColor: "{colors.chalk-coral}"
  blackboard-comment:
    backgroundColor: "{colors.board}"
    textColor: "{colors.chalk-leaf}"
  blackboard-pill:
    backgroundColor: "{colors.board}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.full}"
  blackboard-pill-line:
    textColor: "{colors.chalk-faint}"
  blackboard-pill-on:
    backgroundColor: "{colors.chalk-sun}"
    textColor: "{colors.on}"
  code:
    backgroundColor: "{colors.board}"
    textColor: "{colors.chalk}"
    typography: "{typography.code}"
  step-card:
    backgroundColor: "{colors.sun}"
    textColor: "{colors.on}"
    rounded: "{rounded.lg}"
    padding: 17px
  step-card-quote:
    backgroundColor: "{colors.note}"
    textColor: "{colors.on}"
  pill:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.lg.label-md}"
    rounded: "{rounded.full}"
    height: "{spacing.tap}"
  sign:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.painted}"
    rounded: "{rounded.lg}"
  sign-rule:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.poppy-ink}"
  sign-post:
    backgroundColor: "{colors.wood}"
  painting-frame:
    backgroundColor: "{colors.poppy}"
    rounded: "{rounded.lg}"
  focus-ring:
    textColor: "{colors.focus}"
---

# Naiveit design standard

Read this before you change how a Naiveit page looks, and copy parts from the kit instead of drawing new ones. The kit is one page, `@site/kit.html`, built from the same stylesheets as the landing page.

The tokens above are the values. `site/tokens.css` holds the same colours as CSS custom properties with the same names (`sun` is `--sun`), and `site/design.test.ts` fails when the two disagree.

## Overview

Naiveit is a toolkit for carving small wooden puppets with words. Its page is a naive painting: the kind a self-taught Sunday painter makes, where the sun has a face and birds are two strokes of ink. The flock and its small round earth stand in that painting as real 3D objects.

Five habits make the look. Keep all five.

1. **Flat paint.** One solid colour per shape. No soft gradients, no blur, no glass. A pattern of hard-edged dots, like the painting's frame, is paint.
2. **An ink line round everything.** 3 px navy, like a felt pen.
3. **A hard shadow.** The same navy, pushed down and to the right, with no softness.
4. **Nothing quite straight.** Corners are uneven and small parts sit a degree or two off level.
5. **Hand lettering.** Chunky brush capitals for titles, a marker hand for everything you read.

The painting is naive. The sheep keep their own paint and finish. Their light follows the time of day in the painting. The page frames them; it never restyles them.

The mood is deadpan. The page is bright and the staff are unimpressed.

## Colors

Poster paint on milk paper. There are few colours and each has a job.

- **Paper (#FFF6E0)** is the page. **Card (#FFEBBB)** is any container on it.
- **Ink (#1E2B4F)** is all text, every outline and every shadow. There is no black and no grey.
- **Sun (#FFC62E)** is the primary colour: the main action on a screen, and the first verb.
- **Poppy (#E8432A)** is the loud red: one headline word, the painting's frame, the «it» of the wordmark. **Poppy ink (#C4301A)** replaces it for red text under 24 px, because poppy on paper is only 3.7 to 1.
- **Leaf (#2F8F5B)** is the second headline word and the painted trees.
- **Pink, sky, coral, grass and lilac** are fills. With sun they colour the six verb tiles, in that order: Animate sun, Dress pink, Move sky, Throw coral, Light grass, Make lilac. A verb keeps its colour wherever it appears.
- **Cream (#FFF1CF)** is the sign and the counters by day, and all text and lines at night. **Note (#FFF9EA)** is the slip of paper inside a step card. **Morning (#FFDFA6)** is the morning sky and its button. **Wood (#B9793F)** is the signpost.
- **Focus (#2777AC)** is the keyboard focus ring and nothing else.

Two rules hold in both modes.

- **Text on a colour fill is always ink** (`--on`). Never white on a colour.
- **Lines inside the painting are always ink** (`--painted`), also at night. A painting does not change its pen when the room goes dark.

The **night page** appears when the moon is up. Only the roles change: page night (#172043), containers night card (#243166), text and lines cream, shadows night shadow (#0A1029). Colour fills and the blackboard stay as they are. In CSS, use the role properties (`--bg`, `--card`, `--text`, `--line`, `--shadow`, `--muted`) for anything that must follow day and night, and the paint names for fills.

The **blackboard** has its own small palette: board (#223A3A), chalk (#F4F1DE) for text, chalk sun (#FFE08A) for the title, keywords and the chosen pill, chalk coral (#FFB3A0) for the file name, chalk leaf (#A9D9B4) for comments, and a wooden frame (#C98B4B). Chalk colours are used on the board only.

Muted text is ink at 72 % (`--muted`), for side notes only.

Swatches with contrast values: `@site/kit.html#colors`.

## Typography

Three faces with one job each, all OFL, loaded from Fontsource.

- **Darumadrop One** is the brush. Headline, titles, buttons, the wordmark and the sign. One weight. It is wide and loud, so keep it to a few words.
- **Shantell Sans** is the marker hand, and the working face. Body copy at 400, labels and links at 600, tiny numbers at 800. Anything a person must read to use the page is set in it.
- **Gochi Hand** is the scribble. It is for a voice: the kicker, the caption under the painting, a quote in a step card, the note on the blackboard. In the kit it also writes the short notes that name a group («Six things to try», and the row names «who», «wears» and «coat»). Words in it are never under 16 px, and it is never used for a button, a link, a chip or a tab. At 14 px it turns «GitHub» into «Gittub». The one exception is the single digit in a panel's number, which is 14 px on a phone.
- Code is the system monospace at 13.5 px, on the blackboard only.

Sizes are fluid. Each is a `clamp()` in `site/kit.css`; the tokens give the result at 1440 px (`lg`) and 390 px (`sm`). The headline runs from 41 px on a phone to 73 px on a laptop, body from 16 to 17 px.

Titles are sentence case and short. Display lines are set tight (0.98 to 1). Body is 1.45. Two words of the headline are coloured, poppy and leaf; no other text is coloured for decoration.

Specimens: `@site/kit.html#type`, `@site/kit.html#headline`, `@site/kit.html#kicker`, `@site/kit.html#wordmark`.

## Layout

One column of content, at most 1320 px wide, with 4 % of the screen free on each side.

- **Above 860 px** the hero is two columns: words on the left, the painting on the right, 49 px apart. The words are centred against the painting, its caption and the time buttons.
- **At 860 px and below** everything is one column in this order: words, painting, caption, time buttons, then the Make panel.
- The landing page shows no verb tiles, chips, gesture cards, counters, sign, cue strip, blackboard or dialog today. The kit keeps those parts for later pages.
- Panels, the blackboard and the step cards span the full column.
- A panel is two columns (the sentence, then the toys) above 860 px and one below, with 29 px of padding on a laptop and 16 px on a phone.
- Every control is at least 44 px high and 44 px wide (`tap`). Buttons are 46 px high.
- Nothing scrolls sideways at 320 px. Long words and links must wrap.

The page is checked at 1440, 1024, 900, 390, 372 and 342 px.

**The painting has fixed geometry.** `.scene` is 3 to 2. In `site/flock.ts` the earth has radius 7.8 and its top is at the origin. The 36° camera at `(0, 1.25, 8.2)` looks at `(0, 0.15, 0)`. A held sheep follows the point where the pointer ray meets a shell above the earth. Push up past the top of the hill to carry it just behind the last visible row. So `.scene` and its ancestors are never rotated, scaled or clipped. The frame is drawn outside it. Decoration goes in the scenery layer, which clips itself.

## Elevation & Depth

There is one kind of depth: a flat shadow in the line colour, down and to the right, with zero blur. A bigger thing casts a longer one.

| Part | Shadow |
| --- | --- |
| Sign | 3 px right, 3 px down |
| Button, verb tile | 4 px, 5 px |
| Step card | 5 px, 6 px |
| Panel, blackboard | 6 px, 7 px |
| Painting | 7 px, 9 px |

Pressing a thing pushes it into its shadow: it moves 3 px right and 4 px down and the shadow shrinks to 1 px. Hovering lifts it 1 px and 2 px and the shadow grows to 6 px and 8 px. A selected verb tile stays pressed. A ghost button has a dashed line and no shadow at rest; it lifts and gets the hover shadow like any other button.

Never use a blurred shadow, a gradient or a translucent layer to show depth. Pills are flat: a line and no shadow. A chip is flat until it is on, when it gets a small shadow of 2 px and 3 px.

The paper grain is a noise layer over the page at 10 % that multiplies. It sits under the stage canvas, so the sheep keep their own paint.

Samples: `@site/kit.html#shapes`.

## Shapes

Every box is drawn by hand, so its four corners differ. The `rounded` tokens give the nominal corner; the real shapes are four CSS properties in `site/tokens.css`, and three more that the big containers write out in `site/kit.css`. Use one of these seven, never a single radius and never an eighth shape.

| Shape | Nominal | Used for |
| --- | --- | --- |
| `--r1` | 18 px (`md`) | Buttons |
| `--r2` | 18 px (`md`) | `--r1` turned round: the odd verb tiles and the quote in a step card |
| `--r3` | 26 px (`lg`) | The even verb tiles, step cards, the ticket, gesture cards, counters, the sign |
| `--pill` | 999 px (`full`) | Chips and pills |
| `22px 34px 20px 30px / 30px 20px 34px 22px` | 26 px (`lg`) | Panels and the dialog |
| `18px 30px 16px 26px / 26px 16px 30px 18px` | 26 px (`lg`) | The painting's frame |
| `10px 16px 9px 14px` | 10 px (`sm`) | The blackboard, the scenery inside the frame, the video in the dialog |

- Lines are 3 px. Small parts use a thinner one: 2.5 px on chips, pills, gesture cards and the quote in a step card, and 2 px on the blackboard's pills. The painting's frame is 4 px. A dashed line means «optional» or «not available».
- Buttons, verb tiles and step cards tilt between 0.5 and 1.5 degrees, each a different way from its neighbour. Set it with `--tilt`. A few small things lean further, and always the same way: the kicker, the counters and the two coloured headline words by 2 degrees, the sign by 3, the head in the wordmark by 4 and the number in a panel title by 6. Text blocks, panels and the painting stay level.
- Icons are line drawings on a 24 px grid, in the text colour, with 2.4 px strokes and round ends. No filled icons and no emoji.
- The divider under the header is a hand-drawn wave (`@site/kit.html#squiggle`), never a straight rule.
- A chosen thing gets a hand-drawn tick in a circle at its top right corner.

## Motion & Micro-interaction

Things move the way a cut-out moves: quickly, and in steps.

- **Press** (120 ms): buttons and tiles shift into their shadow and back.
- **Strike** (300 ms): the line through «don't» on the sign draws from left to right.
- **Day and night** (500 ms): page and text colours cross-fade when the sun goes under the grass.
- **The sun's rays** turn once in 6 seconds in 12 steps. The sun and the clouds «boil»: their outline switches between three drawings every 420 ms, only while the painting is on screen.
- The 3D scene moves the flock. Keep that motion out of CSS.

Nothing else loops. No parallax, no scroll-triggered entrances, no easing curves that show off.

With `prefers-reduced-motion`, every transition and animation is off and the boil stops. Time changes are immediate. Poking and catching are off, and the films wait for a press.

Samples: `@site/kit.html#motion`.

## Voice & Content Strategy

- **Tone:** deadpan, short and a little put-upon. The sheep are staff. Their captions include «Sixty-seven staff. All asleep on the job.», «Got one. Still asleep.» and «Night shift. Everyone is lying down.» No exclamation marks, no «awesome», no emoji.
- **The page talks to the visitor in plain words.** One idea per sentence. Say what the thing does: «Drag it across the sky, or pick a time.»
- **Capitalisation:** sentence case everywhere. The name is one word, **Naiveit**; in the wordmark «it» takes the second colour so it reads «naive it». Never NaiveIT or Naive IT.
- **The six verbs** on the tiles are one word each, in this order, and always the same words: Animate, Dress, Move, Throw, Light, Make. A new capability joins as a seventh verb only if a visitor can try it on the page.
- **Buttons** name what happens: «Make a puppet →», «Copy prompt». A link that leaves the page ends in ↗, one that scrolls down ends in ↓.
- **Captions** appear in curly quotes, added by the stylesheet. Write the line without them.
- **Numbers:** counters are three digits with leading zeros (`001`). Weights and seconds are written as the code has them (`0.78`, `6.9 s`).
- **When something is missing,** say what and what to do: «The live flock is unavailable. Reload in a browser with WebGL enabled.»
- **Prompts** for agents are shown whole, in the ticket, and can be copied with one button.
- **Code** on the blackboard is real source, cut from the repository at build time. Never paste a simplified version.

## Components

Every part lives in the kit with all its states and its markup. Copy the markup; the classes come from `site/kit.css`. The site has no framework, so a part is HTML plus those classes.

- **Wordmark** → `@site/kit.html#wordmark` — the stage keeper's head and the name. The image comes first.
- **Kicker** → `@site/kit.html#kicker` — one scribbled line above a headline, tilted 2 degrees, in poppy ink.
- **Headline** → `@site/kit.html#headline` — two lines, two coloured words.
- **Button** → `@site/kit.html#button` — sun by default; another fill through `--c`. `.big` for the one main action, `.ghost` for the way out (Reset). A toggle uses `aria-pressed` and stays pressed.
- **Text link** → `@site/kit.html#text-link` — label weight with a wavy underline, for «peek at the code ↓». Footer links have the same weight and a plain underline.
- **Verb tile** → `@site/kit.html#verb-tile` — number, verb, three words of what you do, a line icon. Six colours. The chosen one is pressed and ticked.
- **Chip** → `@site/kit.html#chip` — a small toggle for one option of many (the wardrobe). Off is clear, on takes its row's fill through `--c`, unavailable is dashed with the reason in the label.
- **Panel** → `@site/kit.html#panel` — the container for one verb: numbered title, one or two sentences, a link to the code, then the toys.
- **Tally** → `@site/kit.html#tally` — a three-digit counter on cream, tilted 2 degrees, with its label underneath.
- **Gesture card** → `@site/kit.html#gesture-card` — an icon, what to do, what happens.
- **Ticket** → `@site/kit.html#ticket` — tabs, a prompt to copy, a stub with the copy button, separated by a dashed tear line.
- **Blackboard** → `@site/kit.html#blackboard` — the only dark surface by day. Title and note on the left, pills that choose an excerpt, file name and source on the right.
- **Step card** → `@site/kit.html#step-card` — a numbered step with a quote on a slip of note paper. Three in a row, each a different fill and tilt.
- **Pill** → `@site/kit.html#pill` — an outlined link to something elsewhere.
- **Caption** → `@site/kit.html#caption` — the line the staff say, under the painting.
- **Sign** → `@site/kit.html#sign` — the house rule. A sign placed in a painting keeps its colours at night.
- **Painting** → `@site/kit.html#painting` — poppy frame with dots, scenery drawn by `site/scenery.ts`, and the flock on its earth. The same `lookAt(t, night)` value in `site/light.ts` paints the sky, sets the key and fill lights on the flock and tints the grass.
- **Dialog** → `@site/kit.html#dialog` — a card over a dimmed page, for the recorded clip.
- **Squiggle** → `@site/kit.html#squiggle` — the wavy divider.
- **Focus** → `@site/kit.html#focus` — a 3 px focus-blue outline, 4 px away from the part, on every control.

### Adding a part

1. Look for it in the kit first. Most new needs are an existing part with another fill.
2. If it is new, build it from the five habits: a flat fill, a 3 px line in `--line`, a hard shadow in `--shadow`, one of the corner shapes, text in `--on` or `--text`.
3. Put its rules in `site/kit.css`, add a section to `site/kit.html` with every state, and add a line to the list above. The drift test fails until both are there.
4. Page-specific placement goes in that page's own stylesheet, not in the kit.

### Using the kit on another page

Link `tokens.css` and `kit.css`, set `body.night` for the night page, and write the page's own layout in its own file. Do not copy colour values; read the properties.

## Do's and Don'ts

- Do give every box a 3 px ink line and a hard shadow. Don't use blur, gradients, glass or glow.
- Do keep ink as the only dark. Don't add black, grey or a second dark colour.
- Do put ink text on colour fills. Don't put white or cream text on a colour.
- Do use poppy ink for small red text. Don't set poppy under 24 px.
- Do keep one sun button as the main action of a screen. Don't line up two big buttons.
- Do let neighbours tilt different ways by a degree or so. Don't tilt text blocks, panels, or anything that holds the painting.
- Do set instructions in Shantell Sans. Don't use Gochi Hand under 16 px or for anything a person must operate.
- Do keep the models' own paint and finish. Don't recolour or outline them. Let the light follow the time of day.
- Do keep the paper grain under the stage canvas. Don't lay textures or filters over the models.
- Do draw scenery as flat SVG shapes with ink lines. Don't use generated or photographic backdrops.
- Do keep the painting's box untransformed and unclipped. Don't rotate or scale `.scene` or its ancestors.
- Do show real source on the blackboard. Don't write sample code by hand.
- Do write captions as the staff would: dry and short. Don't use exclamation marks or emoji.
- Do check a change at 1440, 1024, 900, 390, 372 and 342 px, by day and by night, with the keyboard, and with reduced motion. Don't ship a control under 44 px high or a page that scrolls sideways.

## Checks

Run these before you say a visual change is done.

```bash
cd site && bun run test                  # unit tests, drift test, build, smoke test in Chromium and WebKit
npx @google/design.md@0.5.0 lint DESIGN.md   # from the repository root: format, references, contrast
```

The linter must be 0.5.0 or later. Older versions do not know grouped typography or motion tokens and report them as errors.

The drift test (`site/design.test.ts`) compares the colours in this file with `site/tokens.css`, `site/public/palette.css` and the table in `site/BRAND.md`, and checks that every kit reference here exists in `site/kit.html`. Change a colour in all of them together. The Pages workflow runs it on every push to `main` that touches this file or `site/`.

Then look at it: open the page and the kit at the six widths above, switch to night, tab through the controls, and turn on reduced motion.
