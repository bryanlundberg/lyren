#!/usr/bin/env bash
# Compatibility with the original repository recipe. Use lyr build directly
# for dialect selection, multiple files or the default output path.
set -euo pipefail
workers=
if [[ ${1:-} == --workers ]]; then
    workers=--workers
    shift
fi
case ${1:-} in
    --js|--types) option=$1; shift ;;
    *) option= ;;
esac
if [[ $# != 2 ]]; then
    echo 'usage: bash lyren/build/web/poll.sh [--workers] [--js|--types] SOURCE.lyr OUT.wasm' >&2
    exit 1
fi
if [[ -z ${LYREN:-} && ! -f .work/boot-path ]]; then
    echo 'Run ./x boot first or set LYREN to an existing lyr.' >&2
    exit 1
fi
lyr=${LYREN:-$(cat .work/boot-path)}
exec "$lyr" build --dialect full --wasm-poll ${workers:+"$workers"} ${option:+"$option"} "$1" --out "$2"
