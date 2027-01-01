#!/bin/sh
# The pinned generator of ../generated_checks.lyr: gen KIND OUTPUT. It counts its runs.
echo run >> "${0%/home/*}/runs"
case $1 in
  words) tr a-z A-Z < data/words.txt > "$2" ;;
  code) printf 'let {pub} word := "%s"\n' "$(cat made/upper.txt)" > "$2" ;;
  none) ;;
  more) echo 1 > "$2"; echo 2 > extra ;;
  link) ln -s /etc/hosts "$2" ;;
  input) echo 1 > "$2"; echo x >> data/words.txt ;;
  drop) echo 1 > "$2"; rm data/words.txt ;;
  bytes) printf 'a\377' > "$2" ;;
  fails) exit 3 ;;
  env) { echo "$HOME$LYREN_HOME."; ls; cat; } > "$2" ;;
  args) for a in "$@"; do echo "[$a]"; done > "$2" ;;
esac
