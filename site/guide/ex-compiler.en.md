# A compiler with a proof

Compile a small arithmetic language to a stack machine. Try to fool the checker by swapping the operands of a subtraction when both have the same value.

:::hint Can two programs agree at x = 2 and still differ?
Both `x 2 -` and `2 x -` give zero. Imagine pushing the symbols themselves onto the stack and keeping track of which one came off first.
:::

Trace an expression to stack instructions and inspect the correctness proof.
[Open the project](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/compiler)

```lyren
let env.core.(
  array.(slice, vec),
  bool.(bool, false, true),
  effect.(attempt, diverge, fail, log, state),
  failure.(oom),
  io.(print, println),
  mem.(alloc, arena, mut, ref),
  num.(u8, u32),
  option.(none, some),
  result.(err, ok),
  text.(bytes, str, string),
)

let input := """
  4 - * + x 2 3 5
  2 - x 2 | 2 x -
  7 + 1 * x 3 | 1 x 3 * +
  0 - 0 1 | 0 -
  3 + x
  7 ! + 1 * x 3 | x 3 * 1 +
  """

// The tree has a unique prefix spelling. Carry its direct value and the
// code for the chosen traversal together as we finish each subtree.
let plan := (form : string, value : u32, code : string, peak : u32)

let main :=
  | () -> example input

let example : str -> () / state, alloc, fail oom, log, diverge :=
  | text -> sessions (str.bytes text) 0 6

let sessions :
  bytes -> u32 -> u32 -> () / state, alloc, fail oom, log, diverge :=
  | data start left when 0 < left ∧ start < slice.len data -> (
    let room := arena 4294967295;
    let line : vec u8 := mut (vec.empty_in room ());
    let next := collect data start line;
    let n := vec.len line;
    match n with
      | 0 -> sessions data next left
      | _ -> (
        match n with
          | 64 -> println "line too long"
          | _ -> match with (attempt string) (session (vec.view line)) with
            | err message -> println message
            | ok _ -> ();
        sessions data next (left - 1)
      )
  )
  | _ _ _ -> ()

// Keep one extra byte to mark overflow and drain the rest of that line.
let collect : bytes -> u32 -> mut (vec u8) -> u32 / state, alloc, fail oom :=
  | data i line when i < slice.len data -> (
    match data[i] with
      | 10 when vec.len line = 0 -> collect data (i + 1) line
      | 10 -> i + 1
      | 9 -> collect data (i + 1) line
      | 13 -> collect data (i + 1) line
      | 32 -> collect data (i + 1) line
      | b -> (
        match vec.len line with
          | 64 -> ()
          | _ -> push b line;
        collect data (i + 1) line
      )
  )
  | _ i _ -> i

let push : a -> mut (vec a) -> () / state, alloc, fail oom :=
  | item out -> match vec.push item out with
    | ok _ -> ()
    | err _ -> fail (oom ())

let session : bytes -> () / state, alloc, fail oom, fail string, log, diverge :=
  | src when 0 < slice.len src ∧ digit src[0] -> (
    let x := u32 src[0] - 48;
    let opt := match slice.get 1 src with
      | some 33 -> true
      | _ -> false;
    let offset := match opt with
      | true -> 2
      | false -> 1;
    let stop := separator src offset;
    let next := span src offset stop 1;
    match next with
      | _ when next < stop -> fail "trailing source"
      | _ -> (
        let room := arena 4294967295;
        let stack : vec plan := mut (vec.empty_in room ());
        let e := compile src offset next x opt stack;
        print "emit ${string.view e.code} ";
        check e x (str.bytes (string.view e.code)) opt e.peak;
        match stop with
          | _ when stop + 1 ≤ slice.len src -> (
            print "test ";
            check e x src[stop + 1..slice.len src] opt 0
          )
          | _ -> ()
      )
  )

  | _ -> fail "expected digit for x"

let digit : u8 -> bool :=
  | b when 48 ≤ b ∧ b ≤ 57 -> true
  | _ -> false

let separator : bytes -> u32 -> u32 :=
  | src i when i < slice.len src -> (match src[i] with
    | 124 -> i
    | _ -> separator src (i + 1))
  | _ i -> i

// Count unfilled operand slots. Stop as soon as one complete tree ends,
// even when an invalid byte follows it.
let span : bytes -> u32 -> u32 -> u32 -> u32 / fail string :=
  | _ i _ 0 -> i
  | src i stop slots when i < stop ∧ i < slice.len src -> (
    match src[i] with
      | b when operand b -> span src (i + 1) stop (slots - 1)
      | b when operator b -> span src (i + 1) stop (slots + 1)
      | _ -> fail "bad expression"
  )
  | _ _ _ _ -> fail "bad expression"

let operand : u8 -> bool :=
  | 120 -> true
  | b -> digit b

let operator : u8 -> bool :=
  | 43 -> true
  | 45 -> true
  | 42 -> true
  | _ -> false

// Read prefix backwards. The left child now comes off the stack first.
let compile :
  bytes -> u32 -> u32 -> u32 -> bool -> mut (vec plan) ->
    plan / state, alloc, fail oom, fail string :=
  | src start i x opt stack when start < i ∧ i ≤ slice.len src -> (
    let mark := glyph src[i - 1];
    let item := match src[i - 1] with
      | b when operand b -> (
        let label := "${string.view mark}";
        plan (form := label, value := value b x, code := mark, peak := 1)
      )
      | op -> (
        let l := pop stack;
        let r := pop stack;
        schedule op (string.view mark) l r opt
      );
    push item stack;
    compile src start (i - 1) x opt stack
  )
  | _ _ _ _ _ stack -> pop stack

let glyph : u8 -> string / fail string :=
  | b -> (
    let one := [b];
    match str.from_utf8 one[0..1] with
      | ok letter -> "${letter}"
      | err _ -> fail "bad opcode"
  )

// Keep ties stable. Subtraction always preserves the operand order.
let schedule : u8 -> str -> ref plan -> ref plan -> bool -> plan :=
  | op mark l r opt -> (
    let a := string.view l.code;
    let b := string.view r.code;
    let p := l.peak;
    let q := r.peak;
    let (code, peak) := match (opt, op) with
      | (true, 43) when p < q -> ("${b}${a}${mark}", q)
      | (true, 42) when p < q -> ("${b}${a}${mark}", q)
      | _ when q < p -> ("${a}${b}${mark}", p)
      | _ -> ("${a}${b}${mark}", q + 1);
    let form := branch op mark (string.view l.form) (string.view r.form) opt;
    plan (form := form, value := combine op l.value r.value, code := code, peak := peak)
  )

// Normalize the two children by spelling, independently of their costs.
let branch : u8 -> str -> str -> str -> bool -> string :=
  | op mark l r opt -> match (opt, op) with
    | (true, 43) -> sorted mark l r
    | (true, 42) -> sorted mark l r
    | _ -> "${mark}${l}${r}"

let sorted : str -> str -> str -> string :=
  | mark l r -> match compare (str.bytes l) (str.bytes r) 0 with
    | 2 -> "${mark}${r}${l}"
    | _ -> "${mark}${l}${r}"

let compare : bytes -> bytes -> u32 -> u32 :=
  | a b i when i < slice.len a ∧ i < slice.len b -> (
    match a[i] with
      | c when c < b[i] -> 1
      | c when b[i] < c -> 2
      | _ -> compare a b (i + 1)
  )
  | a b _ when slice.len a < slice.len b -> 1
  | a b _ when slice.len b < slice.len a -> 2
  | _ _ _ -> 0

let check :
  ref plan -> u32 -> bytes -> bool -> u32 ->
    () / state, log, alloc, fail oom, fail string, diverge :=
  | e x code opt cost -> (
    let room := arena 4294967295;
    let trees : vec string := mut (vec.empty_in room ());
    match with (attempt string) (replay code 0 opt trees 0) with
      | err reason -> println "reject ${reason}"
      | ok (root, peak) -> (
        let source := str.bytes (string.view e.form);
        let rebuilt := str.bytes (string.view root);
        match compare source rebuilt 0 with
          | 0 -> (match cost with
            | 0 -> run e x code peak
            | _ when cost = peak -> run e x code peak
            | _ -> println "cost mismatch")
          | _ -> println "reject different tree"
      )
  )

// Rebuild a tree and measure the peak without knowing x or the source.
let replay :
  bytes -> u32 -> bool -> mut (vec string) -> u32 ->
    (string, u32) / state, alloc, fail oom, fail string, diverge :=
  | code i opt stack peak when i < slice.len code -> (
    match code[i] with
      | b when operand b -> push (glyph b) stack
      | op when operator op -> (
        let r := pop stack;
        let l := pop stack;
        let mark := glyph op;
        let form := branch op (string.view mark) (string.view l) (string.view r) opt;
        push form stack
      )
      | _ -> fail "bad opcode";
    let depth := vec.len stack;
    match peak with
      | _ when peak < depth -> replay code (i + 1) opt stack depth
      | _ -> replay code (i + 1) opt stack peak
  )
  | _ _ _ stack peak -> match vec.len stack with
    | 0 -> fail "empty"
    | 1 -> (pop stack, peak)
    | _ -> fail "extra values"

let pop : mut (vec a) -> a / state, fail string :=
  | stack -> match vec.pop stack with
    | none -> fail "underflow"
    | some item -> item

let run :
  ref plan -> u32 -> bytes -> u32 ->
    () / state, alloc, fail oom, fail string, log, diverge :=
  | e x code peak -> (
    let room := arena 4294967295;
    let stack : vec u32 := mut (vec.empty_in room ());
    let result := execute code 0 x stack peak;
    match result with
      | _ when result = e.value -> println "ok peak=${peak} value=${result}"
      | _ -> println "machine mismatch"
  )

// Only checked code reaches this machine. Count words, not byte offsets.
let execute :
  bytes -> u32 -> u32 -> mut (vec u32) -> u32 ->
    u32 / state, alloc, fail oom, fail string, diverge :=
  | code i x stack peak when i < slice.len code -> (
    let n := match code[i] with
      | b when operand b -> value b x
      | op -> (
        let r := pop stack;
        let l := pop stack;
        combine op l r
      );
    match vec.len stack with
      | d when d < peak -> push n stack
      | _ -> fail "cost mismatch";
    execute code (i + 1) x stack peak
  )
  | _ _ _ stack _ -> pop stack

let value : u8 -> u32 -> u32 :=
  | 120 x -> x
  | b _ -> u32 b - 48

let combine : u8 -> u32 -> u32 -> u32 :=
  | 43 l r -> l + r
  | 45 l r -> l - r
  | _ l r -> l * r

```

