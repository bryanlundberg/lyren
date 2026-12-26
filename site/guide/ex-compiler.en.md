# A compiler with a proof

Compile a small arithmetic language to a stack machine. Try to fool the checker by swapping the operands of a subtraction when both have the same value.

:::hint Can two programs agree at x = 2 and still differ?
Both `x 2 -` and `2 x -` give zero. Imagine pushing the symbols themselves onto the stack and keeping track of which one came off first.
:::

```lyren
// Each line gives x, a prefix expression and optionally | followed by bytecode.
let tree := (
  | atom u32
  | branch (u32, tree, tree)
)

let parse_result := (
  | malformed
  | parsed (tree, u32)
)

let verdict := (
  | rejected bytes
  | rebuilt (tree, u32)
)

let digit :=
  | (b : u32) : bool -> (b - 48) < 10

let operand :=
  | (b : u32) : bool -> match b with
    | 120 -> true
    | _ -> digit b

let operator :=
  | (b : u32) : bool -> match b with
    | 43 -> true
    | 45 -> true
    | 42 -> true
    | _ -> false

// Return the first unread position along with each subtree.
let parse :=
  | (src : bytes) (i end : u32) : parse_result -> match i < end with
    | false -> malformed
    | true -> (
      let b := get (src, i);
      match operand b with
        | true -> parsed (atom b, i + 1)
        | false -> match operator b with
          | false -> malformed
          | true -> match parse src (i + 1) end with
            | malformed -> malformed
            | parsed (left, mid) -> match parse src mid end with
              | malformed -> malformed
              | parsed (right, next) -> parsed (branch (b, left, right), next)
    )

// One byte per node. Return the next free slot.
let compile :=
  | (e : tree) (code : bytes) (i : u32) : u32 -> match e with
    | atom b -> (
      let _ := put (code, i, b);
      i + 1
    )
    | branch (op, left, right) -> (
      let mid := compile left code i;
      let last := compile right code mid;
      let _ := put (code, last, op);
      last + 1
    )

let same :=
  | (a b : tree) : bool -> match a with
    | atom x -> (match b with
      | atom y -> x = y
      | branch _ -> false)
    | branch (op, l, r) -> match b with
      | atom _ -> false
      | branch (other, u, v) -> match op = other with
        | false -> false
        | true -> match same l u with
          | false -> false
          | true -> same r v

// Run bytecode symbolically, without consulting the source or the value of x.
let replay :=
  | (code : bytes) (pc end : u32) (stack : [tree])
    (depth peak : u32) : verdict -> match pc = end with
    | true -> (match stack with
      | [] -> rejected (bytes "empty")
      | [root, ..rest] -> match rest with
        | [] -> rebuilt (root, peak)
        | [_, .._] -> rejected (bytes "extra values"))
    | false -> (
      let b := get (code, pc);
      match operand b with
        | true -> (
          let high := match peak < depth + 1 with
            | true -> depth + 1
            | false -> peak;
          replay code (pc + 1) end [atom b, ..stack] (depth + 1) high
        )
        | false -> match operator b with
          | false -> rejected (bytes "bad opcode")
          | true -> match stack with
            | [] -> rejected (bytes "underflow")
            | [right, ..below] -> match below with
              | [] -> rejected (bytes "underflow")
              | [left, ..tail] -> (
                let node := branch (b, left, right);
                replay code (pc + 1) end [node, ..tail] (depth - 1) peak
              )
    )

let value :=
  | (b x : u32) : u32 -> match b with
    | 120 -> x
    | _ -> b - 48

let combine :=
  | (op left right : u32) : u32 -> match op with
    | 43 -> left + right
    | 45 -> left - right
    | _ -> left * right

let evaluate :=
  | (e : tree) (x : u32) : u32 -> match e with
    | atom b -> value b x
    | branch (op, l, r) -> combine op (evaluate l x) (evaluate r x)

// Only checked code reaches this machine. sp counts bytes, not words.
let execute :=
  | (code : bytes) (pc end x : u32) (mem : bytes) (sp : u32) : u32 ->
    match pc = end with
      | true -> get4 (mem, 0)
      | false -> (
        let b := get (code, pc);
        match operand b with
          | true -> (
            let _ := put4 (mem, sp, value b x);
            execute code (pc + 1) end x mem (sp + 4)
          )
          | false -> (
            let right := get4 (mem, sp - 4);
            let left := get4 (mem, sp - 8);
            let _ := put4 (mem, sp - 8, combine b left right);
            execute code (pc + 1) end x mem (sp - 4)
          )
      )

let show :=
  | (s : bytes) (i end : u32) : u32 -> match i < end with
    | false -> 0
    | true -> (
      let _ := write (get (s, i));
      show s (i + 1) end
    )

let print :=
  | (s : bytes) : u32 -> show s 0 (size s)

let line :=
  | (s : bytes) : u32 -> (
    let _ := print s;
    write 10
  )

let decimal :=
  | (n : u32) : u32 -> (
    let _ := match n / 10 with
      | 0 -> 0
      | _ -> decimal (n / 10);
    write (48 + n % 10)
  )

let check :=
  | (e : tree) (x : u32) (code : bytes) (start end : u32) : u32 ->
    match replay code start end [] 0 0 with
      | rejected reason -> (
        let _ := print (bytes "reject ");
        line reason
      )
      | rebuilt (root, peak) -> match same e root with
        | false -> line (bytes "reject different tree")
        | true -> (
          let mem := alloc (4 * peak);
          let result := execute code start end x mem 0;
          match result = evaluate e x with
            | false -> line (bytes "machine mismatch")
            | true -> (
              let _ := print (bytes "ok peak=");
              let _ := decimal peak;
              let _ := print (bytes " value=");
              let _ := decimal result;
              write 10
            )
        )

let separator :=
  | (src : bytes) (i n : u32) : u32 -> match i = n with
    | true -> n
    | false -> match get (src, i) with
      | 124 -> i
      | _ -> separator src (i + 1) n

let session :=
  | (src : bytes) (n : u32) : u32 -> match digit (get (src, 0)) with
    | false -> line (bytes "expected digit for x")
    | true -> (
      let x := get (src, 0) - 48;
      let stop := separator src 1 n;
      match parse src 1 stop with
        | malformed -> line (bytes "bad expression")
        | parsed (e, next) -> match next = stop with
          | false -> line (bytes "trailing source")
          | true -> (
            let code := alloc (stop - 1);
            let end := compile e code 0;
            let _ := print (bytes "emit ");
            let _ := show code 0 end;
            let _ := write 32;
            let _ := check e x code 0 end;
            match stop = n with
              | true -> 0
              | false -> (
                let _ := print (bytes "test ");
                check e x src (stop + 1) n
              )
          )
    )

// Consume the entire line even on overflow. One extra count records the error.
let collect :=
  | (buf : bytes) (n : u32) : (u32, bool) -> (
    let b := read 0;
    match b with
      | 4294967295 -> (n, true)
      | 10 -> (n, false)
      | 13 -> collect buf n
      | 9 -> collect buf n
      | 32 -> collect buf n
      | _ when n < size buf -> (
        let _ := put (buf, n, b);
        collect buf (n + 1)
      )
      | _ -> collect buf (size buf + 1)
  )

let sessions :=
  | (buf : bytes) (remaining : u32) : u32 -> match remaining with
    | 0 -> 0
    | _ -> (
      let (n, done) := collect buf 0;
      let _ := match n with
        | 0 -> 0
        | _ when size buf < n -> line (bytes "line too long")
        | _ -> session buf n;
      match done with
        | true -> 0
        | false -> match n with
          | 0 -> sessions buf remaining
          | _ -> sessions buf (remaining - 1)
    )

let main :=
  | () -> sessions (alloc 63) 6

```

