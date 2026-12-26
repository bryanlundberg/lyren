# Effects and handlers

A function can ask its caller for a value. In the full dialect, the type records the question and a handler supplies the answer.

## Trace the request {#section-1}

```lyren
let rate : () -> u32 / rate

let total : u32 -> u32 / rate :=
 // ^?
  | net -> net + div (net * rate ()) 100
```

The input to `total` is a price. The result is a number. The part after the slash says the calculation can ask for a rate. The expression `rate ()` makes that request.

## Supply an answer {#section-2}

```lyren
let taxed : u32 -> (() -> a / (rate, e)) -> a / e :=
 // ^?
  | percent -> (
    | (rate () k) -> k percent
    | x           -> x
  )
```

In `with (taxed 10) (total 200)`, the first clause receives the request. Calling `k 10` resumes the suspended calculation with 10. The result is 220. Replacing 10 with 19 gives 238. The final clause passes the finished value through.

Compare `(rate, e)` with the remaining `e`. This handler answers requests for the rate. It leaves other effects for an enclosing context.

## Check the contract locally {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec lyren/compiler/examples/next/effects.lyr
"$lyr" check lyren/compiler/examples/next/reject/effects.lyr
```

The rejected version omits `/ rate` from the type of `total`. The full checker reports N30. Handler support is partial. For example, a clause cannot store the continuation for later. These operations are unavailable in browser S0.

## Change the value passed to the continuation {#trace-rate}

Hold the price at 200 and try rates of 0, 5 and 19. Pause at `rate ()` and substitute each answer there. For 5 the remaining calculation is `200 + div (200 * 5) 100`. The three totals are 200, 210 and 238.

Pass the rate to `k`. Passing the total 210 would combine it with the price again. If the continuation is hard to visualize, copy the expression and leave a single blank where the request stood.

## Follow both results back to main {#two-results}

In the [local run](#section-3), why does the transcript end in `value ()` when the two totals are 220 and 238? Start inside the first log message. The operation returns 10 to the multiplication. The product is 2000, the tax is 20 and the handler's last clause receives 220. That number fills the hole in the message.

The second message starts a fresh calculation at 200. Its product is 3800, so it prints 238 after the country name. The last action of `main` is to log that message. Its result is `()`. To inspect the number directly, make `with (taxed 19) (total 200)` the whole body of `main`. Now the result itself is 238.

What if the first message shows 620 for a rate of 5? Work backwards. The extra 420 is twice 210, so the [continuation](#trace-rate) received 210 as its percentage. Pass 5 instead. The calculation itself will add 10 to the price.

## Find the boundary that needs a rate {#missing-rate}

The [rejected program](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/effects.lyr) already wraps its call in `with (taxed 10)`. Why does N30 point to the signature of `total`?

Read from the request outwards. The multiplication needs a number, so `rate ()` must run before the multiplication finishes. Nothing inside `total` answers it. A caller reading `u32 -> u32` would have no warning that it needed a handler. Restore `/ rate` there. Only after crossing the [handler](#section-2) can the caller leave that request out of its own row.

## Give one item a different rate {#nearest-rate}

Price two items at 200 each. Put the whole sum under `taxed 10` and wrap just the second `total 200` in `with (taxed 19)`. Which of the two handlers sees the second request?

The [nearest matching handler](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/tests/effects/handlers/requests.lyr) answers. The first item costs 220. The inner handler supplies 19 for the second, so 238 enters the sum and the bill is 458. The outer handler receives no further request for that item. Remove the inner handler and the two separate requests both get 10, giving 440. One entry in the effect row can cover several requests.

## Sources {#section-4}

:::sources
[effects.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/effects.lyr) ·
[N30](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/effects.lyr) ·
[Transcript](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Handlers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/elaborate/handlers.md)
:::