:::play ex-compiler
Open in Playground
:::

## Run it {#run}

Edit the multiline string `input` in the full Lyren program. Each line starts with a single digit giving the value of `x`. Write one expression in prefix order. A digit or `x` is a leaf. Each of `+`, `-` and `*` takes two expressions. After an optional `|` you can supply your own machine code for the same expression.

```text
4 - * + x 2 3 5
2 - x 2 | 2 x -
7 + 1 * x 3 | 1 x 3 * +
0 - 0 1 | 0 -
3 + x
7 ! + 1 * x 3 | x 3 * 1 +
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
emit x3*1+ ok peak=2 value=22
test ok peak=2 value=22
```

`emit` shows the compiler's code. Each `test` checks the code after `|` separately. On the fourth line unsigned subtraction wraps modulo 2^32. The proposed code tries to subtract with only one word available. The fifth source expression lacks its right child.

## Follow a saved operand {#stack}

Read the third line, `+ 1 * x 3`. The function `span` counts the operand slots still open. Start at one. An operator fills a slot and opens two, so the count goes up by one. A leaf fills a slot. The counts after the five symbols are 2, 1, 2, 1 and 0. Reaching zero too early means trailing source. A positive count at the end means an incomplete expression.

Now scan backwards. The compiler pushes a plan for 3, then a plan for x. At `*` it takes x as the left child and 3 as the right one. Its new plan holds the original form `*x3`, the value 21, the code `x3*` and the peak 2.

