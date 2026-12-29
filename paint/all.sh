#!/bin/sh
# Paint every layer, or only the ones named: all.sh "0 ground" "2 mid"
PY=${PY:-python3}; export PYTHONPATH=paint OMP_NUM_THREADS=1
if [ $# -eq 0 ]; then for k in ground sky far mid cloud tuft; do for i in 1 2 4 0 3 5; do echo "$i $k"; done; done; else printf '%s\n' "$@"; fi | xargs -P 7 -I{} sh -c "$PY paint/scenes.py {} || echo FAILED {}"