:::play ex-compiler
Open in Playground
:::

## Run it {#run}

Each line starts with a single digit giving the value of `x`. Write one expression in prefix order. A digit or `x` is a leaf. Each of `+`, `-` and `*` takes two expressions. After an optional `|` you can supply your own machine code for the same expression.

```text
4 - * + x 2 3 5
2 - x 2 | 2 x -
7 + 1 * x 3 | 1 x 3 * +
0 - 0 1 | 0 -
3 + x
```

The program reads up to six nonempty lines. Spaces, tabs and carriage returns are ignored. Each line has room for 63 other bytes including the initial digit and any separator. Here is the exact output.

```text
emit x2+3*5- ok peak=2 value=13
emit x2- ok peak=2 value=0
test reject different tree
emit 1x3*+ ok peak=3 value=22
test ok peak=3 value=22
emit 01- ok peak=2 value=4294967295
test reject underflow
bad expression
```

`emit` shows the compiler's code. Each `test` checks the code after `|` separately. On the fourth line unsigned subtraction wraps modulo 2^32. The proposed code tries to subtract with only one word available. The last source expression lacks its right child.

## Follow a saved operand {#stack}

On the third line, `parse` reads `+ 1 * x 3` as `1 + (x * 3)`. It returns the first unread position so the caller knows where the next child starts. The outer call must consume the entire expression.

