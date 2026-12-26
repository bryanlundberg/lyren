# ソースからビルドする

リポジトリに同梱されているコンパイラを使って，手元で Lyren のツールチェーンをビルドします．次に，パケットを読み取るサンプルを 2 通りの方法で実行し，出力を比べてみましょう．

## ホスト環境を準備する {#section-1}

ビルド処理はサンドボックスの外で実行されます．信頼できるソースコードを使うか，隔離した環境を用意してください．x86-64 Linux では Bash，GNU coreutils，procfs が必要です．Apple シリコン搭載の Mac では `xcode-select --install` で Xcode のコマンドラインツールをインストールします．

以降のコマンドは Lyren リポジトリのルートで実行します．Nix を使う場合は，先に `./x dev` で開発シェルを起動してください．x86-64 版の Windows では，末尾のセットアップ手順を参考に WSL 2 を用意し，Linux 環境の Bash で実行します．

## ドライバをビルドする {#section-2}

```sh
./x boot
lyr=$(cat .work/boot-path)
"$lyr" check lyren/compiler/examples/next/frames.lyr
```

`./x boot` は，同梱のコンパイラとネイティブコードへの変換ツールを使って，手元のソースからツールチェーンをビルドします．生成されたドライバ `lyr` のパスは `.work/boot-path` に記録されます．ビルドに失敗した場合は，先に `.work/x.log` を確認してください．ソースを更新したら，もう一度ビルドします．

## ドライバが選んだ方言を確かめる {#dialect}

なぜ `check` はこの例をどの方言で読めばよいとわかるのでしょうか．`frames.lyr` と同じ場所にある[パッケージ設定](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/.config.lyr)を見ると，`full` が指定されています．`reject/` の例もこの指定を引き継ぎます．ファイルの内容がまったく同じでも，S0 のパッケージにコピーすると診断が変わることがあります．

コピー先で検査に失敗したら，`check` の直後，ファイル名の前に `--dialect full` を挟んで再度検査します．これで通るなら，方言を指定している最寄りの設定ファイルを探します．コマンドで明示した方言が設定より優先されます．複数のファイルを一度に指定した場合は，最後のファイルの場所から探します．

## 2 通りの実行結果を比べる {#section-3}

```sh
"$lyr" exec lyren/compiler/examples/next/frames.lyr
"$lyr" build lyren/compiler/examples/next/frames.lyr
.work/next/frames
```

どちらの方法でも，最初にパケットの長さが 300 バイトであること，次に入力が短すぎることを示すメッセージが出ます．最後に `main` の戻り値も表示されることを確認します．

コンパイラはまだ開発の初期段階にあります．サンプルとドライバは同じリビジョンのものを使ってください．Lyren の `full` モードには，仕様にあっても未実装の機能があります．ブラウザのチュートリアルでは S0 revision 7 を使います．

## 出力の各行をコードと照らし合わせる {#transcript}

[サンプル](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/frames.lyr)と[実行記録](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt#L44-L53)を見比べます．最初のスライスにはヘッダーが 2 バイトとも含まれるので，最初の `log` には `the frame has 300 bytes` が渡ります．次のスライスは 1 バイトで終わるので，次の `log` には `the packet is too short` が渡ります．どちらも同じ配列を使うため，標準入力に何を打ち込んでも結果は変わりません．

`value ()` は戻り値の表示です．3 回目の `log` はありません．実行記録のその下にある `[0]` は終了ステータスなので，出力を比べるときは除きます．同様に `Built` や `Reused` は[ビルドコマンド](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md#native-programs)の表示です．プログラムの出力だけを記録するには `.work/next/frames` を単独で実行します．

## どの段階で止まったかを調べる {#diagnose}

まず `.work/boot-path` が指すドライバと，サンプルが同じリビジョンから作られたものかを確かめます．次に `check` で型検査だけを行い，成功したら `exec` で評価します．実行ファイルを比べるのは最後です．

`check` で止まる場合は，使用中の方言と最初の診断を確認します．`exec` が成功して実行ファイルだけが異なる場合は，同じ入力を使い，標準出力と戻り値を分けて記録します．

次の実験には[スライス](/ja/learn/native/)が向いています．今ビルドした例のガードを 1 文字変えると，検査器が何を根拠に読み取りを許可したかを確認できます．

## 予想どおりの失敗かを見分ける {#status}

比較のために[ガードを弱めた例](/ja/learn/native/#section-2)を使います．`reject/frames.lyr` を検査すると `xs[1]` で N30 が出て，終了ステータスは 1 になります．この例の `main` は単に 0 を返します．そこから呼ばれなくても，`length` の定義は検査の対象です．元の実行ファイルが正常に動いても，検査で拒否された定義の動作を確認したことにはなりません．

次に[評価器の診断を 2 件](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/transcript.txt#L84-L94)比べます．`wide.lyr` の N35 と終了ステータス 2 は，評価器がこの式に未対応だという意味です．`budget.lyr` の N36 と終了ステータス 3 は，評価のステップ数が上限に達したことを示します．後者なら入力を小さくして調べられます．前者ではステップ数を減らしても未対応の演算を実行できるようにはなりません．

## 参照資料 {#section-4}

:::sources
[Setup](https://github.com/ubugeeei-prod/lyren/blob/main/.x/setup.md) ·
[Dialect selection](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md#dialects) ·
[Examples](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/README.md)
:::
