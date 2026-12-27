#!/bin/bash
# Bakes the light of one or more looks and writes them into the site (walkthrough/<unit>/baked).
#   ./rebuild.sh <work folder> [unit[:look] ...]        nothing after the folder: every look of both units
#   units: one-bedroom, studio.  looks: empty, a style of walkthrough/styles/index.json, default, default-flat (one-bedroom)
# Settings: PYTHON (needs numpy, Pillow, pyoidn), CXX, and the quality: GATHER POINTS BOUNCE PASSES. See README.md.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); work=${1:?usage: rebuild.sh <work folder> [unit[:look] ...]}; shift
mkdir -p "$work"; work=$(cd "$work" && pwd); py=${PYTHON:-python3}; cd "$here"
[ -d node_modules ] || npm ci
[ "$work/bake" -nt bake.cpp ] || ${CXX:-g++} -O3 -march=native -std=c++17 -ffast-math bake.cpp -o "$work/bake" -lembree4 -lpthread
styles="empty default brutalist cabin japanese midcentury swedish victorian"; jobs=()
for a in "${@:-one-bedroom studio}"; do for u in $a; do
  if [[ $u == *:* ]]; then jobs+=("$u"); else for s in $styles; do jobs+=("$u:$s"); done; [ "$u" = one-bedroom ] && jobs+=("$u:default-flat"); fi
done; done
units=""
for j in "${jobs[@]}"; do
  unit=${j%%:*}; look=${j##*:}; dir="$work/$unit-$look"; out="$here/../../../walkthrough/$unit/baked"; t0=$SECONDS; mkdir -p "$out"
  { node scene.mjs "$unit" "$look" "$dir"
    "$work/bake" "$dir" --gather "${GATHER:-160}" --points "${POINTS:-512}" --bounce "${BOUNCE:-64}" --passes "${PASSES:-5}"
    "$py" maps.py "$dir" "$out" "$look"
    node pack.mjs "$dir" "$out" "$look"; } > "$dir.log" 2>&1 || { echo "FAILED $j (see $dir.log)"; tail -4 "$dir.log"; exit 1; }
  echo "$j done in $((SECONDS - t0)) s"; [[ " $units " == *" $unit "* ]] || units="$units $unit"
done
for u in $units; do node pack.mjs --shell "$u" "../../../walkthrough/$u/baked"; done
"$py" uncover.py ../../../walkthrough "${jobs[@]}"        # the wall and the floor that the open doors cover
