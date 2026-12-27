# フロントエンドを作る

テキストからリリース用のチェックリストを組み立てます．[Night shift を開いて](/board/)，完了の記録，絞り込み，リセットを試してください．

:::hint 非表示になった行のチェックは残る？
Open と All を切り替えて，どの入力欄が状態を持っているか観察します．
:::

入力イベントが状態を変え，次の画面に反映されるまでを追います．[プロジェクトを開く](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/frontend)

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(read, write)
let env.s0.mem.(alloc, bytes, get, put, size)

// One task per line. A leading ! marks a priority task.
let main :=
  | () -> (
    let first := read 0;
    match first with
    | 0 -> style ()
    | 1 -> board true (read 0)
    | _ -> board false first
  )

let board : bool -> u32 -> u32 :=
  | external first -> (
    let _ := head ();
    let _ := match external with
      | true  -> say (bytes "<link rel='stylesheet' href='board.css'>")
      | false -> (
        let _ := say (bytes "<style>");
        let _ := style ();
        say (bytes "</style>")
      );
    let _ := say (bytes "</head><body>");
    let _ := toolbar ();
    let _ := rows (alloc 160) 0 0 first;
    let _ := say (bytes "</ol><footer><button type='reset'>Reset board</butt");
    say (bytes "on></footer></form></main></body></html>\n")
  )

let rows : bytes -> u32 -> u32 -> u32 -> u32 :=
  | buf n count ch -> match count with
    | 24 -> 0
    | _  -> (
      match ch with
        | 4294967295 -> row buf n
        | 10 -> (
          let _    := row buf n;
          let used := match n with
            | 0 -> 0
            | _ -> 1;
          rows buf 0 (count + used) (read 0)
        )
        | _ when ch < 32      -> rows buf n count (read 0)
        | _ when 126 < ch     -> rows buf n count (read 0)
        | _ when n = size buf -> rows buf n count (read 0)
        | _ -> (
          let _ := put (buf,(n,ch));
          rows buf (n + 1) count (read 0)
        )
    )

let row : bytes -> u32 -> u32 :=
  | buf n -> match n with
    | 0 -> 0
    | _ -> (
      let urgent := get (buf,0) = 33;
      let _      := match urgent with
        | true  -> say (bytes "<li class='urgent'>")
        | false -> say (bytes "<li>");
      let _     := say (bytes "<label><input type='checkbox'><span>");
      let start := match urgent with
        | true  -> 1
        | false -> 0;
      let _ := match start = n with
        | true  -> say (bytes "Untitled")
        | false -> escape buf start n;
      let _ := say (bytes "</span>");
      let _ := match urgent with
        | true  -> say (bytes "<small>Priority</small>")
        | false -> 0;
      say (bytes "</label></li>\n")
    )

let escape : bytes -> u32 -> u32 -> u32 :=
  | buf i n -> match i = n with
    | true  -> 0
    | false -> (
      let ch := get (buf,i);
      let _  := match ch with
        | 38 -> say (bytes "&amp;")
        | 60 -> say (bytes "&lt;")
        | 62 -> say (bytes "&gt;")
        | _  -> write ch;
      escape buf (i + 1) n
    )

let head : () -> u32 :=
  | () -> (
    let _ := say (bytes "<!doctype html><html lang='en'><head><meta charset=");
    let _ := say (bytes "'utf-8'>");
    let _ := say (bytes "<meta name='viewport' content='width=device-width,i");
    let _ := say (bytes "nitial-scale=1'>");
    say (bytes "<title>Night shift | Lyren</title>")
  )

