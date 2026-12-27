# 小さな OS カーネル

3 つのタスクを輪につなぎ，7 と 8 を順に送ります．A が 1 を足し，B が結果を 2 倍にして，C が返事を受け取ります．A が最初のバイトを取り出す前に，C が次のバイトを送ろうとすると，何が起きるでしょうか．

:::hint C は最初のバイトを上書きできる？
受信箱に入るのは 1 バイトだけです．6 ティック目と 15 ティック目で，C が実行する命令のアドレスを比べてみましょう．
:::

実機に近い例では，QEMU でディスクから起動し，Notes に文字を打ってから Tab を押してみてください．どのタスクがキーを読み，どの順番で２枚のウィンドウを描き直すでしょうか．[プロジェクトを開く](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/os)

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(read, write)
let env.s0.mem.(alloc, bytes, get, put, size)

// Each column has one entry per task. Code has 16 slots plus a halt byte.
let kernel := new (
  code  : bytes,
  pc    : bytes,
  reg   : bytes,
  state : bytes,
  inbox : bytes,
  full  : bytes,
)

let tasks   := 3

let stride  := 17

let ready   := 0

let reading := 1

let sending := 2

let halted  := 3

let main :=
  | () -> (
    let quantum := read 0 - 48;
    let code    := alloc (tasks * stride);
    match quantum with
      | 0 -> usage ()
      | _ when 9 < quantum -> usage ()
      | _ when line_end () -> match load code 0 0 with
        | false -> usage ()
        | true  -> (
          let k := kernel (
            code  := code,
            pc    := alloc tasks,
            reg   := alloc tasks,
            state := alloc tasks,
            inbox := alloc tasks,
            full  := alloc tasks,
          );
          schedule k quantum 0 0
        )
      | _                  -> usage ()
  )

let usage : () -> () :=
  | () -> print bytes "Need quantum 1-9 and 3 lines of 1-16 ops: 0-9 + * - ^ ! ?\n"

let print : bytes -> () :=
  | s -> chars s 0

let chars : bytes -> u32 -> () :=
  | s i -> match i < size s with
    | false -> ()
    | true  -> (
      emit (get (s, i));
      chars s (i + 1)
    )

let emit : u32 -> () :=
  | b -> (let _ := write b; ())

let line_end : () -> bool :=
  | () -> match read 0 with
    | 10 -> true
    | 13 -> read 0 = 10
    | _  -> false

let load : bytes -> u32 -> u32 -> bool :=
  | code id n -> (
    let b := read 0;
    match b with
      | 4294967295 -> match id + 1 = tasks with
        | true  -> 0 < n
        | false -> false
      | 13 -> match read 0 = 10 with
        | true  -> next_line code id n
        | false -> false
      | 10 -> next_line code id n
      | _ when n + 1 = stride -> false
      | _ when valid b -> (
        let _ := put (code, id * stride + n, b);
        load code id (n + 1)
      )
      | _              -> false
  )

let next_line : bytes -> u32 -> u32 -> bool :=
  | code id n -> match n with
    | 0 -> false
    | _ when id + 1 = tasks -> true
    | _                     -> load code (id + 1) 0

let valid : u32 -> bool :=
  | op -> match op with
    | 33 -> true // !
    | 42 -> true // *
    | 43 -> true // +
    | 45 -> true // -
    | 63 -> true // ?
    | 94 -> true // ^
    | _  -> op - 48 < 10

let schedule : kernel -> u32 -> u32 -> u32 -> () :=
  | k quantum start ticks -> (
    let kernel (state := state, ..) := k;
    let id := pick state start tasks;
    match id with
      | _ when id = tasks -> (
        match all_done state 0 with
          | true  -> print bytes "complete\n"
          | false -> print bytes "deadlock\n";
        report k 0
      )
      | _ when ticks = 36 -> (
        print bytes "tick limit\n";
        report k 0
      )
      | _                 -> slice k quantum id ticks quantum
  )

// One pass around the ring. The sentinel tasks means nobody can run.
let pick : bytes -> u32 -> u32 -> u32 :=
  | state id left -> match left with
    | 0 -> tasks
    | _ when get (state, id) = ready -> id
    | _                              -> pick state ((id + 1) % tasks) (left - 1)

let all_done : bytes -> u32 -> bool :=
  | state id -> match id with
    | _ when id = tasks               -> true
    | _ when get (state, id) = halted -> all_done state (id + 1)
    | _                               -> false

