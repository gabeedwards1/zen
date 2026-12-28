#!/bin/sh
# Plays levels 1..N, spread over several processes. Usage: sh test/run.sh [levels]
N=${1:-24}; J=6; cd "$(dirname "$0")/.."; T=$(mktemp -d); pids=""; bad=0
for j in $(seq 1 $J); do ( r=0; for n in $(seq $j $J $N); do node test/sim.test.js $n $n 2>/dev/null || r=1; done; exit $r ) > $T/$j & pids="$pids $!"; done
for p in $pids; do wait $p || bad=1; done
cat $T/* | sort -k2,2 -n -t' '; rm -r $T; exit $bad
