#!/bin/bash
# bash bake.sh workdir [rays] [only]: the four boxes of the island and its rooms, then packed into one file (workdir/light.bin). Of two rooms above each other the lower one comes first
cd "$(dirname "$0")"; D=$1; R=${2:-256}; W=${3:-"south north town isle hall salt term white brownup brownlow"}; B="python bake.py $D $D"
for w in $W; do case $w in south) $B/south.bin $R -206 -122 0 112 1 0.65 50;; north) $B/north.bin $R 60 143 118 232 1 0.65 50;; town) $B/town.bin $R -124 124 -70 124 1 0.65 50;; isle) $B/isle.bin $R -372 292 -112 572 4 1.3 1000 19.5;; *) $B/$w.bin $((R*4)) room $w;; esac || exit 1; done
python pack.py $D/light.bin $D/hall.npz@85,367 $D/salt.npz@125,367 $D/term.npz@155,367 $D/white.npz@185,367 $D/brownlow.npz@155,383 $D/brownup.npz@219,367 $D/town.npz@0,0 $D/south.npz@0,195 $D/north.npz@0,308 $D/isle.npz@85,195
