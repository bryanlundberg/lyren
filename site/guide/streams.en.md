# A stream of bytes

Transform a whole input one byte at a time. Keep a counter and let the next call take over the work.

:::hint What happens at each dot?
Byte 46 means a dot and 35 means #. Predict the output by replacing only the dots in the input.
:::

```lyren
let env.core.num.(u32)
let env.s0.io.(read, write)

let main :=
  | () -> (
    let count := scan 0;
              // ^?
    count
  )

let scan : u32 -> u32 :=
  | count -> (
    let b := read 0;
    match b with
      | 4294967295 -> count
      | _ -> (
        let _ := write (pulse b);
        scan (count + 1)
      )
  )

let pulse : u32 -> u32 :=
  | b -> match b with
    | 46 -> 35
    | _  -> b

```

:::play streams
Open in Playground
:::

## Run it {#section-1}

Enter `A..B.` followed by a line break. Expect `A##B#` followed by a line break.

## Values that outlive a recursive call {#section-2}

Each call reads exactly once. A full stop, byte 46, becomes a hash, byte 35. Every other byte passes through. The input's own line break passes through too.

At end of input the function returns the count. In the other branch `scan (count + 1)` is the last operation. S0 can release this call's frame before entering the next one. Returning `1 + scan count` would leave an addition waiting in every frame.

## Try a change {#section-3}

Supply `A..B.` with a line break. Add a clause that converts an uppercase B to a lowercase b. Which part of the program should change?

:::answer Check your answer
Put `| 66 -> 98` before the wildcard in `pulse`. You get `A##b#`. The scan loop and its end-of-input handling stay the same.
:::

## Trace a recursive call on paper {#trace}

Try `A.` without a newline. The first call, `scan 0`, reads 65 and writes `A` unchanged. Then `scan 1` reads 46 and writes 35, the byte for `#`. Finally `scan 2` reaches EOF and returns 2.

The output is `A#`. The 2 counts processed bytes and stays out of the output. Starting with empty input returns 0 on the first call without writing anything.

## Count reads for a Japanese character {#utf8}

Enter `あ.`. UTF-8 encodes `あ` as three bytes, 227, 129 and 130. None equals 46, so they pass through in order. Only the final dot changes. The screen shows `あ#`.

Without a trailing newline there are four reads of data and one final read for EOF. Reversing every byte to reverse the characters would break that three-byte sequence.

## Account for the last read {#last-read}

Return to [the sample input](#section-1). Just before each call reads, `count` tells you how many bytes have already been written. After `A..B.` the count is 5. The next read gets 10, so `pulse` returns 10 and the program writes a newline. Only `scan 6` sees EOF. That makes seven reads, six writes and a return value of 6.

Remove the newline. Now `scan 5` sees EOF and writes nothing. If both runs end in a trap, check whether you moved the write ahead of the match. The fallback in `pulse` would pass 4294967295 straight to `write`, which accepts at most 255. Empty input isolates that mistake in a single read.

What if you start at `scan 10` with the original six bytes? The first read still gets `A`. Only the initial counter changed. After six increments the return value is 16, and the output is identical. Subtract the starting count to recover the number of writes.

## Find the missing bytes {#extra-read}

Suppose the output for `A.B.` is just `##`. Look for `write (pulse (read 0))` in the data branch. Each [read advances the stream](/learn/guards/#read). The first read binds 65 to `b`, but the write fetches 46. The next pair consumes 66 and 46. Both letters disappear.

Try `A.B` without a newline on paper. After the first pair, the match sees `B` and the extra read gets EOF. The earlier check protected only `b`. Restore `write (pulse b)` so the tested byte is the one you transform. Both lengths now work, giving `A#B#` and `A#B`.

## Count replacements instead of bytes {#replacements}

Keep the output unchanged and return the number of dots replaced. Use `#..A` with no newline. Counting the hashes in the output `###A` gives three, but one was already there.

After writing, match the original `b`. For 46 finish with `scan (count + 1)`. For every other data byte finish with `scan count`. Starting at zero, the counts after the four writes are 0, 1, 2 and 2. EOF returns 2. Both calls stay in [tail position](#section-2) because the decision to increment is complete before the next call starts.

## Workshop — count words in a manuscript delivered in parts {#word-tally}

A long manuscript arrives in several pieces. You want to discard each piece as it arrives and still report lines, words and bytes for the whole manuscript. Open [Lines, words and bytes](/playground/?example=full/count) and find the string named `input`. Run it in one piece first. The first line reads `one two` and the second reads `three`. Both end with a newline.

Work out the three fields of the `tally` returned to `main`. There are two LF bytes for `line_end` to count and three words. The first line takes eight bytes including the space and LF, the second six. Expect `2 3 14` followed by a newline. Delete just the last LF and you get `1 3 13`. You can still see two lines on screen. This counter measures line endings.

## Decide what to carry across a break {#word-carry}

Pause after the first five bytes, `one t`. The tally already reads `(0, 2, 5)`. How can we have two words before we finish reading `two`? The only time `word_start` returns 1 is when the previous place was `gap` and the current one is `word`. The `t` after the space already qualifies.

To process the next byte, `w`, we need to remember that the previous place was `word`. Find where the tail call in `count` passes `here` as the next `before`. Carry that value along with the tally on paper. Neither `w` nor `o` starts another word. We can forget the spelling and have nothing left to settle if input ends in the middle of a word.

## Combine independent counts {#word-merge}

Now run just the remaining nine bytes as fresh input. The initial state is `gap`, so the program counts `wo` and `three` and prints `2 2 9`. Adding the first piece gives `2 4 14`. To count the pieces independently, we need a way to detect a word counted twice when we join the results.

For each nonempty piece, keep the classifications that `place_of` gives its first and last bytes. Subtract one word from the sum only when the last byte on the left and the first on the right both classify as `word`. Here `t` and `w` qualify, restoring the original three words. Skip empty pieces and join their neighbors directly.

## Exercise — change the separator {#word-separators}

Split `red.blue` just after the dot, with no final newline. How many words do the pieces give together? Try replacing the dot with a single tab.

Only 9, 10 and 32 map to `gap` in `place_of`. The dot is 46, so the two single words join to give `0 1 8`. A tab is 9, so the left piece ends in `gap` and simple addition gives `0 2 8`. If punctuation should separate words too, use the same classification rule for counting and joining.

## Sources {#section-4}

:::sources
[S0 · Nested calls](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#nested-calls) ·
[Lines, words and bytes](https://github.com/ubugeeei-prod/lyren/blob/main/site/guide/examples/std/count.lyr)
:::
