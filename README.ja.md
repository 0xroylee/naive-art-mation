# Naiveit

*naive it*（動詞）：木を彫って、鮮やかに色を塗って、部屋の向こうへ放り投げること。

[![Naiveit：小さな丸い地球に集まる羊の群れ](site/public/banner.png)](https://0xroylee.github.io/naiveit/)

**まずは試してみてください。** ブラウザで[羊の群れ](https://0xroylee.github.io/naiveit/)を開いてみましょう。羊をつまんで投げたり、1 匹をつついて群れにウェーブを起こしたり、空の太陽をドラッグしたりできます。インストールは不要です。

[English](README.md) · [简体中文](README.zh-CN.md)

Naiveit は、木の人形でキャラクターをつくる工房です。

「小麦粉だらけのエプロンをつけた眠そうなパン屋さん」のように、つくりたいキャラクターを AI アシスタントに伝えると、木を彫って人形をつくり、色を塗って、ブラウザ上の小さなステージに立たせてくれます。

つくった人形は、そのまま手元に残るあなたのキャラクターです。関節や顔、服、持ち物まで備えていて、決めた内容はすべて人形のフォルダに保存されます。翌週またフォルダを開いて、別のコートを着せたり、小包を持たせたり、緊張した様子のお辞儀を覚えさせたり、ライティングを変えたりしても、触れていない部分はそのまま残ります。

絵を描いたり 3D モデリングをしたりする必要はありません。言葉で伝えて、できあがりを見て、直したいところを話すだけです。

Naiveit は無料です。AI アシスタントには通常の利用制限と料金が適用されます。

<a name="install"></a>
<a name="quick-start"></a>
<a name="make-one-by-hand"></a>

## 必要なもの

[Git](https://git-scm.com/downloads) と、npm・npx を含む [Node.js](https://nodejs.org/) 22.18 以降をインストールしてください。人形の編集を AI に手伝ってもらうには、[Codex](https://github.com/openai/codex) または [Claude Code](https://claude.com/claude-code) を使います。

## コマンドひとつで始める

プロジェクトをまとめているフォルダで、次のコマンドを実行します。

```sh
npx github:0xroylee/naiveit
```

配達員の木の人形とスタジオが入った `mypuppet` フォルダが新しく作られ、プロジェクト内に Bun、Naiveit CLI、AI アシスタント用スキルがインストールされます。同名のフォルダがすでにある場合、セットアップは中断されます。別の名前にしたいときは `npx github:0xroylee/naiveit pip` のように指定してください。

Codex や Claude Code で `mypuppet` を開き、「帽子はそのままで、配達員に青いコートを着せて」と頼んでみてください。自分でプレビューを開くこともできます。

```sh
cd mypuppet
npm run dev
```

ターミナルに表示されたリンクを開きます。**Cast** で服を着せ替え、**Carve** で帽子の形を整え、**Light** でライティングを調整できます。**Acting** で動きを選んで **Play** を押すと動き出します。終了するときは **Ctrl+C** を押してください。同じ Wi-Fi 上のスマホで読み取れる QR コードを表示するには、`npm run naiveit -- dev --lan` を実行します。

**Cast** で **Proof saved recipe** を選ぶと、保存したレシピの仕上がりを確認できます。[Sculta](https://github.com/wrong-nebula/sculta) が WebAssembly を使ってブラウザ内でパーツを作り、Three.js が表面の質感を加えます。関節付きの GLB モデルや 3 方向から見た PNG 画像を書き出せます。Blender のインストールは不要です。

<a name="run-from-this-checkout"></a>

[Bun](https://bun.sh/) 1.4.4 以降をお使いなら、[npm](https://www.npmjs.com/package/naiveit) から `naiveit` をグローバルにインストールすると、どのフォルダからでも使えます。

```sh
npm install -g naiveit
naiveit
```

`naiveit character create mypuppet` でスタジオのプロジェクトを作成できます。詳しくは[グローバルインストールの手順](docs/advanced.md#install-the-cli-globally)をご覧ください。

<a name="start-with-a-prompt"></a>
<a name="use-with-an-agent"></a>
<a name="make-your-first-puppet"></a>

## AI アシスタントと始める

すでに `mypuppet` がある場合は、そのフォルダで[そのまま続けてください](#keep-going)。リポジトリのセットアップから AI アシスタントに任せたい場合は、先に [Bun](https://bun.sh/docs/installation) 1.4.4 以降をインストールしておきます。

### 1. 空のフォルダを開く

新しい空のフォルダを作成します。Claude Code や Codex のアプリでそのフォルダを開くか、ターミナルでそのフォルダに移動して `claude` または `codex` を実行してください。

### 2. これを貼り付ける

```text
このワークスペースに https://github.com/0xroylee/naiveit をインストールしてください。
取得したリポジトリ内の skills/naiveit/SKILL.md に従ってツールをセットアップしてください。
そのあと、最初のキャラクターづくりを手伝ってください。
```

AI アシスタントがフォルダへ Naiveit をダウンロードしてセットアップします。コマンドを実行する前に確認を求められる場合があります。

### 3. 質問に答える

どんなキャラクターをつくりたいかを聞かれます。どんな特徴を際立たせたいかも聞かれることがあります。それぞれ一言二言で十分です。「おまかせ」と答えれば、AI アシスタントが選んでくれます。

### できあがるもの

- 人形をまとめたフォルダ（体・服・動きがすべてここに保存されます）
- いくつかの角度から撮った人形の画像
- ブラウザで人形を表示できるリンク

<a name="keep-going"></a>

## そのまま続ける

同じチャットのまま、やりたいことを伝えてみてください。

| やりたいこと | AI アシスタントへの伝え方 |
| --- | --- |
| 見た目を変える | 変えたいところと、そのまま残したいところを伝える |
| 着せ替える | コートや小包など、取り替えたいアイテムを指定する |
| 動かす | どんな動きを、どんな気持ちや雰囲気でするかを伝える |
| 草原に立たせる | 「草原に立たせて」と伝える。靴のまわりで草がふわりと分かれます。 |
| スマホで見る | 「スマホ用プレビューを開いて QR コードを見せて」と伝える。同じ Wi-Fi 上のスマホで読み取れます。 |
| 動画を保存する | 「動画として保存して」と伝える。FFmpeg が必要です。 |
| ゲーム向けスタイルを試す | 「配達員を粘土スタイルで見せてから、ゲーム用に書き出して」と伝える。[スタイルのプレビューと GLB 書き出し](docs/commands.md#finish-a-puppet-for-a-game)は、木彫り、粘土、フェルト、レトロなおもちゃの全 4 スタイルに対応し、ブラウザ内で完結します。 |

次回からは、AI アシスタントで人形のフォルダを開き、Claude Code なら `/naiveit`、Codex なら `$naiveit` を先頭につけて話しかけてください。

## パフォーマンスベンチマーク

[Zero to sheeeeep](examples/zero-to-sheep/) は、31 秒ごとに 67 匹の羊の群れをつくります。#28 の丸い地球アップデート前に最適化版ムービーを計測したところ、Apple M4 上のデスクトップ版 Chromium 145 で 1080 × 1920 版を平均 **60.00 FPS** で描画できました。フレームレートが最も低かった 10 秒間でも平均 **59.91 FPS** でした。

![フレームレート、1 フレームあたりのブラウザ処理時間、JavaScript ヒープの 5 秒間隔サンプル。黄色はウォームアップ区間を示す。](docs/performance/flock.svg)

制限時間の **15 分間** には、セットアップ、31 秒のウォームアップ、14 分 20 秒の計測が含まれています。ガベージコレクション後の JavaScript ヒープは、開始時が **6.08 MiB**、終了時が **6.07 MiB** でした。

[5 秒間隔サンプル（CSV）](docs/performance/flock.csv) · [ベンチマークを実行する](docs/performance.md#reproduce-the-flock-benchmark)

<a name="docs"></a>
<a name="development"></a>
<a name="maintain-the-toolkit"></a>

## さらに詳しく

- [用語集](docs/glossary.md) — Sculta、Studio、base、take などの用語を解説しています。
- [コマンド一覧](docs/commands.md) — すべての `naiveit` コマンドをまとめています。
- [応用ガイド](docs/advanced.md) — そのまま遊べるゲーム、自分のアプリへの人形の組み込み、テストと書き出し、Naiveit 本体の開発について扱っています。
- [トラブルシューティング](examples/README.md#preview-and-test-problems) — セットアップやプレビューがうまく動かないときの対処法です。
- [すべてのガイド](docs/README.md) — リポジトリ内の全ガイドへのリンク集です。

## 謝辞

共有リンクは [Claymation](https://github.com/fournarin/claymation) から着想を得ました。3D シーンの描画には [Three.js](https://threejs.org/)、モデルの構築には [Sculta](https://github.com/wrong-nebula/sculta)、ブラウザテストの実行には [Playwright](https://playwright.dev/) を使用しています。ゲーム *Chomp!* で使われている Lilita One フォントは Juan Montoreano 氏によるデザインです。

## ライセンス

オリジナルのコードおよびサンプルは [MIT License](LICENSE) の下で提供されています。個別のフォントライセンスや、モデル・アートワーク・音声の出典については[アセット一覧](ASSETS.md)をご覧ください。
