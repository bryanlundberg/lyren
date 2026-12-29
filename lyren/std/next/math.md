# Mathematics

[Library modules of the next dialect](README.md)

`env.std.math` holds the functions of an `f64`: whole numbers, roots, powers and
logarithms. [Angles](#angles), [complex numbers](#complex-numbers),
[vectors](#vectors) and [pairs](#pairs) have modules of their own. Each function answers
for every number, and none can fail. Where IEEE 754 has no number for an answer, as for
`sqrt (-1)`, it is a NaN.

```text
$ cat years.lyr
let env.std.math
// How many years an amount takes to double at a yearly rate.
let doubled : f64 -> f64 :=
  | rate -> math.log 2 / math.log1p rate |> math.ceil

let main :=
  | () -> (
    doubled 0.03,
    math.hypot 3 4,
    (-7) |> math.remainder 2.5
  )
$ lyr exec years.lyr
value (24, 5, -2)
```

| Function | Answer |
| --- | --- |
| `pi`, `e` | The nearest `f64` of each |
| `round x` | The nearest whole number, and the even one of two |
| `floor x`, `ceil x`, `truncate x` | The next whole number down, up and toward zero |
| `remainder y x` | What `x / y` leaves once the quotient lost its fraction, exactly and with the sign of `x` |
| `sqrt x`, `cbrt x` | The square root and the cube root |
| `hypot x y` | The length of the way to the point `(x, y)`, also where a square would leave the range |
| `exp x`, `expm1 x` | `e^x`, and `e^x - 1` with all digits near 0 |
| `log x`, `log2 x`, `log10 x` | The logarithm to the base `e`, 2 and 10 |
| `log1p x` | The logarithm of `1 + x` with all digits near 0 |
| `power y x` | `x^y`, as in `x \|> power y` |
| `sinh`, `cosh`, `tanh`, `asinh`, `acosh`, `atanh` | The hyperbolic functions and their inverses |

The number that a pipeline carries comes last, so `x |> math.power 2` is the square
of `x`. Below zero a number has whole powers only. `f64.to_i64` of
`env.std.num.f64` makes a whole number an integer.

Use `math.hypot x y` for a distance. For example, the squares of
`3 * 2^-1074` and `4 * 2^-1074` both round to zero, but their distance
from the origin is `5 * 2^-1074`. The [length tests](../../../tests/next/math/hypot.lyr)
also cover a change of spacing and lengths halfway between two numbers.

## Angles

`env.std.math.angle` holds the sine, cosine and tangent of an angle in radians, their
inverses, and the angle toward a point:

```text
$ cat bearing.lyr
let env.std.(math, math.angle)

let degrees : f64 -> f64 :=
  | a -> a * 180 / math.pi

// The degrees between north and the way to a point, from -180 to 180.
let bearing : f64 -> f64 -> f64 :=
  | east north ->
    angle.toward north east
      |> degrees
      |> math.round

let main :=
  | () -> (bearing 1 1, bearing (-1) 0, angle.sin 1e22)
$ lyr exec bearing.lyr
value (45, -90, -0x1.b453ab76bf397p-1)
```

| Function | Answer |
| --- | --- |
| `sin x`, `cos x`, `tan x` | Of an angle of any size, and NaN for an infinite one |
| `asin x`, `acos x` | The angle with that sine or cosine, and NaN beyond 1 |
| `atan x` | The angle with that tangent, from `-pi / 2` to `pi / 2` |
| `toward x y` | The angle from the way to `(1, 0)` to the way to `(x, y)`, from `-pi` to `pi` |
| `quarters x` | The quarter turns in the size of an angle, modulo 4 or one more than that, and what is left of it as a [pair](#pairs) |

C calls `toward x y` `atan2 (y, x)`. It takes the point as one writes it. The number
`math.pi` is not quite half a turn, so `angle.sin math.pi` is `0x1.1a62633145c07p-53`
and not 0.

Even when the slope falls halfway between two subnormal numbers, the angle
can be closer to one of them. Let `u` be the least positive `f64`. The point
`(2, 3 * u)` has slope `1.5 * u`. Its angle is slightly smaller, so
`angle.toward` and `complex.direction` both give `u`. See
[shallow.lyr](../../../tests/next/math/shallow.lyr).

## Complex numbers

`env.std.num.complex` holds a number as a real and an imaginary part, `re` and `im`.

```text
$ cat quadratic.lyr
// The two numbers x with x^2 - 4 * x + 13 = 0.
let env.std.num.complex

let main :=
  | () -> (
    let middle   := complex.of 2 0;
    let distance := complex.sqrt (complex.of (2 * 2 - 13) 0);
    (middle |> complex.plus distance, middle |> complex.less distance)
  )
$ lyr exec math/angle.lyr \
    num/complex.lyr quadratic.lyr
value (complex (re 2, im 3), complex (re 2, im -3))
```

| Function | Answer |
| --- | --- |
| `of x y` | `x + y i` |
| `of_polar r t` | The number of the size `r` at the angle `t` |
| `plus b a`, `less b a`, `times b a`, `over b a` | `a + b`, `a - b`, `a * b` and `a / b` |
| `mirrored a` | The conjugate |
| `size a`, `direction a` | The distance to zero and the angle to the real axis |
| `sqrt a` | The root to the right of the imaginary axis, or on its upper half |
| `exp a`, `log a` | `e^a` and the logarithm whose imaginary part is `direction a` |

For finite inputs, products and quotients round each part once. Keep each
product at its own scale until the two terms meet. Even the smallest nonzero
complex number divided by itself gives one. A quotient by zero has two NaN
parts. The functions take loans, so a number serves for several steps.

For a [close call](../../../tests/next/complex/range.lyr) compare the numerator
with the product of the midpoint and the squared magnitude of the divisor.
For example, put `t = 2^-27`. The real part of `(1 - t³ i)/(1 + t i)` is
`1 - 2^-54`, exactly halfway between one and the preceding number. One bit
more in the magnitude of the imaginary numerator breaks the tie. The
[integer norm](../../../tests/next/complex/norm.lyr) checks multiplication and
division together with a norm too large for a single word.

For a [square root](../../../tests/next/complex/scaled_roots.lyr), both inputs
can have any finite magnitude. For parts zero or between 2^-400 and 2^400
each output part rounds once. The larger component uses scaled squares. The
smaller one comes from the original imaginary part, so even when that part
disappears from the sum of squares it can still affect the answer. For
example, the root of `2^1000 + 2^-500 i` rounds to `2^500 + 2^-1001 i`.

The [logarithm](../../../tests/next/complex/log_range.lyr) rescales both
coordinates when their length would overflow or be subnormal. For two
parts equal to the greatest finite number, the real part of the logarithm
is finite even though the length rounds to infinity.

Against 100,100 answers of 80 digits each product, quotient and root was the nearest
number in both parts. `exp` was off by up to 1.92 units in the last place and the real
part of `log` by up to 1.71, since they round more than once. The parts lay between
2^-15 and 16. That is a measurement too: allow for three units.

## Vectors

`env.std.num.vector` holds an arrow in space as three parts, `x`, `y` and `z`.

```text
$ cat slope.lyr
// The normal of a triangle and the angle at its first corner.
let env.std.num.vector

let main :=
  | () -> (
    let corner := vector.of 1 1 0;
    let right  := vector.of 4 1 0 |> vector.less corner;
    let up     := vector.of 1 1 2 |> vector.less corner;
    let normal := vector.cross right up;
    (vector.between right up, vector.unit normal)
  )
$ lyr exec math/angle.lyr \
    num/vector.lyr slope.lyr
value (0x1.921fb54442d18p+0, some (vector (x 0, y -1, z 0)))
```

| Function | Answer |
| --- | --- |
| `of x y z` | The vector of these parts |
| `plus b a`, `less b a`, `by k a` | `a + b`, `a - b` and `k` times `a` |
| `dot a b` | The inner product, 0 at a right angle |
| `cross a b` | The vector at a right angle to both, as long as the area between them |
| `size a` | The length |
| `unit a` | The vector of size 1 in that direction, or `none` for the zero vector |
| `between a b` | The angle between two vectors, from 0 to pi |

For finite parts, `size` and each part of `unit` round once. A length beyond
the range can round to infinity and still give a finite direction. For example,
[scaling a triangle](../../../tests/next/vector/range.lyr) with sides 3, 4 and 5
by the smallest positive number gives the same direction as scaling it by
7 * 2^1019. In the second case the two legs fit and the length overflows.

For finite parts, `dot` and each part of `cross` round once. In the
[work done by a force](../../../tests/next/vector/areas.lyr), the first
two products are 2^1800 and its negative. Their sum leaves the third
term, three. Likewise two products of half the smallest subnormal can
add up to that subnormal.

For parts zero or between 2^-400 and 2^400, split all three coordinates
together and keep each product as a pair. Outside this range, keep the
exponents separate and sum signed blocks of 54 bits from the top down.
Three tails together change a block by less than three units. Read on
through cancellation and whenever those units can reach a midpoint.
The [integer products](num/columns.lyr) also decide close calls for
complex multiplication and division.

`between` scales the two vectors independently before taking those products.
The [angle of a corner](../../../tests/next/vector/corner.lyr) stays the same
when distances change from the smallest positive number to 2^1023. A zero
vector gives angle zero. The calculation rounds more than once. In a check
of 65,536 pairs of finite vectors, including nearly parallel directions,
the result was at most two steps from the nearest `f64` to the exact angle.

Vectors of other lengths are not here. A type of an array has no name yet, and a native
program has no record that holds one.

## Matrices

`env.std.num.matrix` holds a table of `f64` whose numbers of rows and columns are known
only when the program runs. Its items lie row by row in a vec.

```text
$ cat turn.lyr
// A quarter turn of two points, which are the columns of a table.
let env.std.num.matrix

let main :=
  | () -> with attempt
    let points := matrix.made 2 2 (| (i : u32) (j : u32) -> [1, 4, 2, 5][i * 2 + j & 3])
    let turn   := matrix.made 2 2 (| (i : u32) (j : u32) -> [0, -1, 1, 0][i * 2 + j & 3])
    match turn |> matrix.times points with
      | ok made -> (matrix.shape made, matrix.at 0 1 made, matrix.at 1 1 made)
      | err e   -> (e.left, none, none)
$ lyr exec turn.lyr
value ok ((2, 2), some -5, some 4)
```

| Function | Answer |
| --- | --- |
| `made m n f` | The table of `m` rows and `n` columns with `f i j` in row `i` and column `j` |
| `shape a` | The numbers of rows and columns |
| `at i j a` | The item in row `i` and column `j`, or `none` |
| `plus b a`, `times b a` | `a + b` and `a * b`, or the `mismatch` of their shapes |
| `turned a` | The table with its rows as columns |

- Rows and columns count from 0.
- `plus` needs two tables of one shape and `times` an `a` with as many columns as `b` has
  rows. Else the answer is `err`, whose `left` is the shape of `a` and `right` that of `b`.
- An item of a product adds its terms from the first one and rounds each step.

[tables.lyr](../../../tests/next/math/tables.lyr) has the items of small products, both
orders of two tables and a table without rows.

## Slopes

Two modules derive a function without a step width that somebody has to choose.
`env.std.num.dual` holds a number and its slope, `value` and `slope`, and each step
computes both. `env.std.math.term` holds a formula, which has a text, too.

```text
$ cat slopes.lyr
// The slope of x * x + 3 * x + 1 at 2 in both ways.
let env.std.(math.term, math.term.(name, number), num.dual, num.dual.(dual, still))

let up : dual -> dual :=
  | x ->
    x
      |> dual.times x
      |> dual.plus (still 3 |> dual.times x)
      |> dual.plus (still 1)

let main :=
  | () -> with attempt
    let formula :=
      name "x"
        |> term.times (name "x")
        |> term.plus (number 3 |> term.times (name "x"))
        |> term.plus (number 1)
    let slope   := term.slope "x" (| (_ : str) -> f64 2) formula
    (dual.derived up 2, slope, term.shown formula)
$ lyr exec slopes.lyr
value ok ((11, 7), 7, "x * x + 3 * x + 1")
```

| Function of `dual` | Answer |
| --- | --- |
| `still x`, `moving x` | `x` with the slope 0 or 1 |
| `plus y x`, `less y x`, `times y x`, `over y x` | `x + y`, `x - y`, `x * y` and `x / y` |
| `wide_times y x`, `wide_over y x` | The same product and quotient with extra precision for the slope |
| `through v s x` | What a function makes of `x` that has the value `v` and the slope `s` there |
| `derived f x` | The value and the slope of `f` at `x` |

| Function of `term` | Answer |
| --- | --- |
| `number x`, `name n` | A number, and a name that has a number later |
| `plus y x`, `less y x`, `times y x`, `over y x` | The terms `x + y`, `x - y`, `x * y` and `x / y` |
| `value at t` | The value of `t`, where a name `n` stands for `at n` |
| `slope n at t` | The slope of `t` by the name `n` there |
| `shown t` | The text, as `"x * (y + 2)"` |

- A dual owns nothing and serves a function of one number. Another function of `f64` goes
  in with `x |> through (angle.sin x.value) (angle.cos x.value)`.
- A step on terms computes nothing and allocates its parts. `slope` computes the values
  once and then goes from the whole term down to each place of a name.
- By default both round each step as `f64` does. The [text](../../../tests/next/math/grouping.lyr)
  preserves the grouping. At `a = 2^54`, `b = -2^54` and `c = 1`, the expression
  `a + (b + c)` gives 0 while `a + b + c` gives 1.

When the products in a slope nearly cancel, use `wide_times` or `wide_over`.
For finite values `x`, `y` and slopes `u`, `v`, they scale both products by powers
of two and keep their low parts in `u*y + x*v` or `(u*y - x*v)/(y*y)`. They
round the slope once to the nearest `f64`, choosing the even neighbor at a
tie. The quotient compares integer products when the low parts leave the
choice open. For a zero divisor or a nonfinite input the usual stepwise
rule applies.

For [an example](../../../tests/next/math/dual_slopes.lyr), put `h = 2^-52`.
At `x = 1`, the quotient `(x*(1+h)-h)/(x-h)` rounds to `1+h`. Using this value in
the slope gives zero. Keeping the numerator of the slope until the division
recovers the small negative slope `-h²/(1-h)²`.

At the other end of the range, take the smallest positive `f64` as `t`,
`y = 2^53 + 2` and `u = (2^52 + 1)*t`. At zero the response
`(t + u*x)/(y - t*x)` rounds to zero. Its slope is `t/2 + (t/y)²`,
just above the midpoint, so the slope rounds to `t`. Changing the minus
to a plus puts it just below the midpoint and gives zero.

[formulas.lyr](../../../tests/next/math/formulas.lyr) compares the two on a quotient and
writes terms that need parentheses.

## Digits of pi

`env.std.math.pi` gives pi with as many binary digits as a program asks for.
`pi.digits n` is `pi * 2^(n - 2)` as the nearest [whole number](big.md), so
`pi.digits 24 |> big.near |> f64.scale (-22)` is the `f32` next to pi.

Each call rounds once at the requested precision. For example, `pi.digits 23` is
6588397. Rounding the 24 digits of an `f32` again gives 6588398.

[Binary splitting](math/pi.lyr) combines the terms of the Chudnovsky series in
pairs of ranges. The calculation starts with eight extra bits. If the two ends
of the error interval round to different integers, it doubles the number of
extra bits and tries again. If even `2^30` extra bits leave the answer uncertain,
the call fails with `oom`. The [large cases](../../../tests/next/math/pi_large.lyr)
include a result so close to halfway that it takes two doublings to decide.

## Accuracy

Rounding alone costs up to half a unit in the last place. `round`, `floor`, `ceil`,
`truncate` and `remainder` are exact, and `sqrt` is always the nearest number. The
others were compared with 200,000 answers of 60 digits or more each: numbers of every
size, subnormal ones, and those next to 1 and to the ends of the range. The
greatest error of each was 0.5000 units, so at most a few of its 200,000 answers were
not the nearest number. It was 0.5031 units for the functions of angles, whose
arguments go up to the greatest number and lie next to multiples of `pi / 2`, and
some 20 in 200,000 answers were not the nearest. That is a measurement and no proof.
Allow for one unit.

The digits come from pairs of numbers, see below, and from published methods:

- `sqrt` is the operation of the format on one lane, which rounds once. `cbrt` uses
  a polynomial estimate and checks close calls against cubes of midpoints.
- `exp` takes out multiples of the logarithm of 2 in three parts, after Cody and
  Waite, and sums Taylor's series.
- `sin`, `cos` and `tan` take quarter turns out with three-part Cody and Waite
  reduction up to `2^20` and fall back to Payne and Hanek near multiples of `pi / 2`,
  at the eighth-turn boundary, and for larger angles. That needs 1,152 bits of
  `2 / pi`, which a program computed with whole numbers for this table. Then they sum
  Taylor's series.
- `atan` takes the angle of the nearest eighth out and sums the series of the rest.
  `asin`, `acos` and `toward` ask it for the angle of a quotient of pairs.
- `log` sums the series of the inverse hyperbolic tangent. General powers and
  the hyperbolic functions use both `log` and `exp` with pairs in between.

### Powers

For [small whole exponents](math/powers.lyr), separate the power of two
from the digits of the base. Square the digits repeatedly, keeping each
product as a pair. For a negative exponent take the reciprocal before
scaling. Round only at the final spacing when the answer is subnormal.

Why stop at 34? A midpoint between consecutive numbers has at most 54
significant bits. If the odd part of the base is at least 3, its 35th
power already needs more. At a tie, each lower power fits in one number
and the last product fits in a pair. A power of two can tie only at
2^-1075, halfway from zero to the smallest positive number.

A fractional exponent can also give a midpoint. If the exponent in lowest
terms is `p / 2^j`, the base must have `j` successive exact square roots
for the result to be rational. When the estimate leaves the rounding
uncertain, check those roots by squaring them exactly. Otherwise keep the
general calculation. For example, a cube with edge 262143 has volume
18014192351838207. The [edge and face calculations](../../../tests/next/math/volumes.lyr)
both round to 18014192351838208. [Other ties](../../../tests/next/math/power_ties.lyr)
include fractional exponents and both signs of zero.

### Single numbers first

`exp`, `expm1`, `log`, `log2`, `log10`, `log1p`, general powers, `cbrt`, `sinh`, `cosh`,
`tanh` and their inverses, `asin`, `acos`, `atan` and `toward` ask
[env.std.math.single](math/single.lyr) before the pairs, and `sin`, `cos` and `tan`
ask [env.std.math.wave](math/wave.lyr). Each finds an answer as the sum of two `f64`
and a doubt, which is more than that sum can be off by:

- The exponential is `2^n c (1 + r + v)` for one of sixteen `c = 2^(j/16)` and a rest
  `r` of at most `ln 2 / 32`. The logarithm of `x = 2^k a / c` is `k ln 2 - log c` and
  that of `1 + r` for `r = a c - 1`, with one of 64 fractions `c` of 128. Tables
  hold `c` and `log c` as pairs.
- The products that decide the first digits are exact, since one factor has seven or
  26 bits and the other is cut into halves of 26 and 27. Only the tail of a series
  and the last sums round, and the doubt counts those roundings: 2^-50 of `r^2` for
  the exponential, 2^-51 for the logarithm. That is 2^-61 of the answer or less.
- `expm1` and the hyperbolic functions take 1 or the exponential of `-x` away with an
  exact sum, and `power` multiplies the logarithm by `y` exactly. Next to zero
  `expm1` and `sinh` sum their own series, with an exact half of `x^2`.
- `asinh`, `acosh` and `atanh` are the logarithm of one more than a pair, which exact
  sums, one quotient and one square root make. An exact product tells what the
  quotient and the root leave.
- `atan` takes the angle of the nearest eighth out of a table, as the pairs do, and
  sums the series of the quotient that is left, which is 1/16 at most. Above 1 it
  takes the angle of `1 / x` from a quarter turn. `asin` and `acos` ask for the angle
  of a quotient with a square root, and `toward` for that of `y / x`. The doubt is
  2^-50 of the cube of that rest.
- `sin`, `cos` and `tan` take the quarter turns out as the pairs do. What is left is
  `t + x` for the sixty-fourth `t` nearest to it and an `x` of at most 2^-7. A table
  holds the sine and the cosine of each of the 51 `t` as a multiple of 2^-27 and the
  rest, so the product with the first 26 bits of `x` is exact, and the series of
  `cos x - 1` and `sin x - x` are short. The doubt is 2^-63 of the answer. `tan` is
  the quotient of both, and an exact product tells what the quotient leaves.
- `cbrt` splits the exponent into `3k + r` and estimates the cube root of the
  significand by a polynomial of degree four. Multiply by the cube root of `2^r`.
  The first 17 bits of this estimate have an exact cube. The difference divided
  by that cube is `w`, of magnitude below 2^-13. Multiply those bits by the
  series of `(1 + w)^(1/3)`. The doubt is 2^-50 of what the series adds plus
  2^-75. Scale the final result by `2^k`, which is exact.

If the `f64` nearest to the sum is the same at both ends of the doubt, it is the
nearest to the true answer, and that is the answer. Otherwise use the pairs.
That happens for 1 to 30 numbers in 1,000 and for one cube root in 10,000, more
often only where the answer is tiny beside what was taken away: a `power` of a number
next to 1, or `log1p` next to 2^-6.

For a [close cube root](../../../tests/next/math/cube_roots.lyr) one step of
Halley and a correction with a pair give a candidate. Compare the input to
the cubes of both adjacent midpoints. In the reduced range a midpoint is an
odd integer divided by `2^53`. Its cube cannot equal a binary64 input there.
Three digits of 18 bits suffice to form the cube one column at a time.

The sums were compared with 500 bits of mpmath for 300,000 numbers or more each, of
every size and next to each edge of a table or a range. None was off by half of its
doubt, and every answer the single numbers were sure of was the nearest `f64`. That
is a measurement like the one above.

The pairs alone gave the same answers but for 11 of 9.5 billion numbers of the first
ten functions: `log` five times, `log1p` four times, `log2` and `power` once. In
each the pairs were 0.50000 units off and the single numbers 0.49999, so the answer
changed to the nearest one. The seven inverse functions were compared on 135 to 210
million numbers each, and none differed. The earlier `tan` and `cbrt` gave the same answers
for 258 and 210 million numbers. `sin` differed for 2,749 of 258 million numbers and
`cos` for 2,129: there the pairs were up to 0.5023 units off, and each time the
single numbers gave the nearest `f64`. The pairs of the functions of angles still
miss the nearest number in some of the cases that are left to them, as they did.

Under Wasm on x86-64 `exp` and the logarithms take a fourth to a sixth of the time
that the pairs took, `power`, `expm1` and the hyperbolic functions and their inverses
a fourth, and `asin`, `acos`, `atan` and `toward` about half. The earlier `cbrt` took
three fifths of it, `tan` two thirds, and `sin` and `cos` seven tenths.

## Pairs

`env.std.num.wide` holds a number as two `f64` whose sum it is. A normalized
pair keeps about 106 bits. Its second part holds what the first leaves out.

```text
$ cat thirds.lyr
let env.std.num.wide

let main :=
  | () -> (
    f64 0.1 + 0.2 - 0.3,
    wide.sum 0.1 0.2
      |> wide.less (0.3, 0)
      |> wide.near,
    (1, 0) |> wide.over (3, 0)
  )
$ lyr exec thirds.lyr
value (0x1p-54, 0x1p-55, (0x1.5555555555555p-2, 0x1.5555555555555p-56))
```

| Function | Answer |
| --- | --- |
| `sum x y`, `product x y` | The exact sum and product of two `f64`, after Knuth and Dekker |
| `of_u64 n` | A whole number, exactly |
| `plus y x`, `less y x`, `times y x`, `over y x` | `x + y`, `x - y`, `x * y` and `x / y` of pairs |
| `by c x` | `x` times a power of two |
| `root x` | The square root of a pair that is not below zero |
| `step z c s` | `c + z * s`, a step of Horner's rule |
| `near x` | The nearest `f64` |
| `near_sum y x` | The nearest `f64` to the sum of two normalized pairs, ties to even |
| `rounded n x` | The nearest `f64` to `x * 2^n` for an `x` from 1/2 up to 4, also a subnormal one |

For a sum of two products, use `wide.product a b |> wide.near_sum (wide.product c d)`.
Rounding first to a pair with `plus` can lose a term that breaks a tie. For example,
[the complex product and the cross product](../../../tests/next/complex/midpoints.lyr)
both need a term of size 2^-160 to round a result near 1.5.

For pairs, a sum is within one part in 2^104 and a root within two. A product
or quotient can lose a few parts in 2^100. These estimates apply while the
inputs and answer are zero or between 2^-400 and 2^400 in magnitude.
There is no infinite pair.

For example, comparing
[`times` and `over`](https://github.com/ubugeeei-prod/lyren/issues/6853) with
exact fractions gives relative errors of about 1.25 and 2.25 parts in 2^104
respectively. Larger errors may occur.

For a subnormal answer, `rounded` keeps the sign of the low part until it
has tested for a tie. In [the midpoint tests](../../../tests/next/math/subnormal.lyr),
scaling 1.5 by 2^-1074 gives two units of 2^-1074. Subtracting 2^-60 from
1.5 before scaling gives just one.

## Cost

The functions allocate nothing. A native program does its arithmetic of `f64` in
software where Coda does not compile it. Then a call of `exp` or `log` takes about 70
microseconds and one of `power` 220, and the fuel of a program ends after some 15,000 or
5,000 of them. With Coda, `sqrt` is one instruction of the processor. The reference evaluator has room for
two hundred calls of `power` in a run and for more of the others.

## Tests

[edges.lyr](../../../tests/next/math/edges.lyr) holds each function at both zeros, a
NaN, infinite numbers and both ends of the range.
[many.lyr](../../../tests/next/math/many.lyr) and
[beside.lyr](../../../tests/next/math/beside.lyr) compare 13,900 answers with those of
Python's `decimal` module, [pairs.lyr](../../../tests/next/math/pairs.lyr) 1,500 pairs
with exact fractions, and [laws.lyr](../../../tests/next/math/laws.lyr) checks eight
laws. [angles.lyr](../../../tests/next/math/angles.lyr) compares 2,460 answers with
sums of 300 bits. [single.lyr](../../../tests/next/math/single.lyr) holds 352 answers
of the functions that ask the single numbers first, among them three for each that
only the doubt and the pairs get right. The [transcript](../../../tests/next/math/transcript.txt) runs them
as native programs. For complex numbers
[many.lyr](../../../tests/next/complex/many.lyr) compares 1,200 products, quotients and
roots with fractions and 80 digits,
[edges.lyr](../../../tests/next/complex/edges.lyr) each function on the axes and at the
ends of the range, and a [transcript](../../../tests/next/complex/transcript.txt) runs
them. The [vectors](../../../tests/next/vector/transcript.txt) have the same three, with
1,200 answers of 300 random pairs.
