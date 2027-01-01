# Build with the pinned generator gen.sh, see ../generated_checks.lyr. $L is lyr, and
# checks.txt has what this prints.
umask 022
mkdir -p home/tools/gen/1.0/bin app/data
cp gen.sh home/tools/gen/1.0/bin/gen
chmod 755 home/tools/gen/1.0/bin/gen
cp root.txt .config.lyr
export LYREN_HOME="$PWD/home"
said() { echo "== $1"; }
runs() { wc -l < runs | tr -d ' '; }

said "nobody lints an output that is not there yet, and a plan runs nothing"
cp chain.txt app/.config.lyr
cp app.txt app/app.lyr
echo hello > app/data/words.txt
: > runs
$L lint
$L plan
runs

said "the first run makes both files, and the second one neither"
$L run 2> /dev/null; runs
$L run 2> /dev/null; runs

said "a new input makes both again, and a lost output only itself"
echo bye > app/data/words.txt
$L run 2> /dev/null; runs
rm app/word.lyr
$L check 2> /dev/null; runs

said "the same file from a checkout is as good as written"
rm -rf .work
$L build //app:code
$L build //app:code

said "a file that somebody changed stays"
echo '// mine' >> app/word.lyr
$L build //app:code; echo "status $?"
rm app/word.lyr

said "the lock has what people write, and no suite is in a generated file"
$L pkg lock > /dev/null
tail -n 3 lyr.lock | cut -f 2
$L test //app:code

said "the planner refuses these before anything runs"
refused() { : > runs; sed "$1" chain.txt > app/.config.lyr; $L build; runs; }
refused 's,output := "word.lyr",output := "made/upper.txt",'
refused 's,data/words.txt,word.lyr,'
refused 's,output := "word.lyr",output := "../../escaped",'
refused 's,data/words.txt,../words.txt,'

said "a generator that breaks a rule leaves no output"
strict() { sed "s,KIND,$1,; $2" strict.txt > app/.config.lyr; $L build 2>&1; }
for kind in none more link input drop fails bytes; do
  strict $kind
  ls app/out.txt 2> /dev/null
done

said "bytes may be anything"
strict bytes 's/txt"\],$/& expect := raw_bytes,/'
od -An -tx1 app/out.txt | tr -d ' \n'; echo; rm app/out.txt

said "the tool has no variable of the caller, no input and only the declared files"
strict env; cat app/out.txt; rm app/out.txt

said "each argument arrives as it is"
strict args 's/, "out.txt"/&, "$X;*", "two words", ""/'
cat app/out.txt; rm app/out.txt