let report : kernel -> u32 -> () :=
  | k id -> match id = tasks with
    | true  -> ()
    | false -> (
      let kernel (pc := pc, reg := reg, state := state, ..) := k;
      name id;
      print bytes " pc=";
      number (get (pc, id));
      print bytes " r=";
      number (get (reg, id));
      match get (state, id) with
        | 0 -> print bytes " ready\n"
        | 1 -> print bytes " receiving\n"
        | 2 -> print bytes " sending\n"
        | _ -> print bytes " halted\n";
      report k (id + 1)
    )

let name : u32 -> () :=
  | id -> emit (65 + id)

let number : u32 -> () :=
  | n -> (
    match n / 10 with
      | 0 -> ()
      | _ -> number (n / 10);
    emit (48 + n % 10)
  )

let slice : kernel -> u32 -> u32 -> u32 -> u32 -> () :=
  | k quantum id ticks left -> (
    let kernel (state := state, ..) := k;
    step k id (ticks + 1);
    let rotate := schedule k quantum ((id + 1) % tasks);
    match left with
      | 1 -> rotate (ticks + 1)
      | _ when ticks + 1 = 36 -> rotate (ticks + 1)
      | _ when get (state, id) = ready ->
        slice k quantum id (ticks + 1) (left - 1)
      | _                              -> rotate (ticks + 1)
  )

// Only a completed instruction advances the PC. A wake retries the same op.
let step : kernel -> u32 -> u32 -> () :=
  | k id tick -> (
    let kernel (code := code, pc := pc, reg := reg, state := state, ..) := k;
    let at := get (pc, id);
    let op := get (code, id * stride + at);
    let r  := get (reg, id);
    number tick;
    space ();
    name id;
    emit 64;
    number at;
    space ();
    match op with
      | 0 -> (
        let _ := put (state, id, halted);
        print bytes "halt"
      )
      | _ -> (
        emit op;
        space ();
        let next := execute k id op r (at + 1);
        match get (state, id) = ready with
          | true  -> (let _ := put (pc, id, next); ())
          | false -> ()
      );
    emit 10
  )

let space : () -> () :=
  | () -> emit 32

let execute : kernel -> u32 -> u32 -> u32 -> u32 -> u32 :=
  | k id op r next -> (
    let kernel (reg := reg, ..) := k;
    match op with
      | 94 -> (
        let target := match r with
          | 0 -> next
          | _ -> 0;
        print bytes "pc=";
        number target;
        target
      )
      | 33 -> (send k id r; next)
      | 63 -> (receive k id; next)
      | _  -> (
        let value := match op with
          | 43 -> r + 1
          | 45 -> r - 1
          | 42 -> r * 2
          | _  -> op - 48;
        store reg id (value % 256);
        next
      )
  )

let send : kernel -> u32 -> u32 -> () :=
  | k id r -> (
    let kernel (state := state, inbox := inbox, full := full, ..) := k;
    let dest := (id + 1) % tasks;
    match get (full, dest) with
      | 0 -> (
        let _ := put (inbox, dest, r);
        let _ := put (full,  dest, 1);
        number r;
        print bytes " -> ";
        name dest;
        wake state dest reading
      )
      | _ -> (
        let _ := put (state, id, sending);
        print bytes "wait full"
      )
  )

// A freed slot matters only to a sender. A new byte matters only to a reader.
let wake : bytes -> u32 -> u32 -> () :=
  | state id reason -> match get (state, id) = reason with
      | false -> ()
      | true  -> (
        let _ := put (state, id, ready);
        print bytes " wake ";
        name id
      )

let receive : kernel -> u32 -> () :=
  | k id -> (
    let kernel (reg := reg, state := state, inbox := inbox, full := full, ..) := k;
    match get (full, id) with
      | 0 -> (
        let _ := put (state, id, reading);
        print bytes "wait empty"
      )
      | _ -> (
        let _ := put (full, id, 0);
        store reg id (get (inbox, id));
        wake state ((id + tasks - 1) % tasks) sending
      )
  )

let store : bytes -> u32 -> u32 -> () :=
  | reg id value -> (
    let _ := put (reg, id, value);
    print bytes "r=";
    number value
  )