`compile` writes a leaf as one push instruction. For a branch it writes the left child, the right child and finally the operator. The machine pops the right operand first. With the top shown on the left, the five instructions change the stack as follows.

```text
1   [1]
x   [7, 1]
3   [3, 7, 1]
*   [21, 1]
+   [22]
```

Notice how the multiplication preserves the saved `1`. A proof that starts every subexpression on an empty stack would have nothing to say about this step.

## Prove the compiler correct {#proof}

Fix any word `x`. Let `V(e)` denote evaluation of a finite tree, interpreting leaves as their digit or the chosen word and branches as their indicated operation modulo 2^32. Write `C(e)` for the instructions above, `++` for concatenation and `v :: S` for pushing onto stack `S`. Running a sequence means taking its instructions in order, failing if a pop finds an empty stack.

First connect `C` to the buffer. Given enough room at offset `i`, `compile` writes exactly `C(e)` there and returns the first free offset. A leaf writes one byte and returns `i + 1`. Inductively the left call returns the start of the right segment, and the right call returns the slot for the operator. Writing it advances the offset once more. This uses one byte per node, exactly the length of the parsed prefix expression.

**Claim.** For every tree `e` and every initial stack `S`, running `C(e)` succeeds and leaves exactly `V(e) :: S`. Its maximum depth is `length(S) + H(e)`. Define `H(leaf) = 1` and `H(op(l,r)) = max(H(l), 1 + H(r))`.

**Leaf.** The sole instruction pushes the leaf's value. It cannot underflow, changes no older word and increases the depth by one.

**Branch.** Assume both claims for each child on every stack. The code is `C(l) ++ C(r) ++ [op]`. By sequential execution and the left hypothesis the first part leaves `V(l) :: S`. Apply the right hypothesis to this very stack. The second part leaves `V(r) :: V(l) :: S`. Two words are available, so the final instruction can pop both and push `V(l) op V(r)`. By definition this is `V(e)`, and the tail is still `S`.

Measured above the original depth, the two parts peak at `H(l)` and `1 + H(r)`. The last instruction reduces depth by one. Their maximum therefore gives exactly the stated bound. Both children are smaller finite trees, so structural induction completes the proof. Taking `S = []` gives a single result.

## Check a translation {#check}

`replay` starts with an empty stack of trees. A push creates a leaf. An operator takes the top tree as its right child and the next as its left. Unknown instructions, missing operands and any final depth other than one cause rejection. `same` compares every label and both ordered children with the parsed source.

Why does this certify the code? After each successful prefix, concatenating the compilations of the trees **from bottom to top** gives exactly that prefix. Initially both are empty. A push appends a one-byte compilation. An operator replaces the last two compilations `C(l) ++ C(r)` with `C(op(l,r))`, which appends precisely the operator just read. Induction on the prefix length proves the invariant. A single matching tree thus certifies that the entire stream equals `C(e)`. The theorem applies for every choice of `x`.

The symbolic and numeric machines have identical depth changes. `replay` measures the peak in words and `check` allocates four bytes per word. Only accepted code reaches `execute`. The final comparison with `evaluate` tests one input and shares the arithmetic helpers. The inductions here are mathematical proofs. S0 checks individual translations at runtime. No proof kernel has verified the parser, checker or native implementation.

## Try a different tree {#try}

Run `7 + 1 * x 3 | x 3 * 1 +`. Predict the value and peak of the proposed code if it ran. Will the checker admit it?

:::answer Check your answer
It would compute 22 with a peak of two words. The multiplication would finish before the push of `1`. The checker reports `test reject different tree` because the children of the addition have traded places. Accepting this optimization would require a rule justifying commutativity.
:::

## Sources {#sources}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
