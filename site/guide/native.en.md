# Borrowed slices

Use the full dialect on your machine to read a two-byte length. A single guard tells the checker exactly which positions are safe to read.

## A two-byte header {#section-1}

The caller lends part of an array. The type `ref (slice u8)` lets the function read that view. Its result `option u16` distinguishes a valid length of zero from a header that is too short to decode.

```lyren
let length : ref (slice u8) -> option u16 :=
 // ^?
  | xs when 2 ≤ slice.len xs -> some ((u16 xs[0] << 8) | u16 xs[1])
  | _                        -> none
```

For the bytes `[1, 44, 7, 9]`, the first two positions are available. Shift 1 left eight places and combine it with 44 to get 300. That is the length declared by the header. This function says nothing about whether 300 bytes of payload actually follow.

## Move the start of the view {#offset}

Find the two calls to `told` in [frames.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/frames.lyr). The range `packet[0..4]` includes position 0 and stops just before 4. The second call lends `packet[0..1]`. The array still holds four bytes, but the view contains only byte 1. The guard fails, `length` returns `none` and `told` chooses the short-packet message.

Predict the result for `packet[2..4]`. The [slice rules](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/elaborate/slices.md) give a length of `4 - 2`. Inside the function, `xs[0]` now names `packet[2]` and `xs[1]` names `packet[3]`. The result is `some 1801` because 7 times 256 plus 9 is 1801. Using `xs[2]` to reach the 7 would count the offset twice and go past the view.

## Detect a reversed header {#byte-order}

In the [decoder](#section-1), widen the first byte to `u16` before shifting. This gives its eight bits room to occupy the high half of the result. The second byte occupies the low half. The two sets of bits do not overlap, so the bitwise OR gives the same number as addition here.

If you see 11265 where you expected 300, divide by 256. The quotient is 44 and the remainder is 1. The decoder treated 44 as the high byte. To isolate this mistake, compare `[0, 1]` and `[1, 0]`. They should give 1 and 256 respectively. A test with `[1, 1]` gives 257 in either order and hides the mistake.

## Locate the failed proof {#section-2}

After booting the toolchain, run these commands at the repository root. The first file calls the function twice, once with four bytes and once with only the first byte. The second file is deliberately invalid.

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec lyren/compiler/examples/next/frames.lyr
"$lyr" check lyren/compiler/examples/next/reject/frames.lyr
```

The second version weakens the guard to `1 ≤ slice.len xs`. A one-byte slice makes the guard true, but has no index 1. N30 points at the second read. With the stronger guard the compiler can omit both individual bounds checks. The browser’s S0 dialect still checks accesses at run time.

## Build the smallest counterexample {#counterexample}

Try an empty slice, `[1]` and `[1, 0]` on paper. The function needs indices 0 and 1. With no bytes neither is available. With one byte only index 0 is available. With two bytes the function can finally return 256.

The one-byte slice alone exposes the weaker guard. Even that guard rejects the empty slice, which makes empty input a poor test for this particular mistake.

## Exercise — validate the payload {#payload}

Both `[0, 2, 7, 9]` and `[0, 3, 7, 9]` have readable headers and two payload bytes. Only the first has enough bytes to satisfy its declared length.

First establish that the header fits. Then subtract two from the total length and compare the remainder with the declaration. This order avoids unsigned underflow on short input.

## Decide where the next frame begins {#remainder}

Try `[0, 1, 7, 0, 0]` in the [payload exercise](#payload). The declaration is 1 and there are three bytes after the header. Compare `u32 n` with `slice.len xs - 2` to keep both counts in the wider type. Requiring equality would reject this input. That is appropriate if the buffer must contain exactly one frame.

For a stream, accept a declaration at most as large as the remainder. Consume two header bytes and one payload byte, leaving `[0, 0]` at offset 3. This second header gives `some 0`. Advance by two even for an empty payload. Advancing only by the payload length would keep reading that same header forever.

## Sources {#section-3}

:::sources
[frames.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/frames.lyr) ·
[N30](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/frames.lyr) ·
[Transcript](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Full dialect](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md)
:::