```

:::play ex-os
Playground で開く
:::

## 輪につないで実行する {#run}

標準入力に次の 4 行を入れます．先頭の行でタイムスライスを 4 ティックに設定します．続く 3 行が順に A，B，C のプログラムです．

```text
4
?+!?+!
?*!?*!
7!+!??
```

`6 C@3 ! wait full` は，6 ティック目に C がアドレス 3 の送信命令を実行しようとして，宛先の受信箱が満杯だったことを示します．アドレスは 0 から数えます．出力の全体を見てみましょう．

```text
1 A@0 ? wait empty
2 B@0 ? wait empty
3 C@0 7 r=7
4 C@1 ! 7 -> A wake A
5 C@2 + r=8
6 C@3 ! wait full
7 A@0 ? r=7 wake C
8 A@1 + r=8
9 A@2 ! 8 -> B wake B
10 A@3 ? wait empty
11 B@0 ? r=8
12 B@1 * r=16
13 B@2 ! 16 -> C
14 B@3 ? wait empty
15 C@3 ! 8 -> A wake A
16 C@4 ? r=16
17 C@5 ? wait empty
18 A@3 ? r=8
19 A@4 + r=9
20 A@5 ! 9 -> B wake B
21 A@6 halt
22 B@3 ? r=9
23 B@4 * r=18
24 B@5 ! 18 -> C wake C
25 B@6 halt
26 C@5 ? r=18
27 C@6 halt
complete
A pc=6 r=9 halted
B pc=6 r=18 halted
C pc=6 r=18 halted
```

## 仮想 CPU のプログラムを書く {#cpu}

1 本の S0 プログラムで，CPU 1 基とタイマー，カーネルの動作をシミュレートします．各タスクは CPU を共有し，それぞれプログラムカウンター `pc`，1 バイトのレジスター `r`，実行状態，受信箱を持ちます．ホスト上でタスクごとにスレッドを作ることはありません．ハードウェア割り込みやメモリー保護もありません．

タイムスライスは 1 から 9 ティックの間で選びます．各タスクの行には空白を入れずに 1 から 16 個の命令を書きます．`pc` と `r` の初期値はどちらも 0 です．

- 数字はその値を `r` に入れます．`+` は 1 を足し，`-` は 1 を引き，`*` は 2 倍にします．計算結果は 256 を法として折り返します．
- `^` は `r` が 0 以外ならアドレス 0 に戻り，0 なら次の命令に進みます．
- `!` は A → B → C → A の順で次のタスクに `r` の値をコピーして送ります．
- `?` は自分の受信箱から 1 バイトを取り出して `r` に入れます．

ローダーは各プログラムの末尾に値が 0 のバイトを残します．CPU がこれを読むと，そのタスクは終了します．入力に書く数字の `0` は ASCII で 48 なので，タスクを終了させずに 0 をレジスターに入れられます．

## 送信待ちのタスクを追う {#wake}

命令の実行を 1 回試すたびに，待ちに入る場合も終了する場合も 1 ティック進みます．タスクが待ちに入るか，終了するか，タイムスライスを使い切ると，`pick` が次のタスクから順に輪をたどって実行可能なタスクを探します．待ちが解けたタスクは次の選択の候補に入ります．4 ティック目に A の待ちが解けても，C は実行を続けます．

6 ティック目には，C のレジスターに 8 が，A の受信箱に 7 が残っています．送信できなかった C の `pc` は 3 のままです．7 ティック目に A が 7 を取り出すと，受信箱に空きができて C の待ちが解けます．C が同じ送信命令をもう一度実行するのは 15 ティック目です．16 ティック目と 26 ティック目に C が受け取る返事を追うと，最初に 16 を受け取った C のレジスターに最後は 18 が残る理由がわかります．

## タイムスライスを変える {#experiment}

先頭の行だけを `1` に変えます．今度も C は受信箱が空くのを待つでしょうか．A が最初に受信箱を読むのは何ティック目か予想してみましょう．

:::answer 答えを確認する
C が 7 を送った直後の 5 ティック目に A が 7 を取り出します．8 ティック目に C が 8 を送るときには，もう空きがあります．実行は 25 ティックで終わり，3 つのレジスターの最終値は同じです．
:::

## 仮想マシンを止める {#stop}

各プログラムの行に `?` だけを書いてみましょう．3 つのタスクがすべてアドレス 0 で待ちに入ります．実行可能なタスクがなく，待っているタスクが残っていると，カーネルは `deadlock` と表示します．すべてのタスクが終了していれば `complete` と表示します．

次に A の行を `1^` に変えます．A は何度でも先頭に戻って 1 を読み込むので，36 ティックたっても実行を続けられます．ここでカーネルは `tick limit` と各タスクの保存済みの状態を表示します．

## 参照資料 {#sources}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
