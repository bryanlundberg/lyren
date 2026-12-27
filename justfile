set positional-arguments

default:
    @{{ quote(just_executable()) }} --list

# Bootstrap the workspace tools
[arg('jobs', long)]
boot jobs='':
    ./x boot ${1:+--jobs "$1"}

# Build development binaries
build *args:
    ./x build "$@"

# Run the workspace checks
check *args:
    ./x check "$@"

# Run the standard library suites
test *args:
    ./x std_tests "$@"

# Refresh .work/progress.json
progress *args:
    ./x progress "$@"

# Package the saved snapshot as offline HTML
dashboard:
    ./x dashboard

# Format Nix files
fmt *args:
    treefmt "$@"
