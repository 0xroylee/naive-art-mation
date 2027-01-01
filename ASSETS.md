# Asset inventory

Original project code and examples are covered by the [MIT License](LICENSE). Fonts retain the separate licenses listed below.

The repository started from the Web Game Lab checkout at `ac960ef` and its local story examples. The editable sources are included alongside the examples.

| Asset | Source and build |
| --- | --- |
| FREEZE | Shared MakeHuman rigs exported with MPFB using [cast.py](packages/cli/art/cast.py) and [hand.py](packages/cli/art/hand.py). The [FREEZE receipt](games/freeze/receipt.json) records the packed models and their checksums. Preserve the applicable asset terms when reusing a cast. |
| Carved actors, accessories and scenery | The examples include their Sculta recipes and Three.js scene code. The build generates the runtime models locally. |
| Inspector and stamp | The inspector GLB is authored by [the included Python exporter](examples/humanoid/art/author_actor.py). The stamp builds from Sculta. |
| Studio comparison | The project owner's [original cast lineup](examples/studio/art/reference.png) is the source for the comparison view. It is copied into generated studio projects. |
| Borrowed Light | [The six-second score](examples/show/public/audio/borrowed-light.mp3) was generated for this project with Sound. It is bundled in the show. |
| Chomp and Buddy | Legacy Web Game Lab examples include the fox SVG, game previews and the recorded Chomp demo. |
| Lilita One | The Chomp title font by Juan Montoreano carries the [SIL Open Font License 1.1](packages/game/src/font-license.txt). |
| Noto Sans TC and JP | The episode builds renamed subsets from [pinned source fonts](examples/episode/fonts/SOURCES.md) and copies their [SIL Open Font License 1.1](examples/episode/fonts/OFL.txt). |
| Website stage and logo | The theatre backdrop was generated for this site with OpenAI image generation. The stage keeper is an original SVG. The banner and fallback render the Studio actors in Chromium. |
| Website fonts | Fontsource packages include the SIL Open Font Licenses for [Londrina Solid](site/public/londrina-solid-OFL.txt), [Alfa Slab One](site/public/alfa-slab-one-OFL.txt), [EB Garamond](site/public/eb-garamond-OFL.txt) and [Courier Prime](site/public/courier-prime-OFL.txt). |
