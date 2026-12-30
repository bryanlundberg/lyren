# Empty S0 declarations unreachable from main and the process imports.
# .x/join.sh starts this for a list with the line --used.
#
# Every word of a declaration that stays counts, so one more than needed can stay. The
# constructors of a sum stand for it. An import and a declaration without a name always
# stay. Each line keeps its number.
#
# C0 drops unused functions too, but only behind its check, so they count towards its
# limits. Nothing checks what goes here.
index($0, "\"\"\"") {
    print ".x/used.awk: --used does not take a multiline string" > "/dev/stderr"
    failed = 1
    exit 1
}

/^let / {
    flush_lines()
    from[++count] = blocks + 1
    sum = /^let [a-z0-9_]+ := *[(]?/
    name = $0
    sub(/^let ([{][^}]*[}] )?/, "", name)
    sub(/[^a-z0-9_].*/, "", name)
    # bind_common in process_entry.lyr requests five public functions by name
    # even in filters where main calls none of them.
    if (name == "env" || name == "" || name == "main") stay(count)
    else if ($0 ~ /^let [{]pub[}] / &&
             name ~ /^(argc|arg_is|open_arg|select_output|process_exit)$/) stay(count)
    else named[name] = named[name] " " count
}

sum && index($0, "|") {
    for (i = split($0, words, /[|] */); i > 1; i--) {
        name = words[i]
        sub(/[^a-z0-9_].*/, "", name)
        if (name != "") named[name] = named[name] " " count
    }
}

# Split reachable declarations into fields a block at a time. Never split
# a line across blocks, and bound the copying even for a long declaration.
{
    pending = pending $0 "\n"
    lines[count]++
    if (length(pending) >= 512) flush_lines()
}

function flush_lines() {
    if (pending != "") block[++blocks] = pending
    pending = ""
}

END {
    if (failed) exit 1
    flush_lines()
    from[count + 1] = blocks + 1
    FS = "[^a-z0-9_]+"
    while (waiting) {
        i = waits[waiting--]
        for (j = from[i]; j < from[i + 1]; j++) {
            $0 = block[j]
            for (k = NF; k; k--) if ($k in named) stay_named($k)
        }
    }
    for (i = 1; i < from[1]; i++) printf "%s", block[i]
    for (i = 1; i <= count; i++) {
        if (i in stays)
            for (j = from[i]; j < from[i + 1]; j++) printf "%s", block[j]
        else
            for (j = lines[i]; j; j--) print ""
    }
}

function stay_named(name, all, i) {
    for (i = split(named[name], all, " "); i; i--) stay(all[i])
    delete named[name]
}

function stay(i) {
    if (!(i in stays)) waits[++waiting] = i
    stays[i] = 1
}
