# An OS kernel in miniature

Send 7 and 8 around a ring of three tasks. A adds one, B doubles the result,
and C collects the replies. Watch what happens when C tries to send the
second byte before A has picked up the first.

:::hint Can C overwrite the first byte?
Each inbox has room for one byte. Compare the instruction addresses for C
at ticks 6 and 15.
:::

Boot the disk in QEMU, type in Notes and press Tab. Which task reads the key?
In which order does the compositor redraw the two windows?
[Open the project](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/os)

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
Open in Playground
:::

## Run the ring {#run}

Enter these four lines on standard input. The first sets the time slice to
four ticks. The next three are the programs for A, B and C, in that order.

```text
4
?+!?+!
?*!?*!
7!+!??
```

Read `6 C@3 ! wait full` as follows. At tick 6, C tries to send from
instruction 3, counting from zero. The destination inbox is full.
Here is the complete output.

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

## Program the virtual CPU {#cpu}

One S0 program simulates a single CPU, a timer and a kernel. The tasks
share that CPU. Each has a program counter `pc`, a byte register `r`, a
state and an inbox. The host runs no separate threads for A, B or C.
There is no hardware interrupt or memory protection.

Choose a slice of 1 to 9 ticks. Write 1 to 16 instructions per task
without spaces. Both `pc` and `r` start at zero.

- A digit loads its value into `r`. The instructions `+`, `-` and `*`
  add one, subtract one and double. Arithmetic wraps modulo 256.
- `^` jumps to instruction 0 if `r` is nonzero. Otherwise it falls through.
- `!` sends a copy of `r` to the next task in the ring A → B → C → A.
- `?` takes the byte from the task's own inbox into `r`.

The loader reserves a zero byte after each program. Fetching it halts
that task. The digit `0` in the input is ASCII 48, so it loads zero safely.

## Follow a blocked send {#wake}

Each instruction attempt costs one tick, including a wait or a halt.
When a task blocks, halts or uses up its slice, `pick` scans the ring
starting with its successor. Waking a task makes it eligible for a later
turn. At tick 4, A wakes and C keeps running.

At tick 6, C still holds 8 in its register. A's inbox still holds 7.
The failed send leaves C's `pc` at 3. At tick 7, A takes the 7 and wakes
C by freeing the slot. C retries the send at tick 15. Follow the two
replies back to C at ticks 16 and 26 to see why its final register holds
18 even though it received 16 first.

## Change the time slice {#experiment}

Change only the first line to `1`. Will C still have to wait for space?
Predict when A will first read its inbox.

:::answer Check your answer
A reads 7 at tick 5, immediately after C sends it. By the time C sends 8
at tick 8, the slot is free. The run takes 25 ticks and ends with the same
three register values.
:::

## Stop the machine {#stop}

Try putting just `?` on each program line. All three tasks wait at
address 0. With no ready task and at least one waiter, the kernel reports
`deadlock`. If all three have halted it reports `complete`.

Now change A's line to `1^`. A keeps jumping back to the load, so the
kernel still has work after 36 ticks. It prints `tick limit` and the saved
state of each task.

## Sources {#sources}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
