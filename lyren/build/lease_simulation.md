# Replay a lease schedule

One request has a two-millisecond lease and at most one takeover. The
[simulator](tests/lease_sim.lyr) samples a virtual coordinator clock.
It never sleeps or starts a worker. The [handoff suite](tests/handoff.lyr)
checks every entry of its transition table against the
[dependent model](../../tests/dependent/lease_simulation.lyr).

From the repository root after `./x boot` run the
[S0 entry point](tests/lease_sim_main.lyr) with a half-open range of
decimal schedule IDs. Supply exactly one line on stdin.

```sh
lyr=$(cat .work/boot-path)
sim=lyren/build/tests/lease_sim_main.lyr
printf '71168 71169\n' | "$lyr" exec --dialect s0 "$sim"
```

```text
0 0 0 0 0 0 0 0 0 0 0 1 0 0
0 6 6 11 11 11 11
```

The first line counts final states in row order. A single ID adds a
second line with the initial row and each successor. ID 71168 is octal
213000. After takeover, the stale first reply leaves row 6 unchanged.
The second reply commits at row 11. All three delays leave it there.

## Events and states

Read six octal digits from left to right, including leading zeros.

| Digit | Event |
| --- | --- |
| 0 | Advance one millisecond, saturating at the deadline. |
| 1 | Deliver a reply tagged for attempt 1. |
| 2 | Restart the coordinator and claim attempt 2, once. |
| 3 | Deliver a reply tagged for attempt 2. |
| 4 | Deliver a reply for the current number with a different nonce. |
| 5 | Lose the reply for this attempt. |
| 6 | Cancel the generation. |
| 7 | Close the generation on a policy change. |

Rows 0–5 describe attempt 1. Rows 6–11 describe attempt 2 in the same
order. The first three rows of each group are samples at 0, 1 and 2 ms.
Only a matching reply tests the deadline. The other three rows are a
lost reply, observed expiry and a committed image. Rows 12 and 13 are
cancelled and policy-changed stores. Closed and committed rows absorb
all events. A lost reply needs a takeover before another delivery can
make progress. A second restart has no effect within this bound.

## Split the search

```sh
printf '0 262144\n' | "$lyr" exec --dialect s0 "$sim"
printf '0 131072\n' | "$lyr" exec --dialect s0 "$sim"
printf '131072 262144\n' | "$lyr" exec --dialect s0 "$sim"
```

The two halves can run independently on the same revision. Sum the
14 columns across disjoint ranges. Keep a single result per range on
retry and check for gaps or overlap before summing. The sum must match
the full run, whose total is 8⁶ = 262144. Each ID has equal weight.
These counts do not estimate failure probabilities or build throughput.

To run the two halves as separate containers, follow the
[AWS Batch Spot trial](aws_batch_spot.md). Its local comparison works
without an AWS account.

## Evidence and limits

The input `?` followed by LF returns 112 raw successor bytes in row
order, then digit order within each row. The suite turns each byte into
an equality such as `first_reply s2 = s4` and checks pairs with
`lyr check --dependent` to stay within the checker's capacity. It
requires E38 for accepting a reply at expiry, accepting the old attempt,
accepting a different nonce or ignoring a policy change.

The native table uses [lease_live](lease.lyr) at two unrelated origins,
101.999 s and 3.999 s. Both cross a second boundary. Tag comparison uses
equality classes. The model projects the [lease rules](leases.md) onto
these rows, with one fixed image and one generation. The table checks
cover this projection. The schedule decoder and range counts have
regression tests. Actual worker processes, storage, byte validation,
unbounded failures and progress are outside the simulation.
