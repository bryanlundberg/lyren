# Build with the drivers of root.txt, see ../driver_checks.lyr. $L is lyr, and checks.txt
# has what this prints.
mkdir -p old new
cp root.txt .config.lyr
cp old.txt old/.config.lyr
cp new.txt new/.config.lyr
cp old_main.txt old/main.lyr
cp new_main.txt new/main.lyr
said() { echo "== $1"; }

said "S0 reaches its driver as a B0 image behind a line with the arguments"
$L build //old:main --profile image 2> /dev/null
ls .work/image/old
head -n 1 .work/image/old/main.img
tail -n +2 .work/image/old/main.img | head -c 3; echo

said "both dialects reach theirs as a module, and no suffix means a program"
for name in old new; do
  $L build //$name:main --profile module 2> /dev/null
  head -c 5 .work/module/$name/main | od -An -tx1 | tr -d ' \n'; echo
  test -x .work/module/$name/main && echo program
done

said "a product that starts in another way is none"
$L build //old:main --profile lost; echo "status $?"
ls .work/lost 2> /dev/null

said "the full dialect has no B0 image, and a library and a suite have no driver"
$L build //new:main --profile image; echo "status $?"
$L build //old:part --profile image; echo "status $?"
$L build //old:test --profile image; echo "status $?"

said "a driver has to say how its product starts, and a suffix starts with a dot"
changed() { sed "$1" root.txt > .config.lyr; $L plan 2>&1 | grep -o 'error.*'; }
changed 's/starts := "IMG",/starts := "",/'
changed 's/".img"/"img"/'
changed 's/".img"/".key"/'
changed 's/".img"/".a..b"/'
