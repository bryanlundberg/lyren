# Read a unit of S0 and write it with every declaration empty that main does not reach.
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
    from[++count] = NR
    sum = /^let [a-z0-9_]+ := *[(]?/
    name = $0
    sub(/^let ([{][^}]*[}] )?/, "", name)
    sub(/[^a-z0-9_].*/, "", name)
    if (name == "env" || name == "" || name == "main") stay(count)
    else named[name] = named[name] " " count
}

sum && index($0, "|") {
    for (i = split($0, words, /[|] */); i > 1; i--) {
        name = words[i]
        sub(/[^a-z0-9_].*/, "", name)
        if (name != "") named[name] = named[name] " " count
    }
}

{ rows[NR] = $0 }

END {
    if (failed) exit 1
    from[count + 1] = NR + 1
    while (waiting) {
        i = waits[waiting--]
        for (j = from[i]; j < from[i + 1]; j++)
            for (k = split(rows[j], words, /[^a-z0-9_]+/); k; k--)
                if (words[k] in named) stay_named(words[k])
    }
    for (i = 1; i < from[1]; i++) print rows[i]
    for (i = 1; i <= count; i++)
        for (j = from[i]; j < from[i + 1]; j++) print (i in stays) ? rows[j] : ""
}

function stay_named(name, all, i) {
    for (i = split(named[name], all, " "); i; i--) stay(all[i])
    delete named[name]
}

function stay(i) {
    if (!(i in stays)) waits[++waiting] = i
    stays[i] = 1
}