`compile` writes a leaf as one push instruction. For a branch it writes the left child, the right child and finally the operator. The machine pops the right operand first. With the top shown on the left, the five instructions change the stack as follows.

```text
1   [1]
x   [7, 1]
3   [3, 7, 1]
*   [21, 1]
+   [22]
```

Notice how the multiplication preserves the saved `1`. A proof that starts every subexpression on an empty stack would have nothing to say about this step.

## Run the instructions as a postfix expression {#postfix}

Open [Postfix expressions](/playground/?example=full/postfix) and replace
the string in `input` with `"1 7 3 * +\n10 2-\n7 2/"`. We have replaced
`x` with its value. The first line leaves the same `22` on the stack.
The second prints `8`. The operator ends the pending number, and the
top of the stack supplies the right operand. Integer division on the
last line gives `3` even without a final newline.

Try `"1 2 0 / 3 +\n4"`. Division by zero discards the saved `1` and
skips the rest of that line. The next line prints `4`. Spaces separate
numbers, and a tenth digit refuses the whole line. The calculator uses
`u32` arithmetic, so `0 1 -` gives `4294967295`.

## Prove the compiler correct {#proof}

Fix any word `x`. Let `V(e)` denote evaluation of a finite tree, interpreting leaves as their digit or the chosen word and branches as their indicated operation modulo 2^32. Write `C(e)` for the instructions above, `++` for concatenation and `v :: S` for pushing onto stack `S`. Running a sequence means taking its instructions in order, failing if a pop finds an empty stack.

