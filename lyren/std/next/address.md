# Addresses of the Internet

[Library modules of the next dialect](README.md)

`env.std.net.address` reads and writes the addresses of IPv4 and IPv6. An address is a
value: one word for IPv4, and four words with the highest first for IPv6.

```text
$ cat page.lyr
let env.std.net.address

let main :=
  | () -> (
    log (seen "::ffff:192.168.7.1");
    log (seen "2001:DB8:0:0:0:0:0:1");
    log (seen "192.168.07.1")
  )

let seen : str -> string :=
  | source -> match with (attempt address.problem) (address.parse source) with
    | ok found -> "${address.text found} is ${named (address.kind_of found)}"
    | err why  -> "${source} ${address.message why}"

let named : address.kind -> str :=
  | address.unspecified -> "unspecified"
  | address.loopback    -> "loopback"
  | address.private     -> "private"
  | address.link_local  -> "link local"
  | address.multicast   -> "multicast"
  | address.other       -> "other"
$ lyr exec page.lyr
::ffff:192.168.7.1 is private
2001:db8::1 is other
192.168.07.1 has a zero in front of a decimal number at offset 8
value ()
```

| Function | Answer |
| --- | --- |
| `parse text` | `v4 word` or `v6 (a, b, c, d)`, or it fails with a `problem`, which is a `flaw` and the offset where it stands |
| `text address` | The text. That of IPv6 is the one form of RFC 5952. |
| `kind_of address` | `unspecified`, `loopback`, `private`, `link_local`, `multicast` or `other` |
| `unmapped address` | The address of IPv4 in `::ffff:192.0.2.1`, or the same address |
| `message problem` | The problem in words, to stand behind the text |

- IPv4 has four decimal numbers up to 255 without a zero in front. Some programs take
  `010` for eight, so `parse` refuses it.
- IPv6 has eight groups of up to four hexadecimal digits. `::` stands once for one or
  more groups of zeros. The last two groups can be an address of IPv4.
- `text` writes small letters and no zeros in front. `::` stands for the longest run of
  two or more groups of zeros, and for the first one of several. An address that stands
  for one of IPv4 ends with that one.
- `kind_of` looks at the address of IPv4 inside `::ffff:10.0.0.1`. Many addresses that
  it calls `other` are reserved, so `other` does not mean public.
- A zone as `%eth0`, a port, a block as `10.0.0.0/8` and the name of a host are no part
  of an address here.

```text
parse (text a) = a
text (parse t) = t, if t is in the form of RFC 5952
```

A [program](../../../tests/next/net/address/address_laws.lyr) tries five laws on 16
addresses that it makes from their words: `parse (text a) = a`, that `text` gives the
same text for what it reads again, and three laws of `unmapped` and `kind_of`.

Python's `ipaddress` gives the texts of the
[cases](../../../tests/next/net/address/cases.lyr). The wrong texts with their offsets
and the kinds are those of the [S0 library](../net/address_spec.lyr). The
[transcript](../../../tests/next/net/address/transcript.txt) runs them with the
evaluator and as a native program, and ends with the error for bytes in the place of a
text.
