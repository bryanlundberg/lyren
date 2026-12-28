# Slices

[Library modules of the next dialect](README.md)

`env.std.slice` asks about values that lie side by side. `team[0..3]` lends the first
three items of an array or a vec, and no function here copies one of them.

```lyren
let env.core.array.(slice)
let env.core.bool.(bool)
let env.core.effect.(log)
let env.core.mem.(ref)
let env.core.num.(u32)
let env.core.text.(string)
let env.std.io.(println)
let env.std.slice

let person := (
  name  : string,
  hours : u32,
)

let main :=
  | () -> (
    let team := [
      person (name := "Ada", hours := 31),
      person (name := "Leo", hours := 12),
      person (name := "Mio", hours := 40),
    ];
    told team[0..3];
    told team[1..2]
  )

let told : slice person -> () / log :=
  | people -> (
    println "${slice.len people} worked ${slice.look with_hours 0 people} hours";
    println "${slice.count busy people} of them more than 30"
  )

let with_hours : u32 -> ref person -> u32 :=
  | sum p -> sum + p.hours

let busy : ref person -> bool :=
  | p -> 30 < p.hours
```

```text
$ lyr exec team.lyr
3 worked 83 hours
2 of them more than 30
1 worked 12 hours
0 of them more than 30
value ()
```

| Function | Answer |
| --- | --- |
| `at n xs` | A loan of the item behind the first `n`, or `none` |
| `first xs`, `last xs` | A loan of the item at that end, or `none` |
| `look step start xs` | `start` with a loan of each item taken in by `step`, the first item first |
| `each act xs` | Runs `act` on a loan of each item |
| `map f xs` | A [list](list.md) of `f` of each item |
| `count test xs` | How many items pass |
| `position test xs` | The place of the first item that passes, or `none` |
| `any test xs`, `all test xs` | Whether some item passes, and whether none fails |
| `least order xs` | The place of the least item, the first one of several, or `none`. `order \|> reversed` of [env.std.cmp](cmp.lyr) finds the greatest |
| `take n xs`, `drop n xs` | The first `n` items, and all but these |

- The callbacks run from the first item to the last, each once, and their effects are
  those of the call. `position` and `any` stop at the first item that passes, and `all`
  stops at the first that fails.
- Each function ends if its callback does. Those of [env.std.vec](vec.md) have `diverge`
  in their type, and `xs[0..vec.len xs]` lends a whole vec to this module.
- `take 9` of five items is all five, and `drop 9` is none. A range as `xs[0..n]` needs a
  proof or a guard for `n` instead.
- What `at`, `first`, `last`, `take` and `drop` give keeps the array or the vec
  [from changing](../../../tests/next/slices/loan.lyr) as long as something uses it.
- An array does not become a slice by itself. Write the range, as `team[0..3]`.

[parts](../../../tests/next/slices/parts.lyr) puts each question to every part of an array
of six numbers and to a [list](list.md) of the same ones, and
[looks](../../../tests/next/slices/looks.lyr) shows where the functions stop. The
[transcript](../../../tests/next/slices/transcript.txt) has both as native programs.

Not there yet: changing items in place, as sorting does.