First connect `C` to the `code` field of a plan in the default mode. A leaf contributes one byte. Reading a prefix branch backwards visits the right subtree and then the left. By induction the two plans now on top carry `C(l)` and `C(r)` in that order. The operator replaces them with one plan containing `C(l) ++ C(r) ++ [op]`. The length is one byte per node, exactly the length of the prefix expression.

**Claim.** For every tree `e` and every initial stack `S`, running `C(e)` succeeds and leaves exactly `V(e) :: S`. Its maximum depth is `length(S) + H(e)`. Define `H(leaf) = 1` and `H(op(l,r)) = max(H(l), 1 + H(r))`.

**Leaf.** The sole instruction pushes the leaf's value. It cannot underflow, changes no older word and increases the depth by one.

**Branch.** Assume both claims for each child on every stack. The code is `C(l) ++ C(r) ++ [op]`. By sequential execution and the left hypothesis the first part leaves `V(l) :: S`. Apply the right hypothesis to this very stack. The second part leaves `V(r) :: V(l) :: S`. Two words are available, so the final instruction can pop both and push `V(l) op V(r)`. By definition this is `V(e)`, and the tail is still `S`.

Measured above the original depth, the two parts peak at `H(l)` and `1 + H(r)`. The last instruction reduces depth by one. Their maximum therefore gives exactly the stated bound. Both children are smaller finite trees, so structural induction completes the proof. Taking `S = []` gives a single result.

## Check a translation {#check}

`replay` starts with an empty stack of trees. A push creates a leaf. An operator takes the top tree as its right child and the next as its left. Unknown instructions, missing operands and any final depth other than one cause rejection. Each tree is stored as a prefix string. In the default mode, `compare` requires an exact match with the source. Fixed arities make the spelling unambiguous.

This check certifies the code through a prefix invariant. After each successful prefix, concatenating the compilations of the trees **from bottom to top** gives exactly that prefix. Initially both are empty. A push appends a one-byte compilation. An operator replaces the last two compilations `C(l) ++ C(r)` with `C(op(l,r))`, which appends precisely the operator just read. Induction on the prefix length proves the invariant. A single matching tree thus certifies that the entire stream equals `C(e)`. The theorem applies for every choice of `x`.

The symbolic and numeric machines have identical depth changes. Only accepted code reaches `execute`. Before pushing a word it checks the depth against the peak measured by `replay`. The final comparison with the value in the plan tests one input and shares the arithmetic helpers. The inductions here are mathematical proofs. The full Lyren program checks individual translations at runtime. No proof kernel has verified the parser, checker or native implementation.

## Try a different tree {#try}

Run `7 + 1 * x 3 | x 3 * 1 +`. Predict the value and peak of the proposed code if it ran. Will the checker admit it?

:::answer Check your answer
It would compute 22 with a peak of two words. The multiplication would finish before the push of `1`. The checker reports `test reject different tree` because the children of the addition have traded places. Accepting this optimization would require a rule justifying commutativity.
:::

## Schedule the deeper subtree first {#schedule}