let style : () -> u32 :=
  | () -> (
    let _ := say (bytes ":root{color-scheme:dark;accent-color:#ebc38c}");
    let _ := say (bytes "body{margin:0;background:#0c0c11;color:#eeeae2;font");
    let _ := say (bytes ":1rem/1.6 system-ui}");
    let _ := say (bytes "main{max-width:42rem;margin:10vh auto;padding:1.25r");
    let _ := say (bytes "em}");
    let _ := say (bytes "h1{font:normal clamp(2.5rem,8vw,4rem)/1.1 Georgia;m");
    let _ := say (bytes "argin:1rem 0 2rem}");
    let _ := say (bytes "small,header{color:#ebc38c;font:12px monospace;lett");
    let _ := say (bytes "er-spacing:.1em}");
    let _ := say (bytes "fieldset{display:flex;flex-wrap:wrap;gap:.75rem;bor");
    let _ := say (bytes "der:0;padding:0}");
    let _ := say (bytes "legend{color:#aba7b1;margin-bottom:.5rem}");
    let _ := say (bytes "label,button,input{cursor:pointer}input{margin:0 .5");
    let _ := say (bytes "5rem 0 0}");
    let _ := say (bytes "ol{padding:0;list-style:none;margin:2rem 0;border-t");
    let _ := say (bytes "op:1px solid #57545c}");
    let _ := say (bytes "li{border-bottom:1px solid #323039}span{overflow-wr");
    let _ := say (bytes "ap:anywhere}");
    let _ := say (bytes "li label{display:flex;gap:.5rem;align-items:center;");
    let _ := say (bytes "padding:1rem .25rem}");
    let _ := say (bytes "li:focus-within,li:hover{background:#1c1a20}small{m");
    let _ := say (bytes "argin-left:auto}");
    let _ := say (bytes "input:checked+span{text-decoration:line-through;col");
    let _ := say (bytes "or:#aaa6b1}");
    let _ := say (bytes "form:has(#open:checked) li:has(:checked){display:no");
    let _ := say (bytes "ne}");
    let _ := say (bytes "form:has(#priority:checked) li:not(.urgent){display");
    let _ := say (bytes ":none}");
    let _ := say (bytes "form:has(#open:checked) ol:not(:has(input:not(:chec");
    let _ := say (bytes "ked)))::after,");
    let _ := say (bytes "form:has(#priority:checked) ol:not(:has(.urgent))::");
    let _ := say (bytes "after{content:'No matching tasks'}");
    let _ := say (bytes "button{font:inherit;background:none;border:1px soli");
    let _ := say (bytes "d #57545c;padding:.4rem 1rem}");
    let _ := say (bytes "button:hover{border-color:#ebc38c;color:#ebc38c}");
    let _ := say (bytes "@media(prefers-reduced-motion:no-preference){li,but");
    say (bytes "ton,span{transition:color .2s,background .2s}}")
  )

let toolbar : () -> u32 :=
  | () -> (
    let _ := say (bytes "<main><header>LYREN / RELEASE DESK</header><h1>Nigh");
    let _ := say (bytes "t shift</h1><form>");
    let _ := say (bytes "<fieldset><legend>Show tasks</legend>");
    let _ := say (bytes "<label><input type='radio' name='view' checked>All<");
    let _ := say (bytes "/label>");
    let _ := say (bytes "<label><input type='radio' name='view' id='open'>Op");
    let _ := say (bytes "en</label>");
    let _ := say (bytes "<label><input type='radio' name='view' id='priority");
    say (bytes "'>Priority</label></fieldset><ol>")
  )

let say : bytes -> u32 :=
  | s -> send s 0

let send : bytes -> u32 -> u32 :=
  | s i -> match i = size s with
    | true  -> 0
    | false -> (
      let _ := write (get (s,i));
      send s (i + 1)
    )

```

:::play ex-frontend
Playground で開く
:::

## 作業リストを編集する {#input}

実行結果は HTML 文書です．出力を board.html として保存すると，自分のリストをブラウザで開けます．優先したい行の先頭に ! を付けます．各行で保持するのは印字可能な ASCII の先頭160バイト，空行を除いて最大24件です．公開版も同じ入力例から生成しています．

## 項目名をテキストとして扱う {#render}

出力で２番目の項目を探してください．& と山括弧は span に書き出す前にエスケープします．開始タグは優先度に応じて２つの定数から選びます．このエスケープ処理が想定している挿入先はテキストノードです．

## 操作を追う {#state}

Open を選んで先頭を完了にすると，フォームが Open の条件に一致し，行にはチェック済みの入力欄があります．両方が成り立つ行を CSS が隠します．All に戻すと，チェックは残っています．Priority は完了状態を問わず優先項目を表示します．Reset で最初の選択状態に戻ります．

## 配信用にファイルを分ける {#publish}

ビルドでは先頭に値０のバイトを送るとスタイルシート，値１のバイトを送ると board.css を参照する HTML を出力します．これでサイトのスタイルシートの制限を公開版にも適用できます．通常のテキスト入力では単体で開けるファイルになります．状態はフォーム内にあり，アカウントや保存サービスは利用しません．

:::answer 未完了の優先項目だけを表示する
Priority のときはチェック済みの入力欄を含む行も隠します．空表示の条件も，未チェックの入力欄を含む優先行が存在するかで判定します．前者だけ変更すると最後の優先項目を完了した際に空白のリストが残ります．
:::

:::sources
[S0](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
