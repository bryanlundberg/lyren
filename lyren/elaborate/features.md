# Features of the processor

A function that needs an instruction which not every processor has takes evidence, as
[chapter 35](../.x/spec/35-abi.md#features-of-the-processor) says:

```lyren full
let env.core.(num.(u32), option.(none, some))
let env.std.(cpu, cpu.(avx2, feature, has))

let wide : has avx2 -> u32 -> u32 :=
  | _ n -> n * 2

let main :=
  | () -> match cpu.find avx2 with
    | some proof -> wide proof 4
    | none       -> 5
```

- `cpu.find f` and `env.target.find f` have the type `option (has f)`. They have no
  effect. `env.target.find` needs no import, and `let env.target` gives it as
  `target.find`. The same holds for `env.target.name`, which only
  [arms for targets](bindings.md#arms-for-targets) read.
- Nothing else makes a `has f`, so a call of `wide` stands behind a test. A number in its
  place is a type error. The evidence copies, and a record, a cell or a function may keep
  it.
- `avx2` has type `feature`. The [evaluator](../interpret/README.md) prints the
  constructor as `avx2` even when the test gives `none`. Both tests also take an
  immutable local of this type. A feature copies, including through a type
  parameter. Writing `has f` in an annotation does not count as a use of `f`.
  Evidence for that local belongs to its binder. Two tests of the same binder agree
  on the evidence type, even when one asks the target. Evidence for another binder
  or for `avx2` has a different type.
- A call does not substitute a feature argument into a type yet. The checker
  reports `unsupported type` if a type that mentions `has f` leaves the scope of
  the binder `f`, even inside an option, a function or a record. For example,
  [returning the test](../../tests/next/features/feature_escape.lyr) would give the
  same evidence type to every call. The rule includes
  [a default that fails with evidence](../../tests/next/features/feature_failure.lyr),
  since constructing the record later can raise that failure. A match inside
  the scope can still return a Boolean.
- `avx2` and `sha256` are the features with names, since a name arrives with the first function
  that needs it. Any other name is a scope error, in the import too.
- `cpu.sha256_rounds` and `cpu.sha256_words` are the two instructions of `sha256`. Each takes
  the evidence first and then vectors `simd u32 4`, see
  [chapter 35](../.x/spec/35-abi.md#features-of-the-processor).
  [sha256.lyr](../../tests/next/features/sha256.lyr) has one block with them. Evidence of
  `avx2` in the place of the other one is a type error.
- No proof reads the answer. A match needs both cases, and an index that depends on the
  answer needs a guard.
- `comptime (cpu.find f)` is `rejected stage` at `cpu.find`. A function that `comptime`
  calls and that asks is accepted here, and the evaluator refuses it with
  `comptime unsupported 2`. `comptime (env.target.find f)` has a value.
- The [evaluator](../interpret/README.md) has no feature, so both functions give `none`. A
  profile that guarantees a feature does not reach these stages yet.

[next_coda](../coda/README.md#features-of-the-processor) lowers `cpu.find avx2` to a test that
the program makes once, and gives a function that takes the evidence the instructions of
AVX2. For `sha256` it asks for the SHA extensions of x86-64 or FEAT_SHA256 of aarch64, which
every Mac with Apple silicon has. A function that takes both kinds of evidence has the
instructions of both.

[library.lyr](library.lyr) gives the names their meaning in the parse filter,
[features.lyr](features.lyr) checks the calls and the type, and
[ABI.CPU](../.x/tests/abi/cpu/features.lyr) shows each rule.

The [generator](../generate/README.md) writes S0, which has no operation that asks the
processor, and it knows no profile that guarantees a feature. By rule 3 of the chapter
both tests then answer `none`, on x86-64 too. A program that takes this way runs its
portable branch on each machine, as the evaluator does. The evidence is a type of its own
there and takes no word, so the code behind `some proof` is written and compiled as well.
[ABI.CPU.030 to 034](../.x/tests/abi/cpu/evidence.lyr) check the places around it and
keep it apart from `()`.

Not yet, and unsupported: testing a mutable place or an arbitrary expression,
`cpu.find` or an instruction of `sha256` as a value, those instructions in a program of the
generator, evidence in a binder of braces, the size of a `has f`, and in a
program of the generator a test of the processor and a cell of nothing but evidence. No
chapter lists the features that another
one includes, so evidence of one opens no other.