Compare lines three and six. Both evaluate `1 + (x * 3)` at 7. The `!` after the input digit asks the compiler to minimize the peak. Instead of keeping 1 live across the multiplication, it emits `x3*1+`. The maximum number of live words falls from three to two. Both streams still contain five instructions.

Let p and q be the least peaks for the left and right children. Completing the left child first costs `max(p, 1 + q)`. Completing the right first costs `max(q, 1 + p)`. When p and q are equal, either order costs one extra word. Otherwise the deeper child can finish first at no extra cost if the operator permits a swap. The scheduler preserves the source order on ties and at every subtraction.

This is optimal among plans that finish one child before starting the other and emit each node once. Prove it from the leaves up. A leaf needs one word. Each cost formula is monotone in both arguments, so making a child more expensive cannot improve a parent. The scheduler compares all permitted orders at each node. Neither reassociation nor recomputing an operand is in this search space.

## Check a rewrite independently {#commute}

How can the checker recognize a legal swap without trusting `schedule`? In `!` mode both the source and the replay give each subtree a canonical prefix spelling. For addition and multiplication, `branch` orders the two child spellings by their bytes. Subtraction keeps the left child first. For instance, `1x3*+` and `x3*1+` both give `+*3x1`. The checker compares the entire strings, ignoring the costs used by the scheduler.

Induct on the tree. At a leaf the symbol must match. At a branch the operator and both canonical children must match, allowing a swap only for addition or multiplication. These operations commute modulo 2^32, so a successful check preserves the value for every x. Reassociation can still fail.

The predicted peak is checked against the measured peak of the compiler output. For a stream supplied after `|`, the checker verifies the rewrite and reports the measured peak even if that stream needs more space. Try these cases.

```text
7 ! + 1 * x 3 | 1 x 3 * +
2 ! - x 2 | 2 x -
9 ! + 1 + 2 + 3 x | 1 2 + 3 x + +
```

The first candidate passes with a peak of three even though the compiler needs only two. The second candidate still fails when both values are zero. The third regroups the terms into two pairs. The result is 15, but a sequence of swaps cannot turn a chain into a balanced tree.

## Check the theorem in Lyren {#kernel}

Open the [dependent model](https://github.com/ubugeeei-prod/lyren/blob/main/tests/dependent/stack_compiler.lyr). From a checkout with the Lyren driver, run the following command.

```text
lyr check --dependent tests/dependent/stack_compiler.lyr
```

Read `run_compiled` first. Starting from any stack s, compiling e with no more instructions returns a successful stack containing exactly one new value above s. The theorem quantifies over the value type and the interpretation of leaves and operators. For our machine a leaf denotes either a digit or the current x. In particular the theorem does not need subtraction to commute.

To prove the branch case, strengthen the claim. Give the compiler a tail of instructions k. The equation in `correct` says that executing the whole program is the same as pushing the expression value and then running k. The tail is allowed to underflow. Both sides must give the same outcome even then.

```text
compile (branch (op, l, r)) k
  = compile l (compile r (apply_op (op, k)))
```

In `for_branch`, instantiate the left induction hypothesis with the right child, the operator and k still to run. Instantiate the right hypothesis with the left result already pushed. The two equalities meet at exactly the same state. The helper `chain` composes them, and the two pops reduce to applying the operator to the original pair in order.

The [negative case](https://github.com/ubugeeei-prod/lyren/blob/main/tests/dependent/reject/stack_compiler.lyr) appends a claim with the operands reversed. The [evidence suite](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/evidence/library.lyr) expects rejection at the attempted use of `correct`. The separate lemma `exchange` makes the missing premise explicit. Given a commutativity proof, any continuation observes equal results after a local swap.

The model uses inductive code and stacks. Connecting those objects to byte offsets and mutable storage remains a separate obligation. The [executable suite](https://github.com/ubugeeei-prod/lyren/blob/main/site/tests/compiler_project.lyr) exercises both orders of grouping three leaves, the three operators at each node, leaves drawn from x, 0 and 2, and x set to 0, 2 or 9. Across both modes that gives 2,916 generated cases plus 30 focused checks. The tests compare the actual bytes, peak and value. The kernel proof covers the model, while the optimizer's global minimality argument above is on paper.

## Sources {#sources}

:::sources
[Lyren · Arithmetic](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/14-data.md#arithmetic)
:::
