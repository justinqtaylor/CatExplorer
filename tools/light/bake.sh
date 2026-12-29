#!/bin/bash
# bash bake.sh workdir [rays] [pieces]: exports the island in pieces, traces the boxes and rooms that lie in each, then packs them all into one file (workdir/light.bin).
# The game has to be running (URL), and NODE_PATH has to lead to puppeteer-core. STEPS="export trace pack" does everything, any of the words only that. Triangles are thrown away once a piece is done, unless KEEP=1.
cd "$(dirname "$0")"; D=$1; R=${2:-256}; STEPS=${STEPS:-export trace pack}; mkdir -p "$D"
# name | where to stand | plants with all their leaves up to here | boxes: name x0 x1 z0 z1 step ystep around height, or rooms. Of two rooms above each other the lower one comes first
PIECES=("town|0,20|100|box-town -124 100 -55 75 1 0.65 50 15.6;brownlow;brownup"
 "white|-859,20|90|box-white -890 -795 -30 60 1 0.65 50 13;salt;white"
 "hide|-1482,130|80|box-hide -1523 -1442 98 166 1 0.65 50 13;hide;hidebed;store;storeback"
 "power|-1800,116|80|box-power -1830 -1772 90 145 1 0.65 50 13;hall"
 "port|480,990|80|box-port 446 528 950 1030 1 0.65 50 13;term"
 "raker|-535,24|80|box-raker -556 -514 0 42 1 0.65 50 13"
 "school|-653,20|80|box-school -676 -630 -30 34 1 0.65 50 13;school;schoollib"
 "open|106,49|80|fisher;fisherbed"
 "divers|75,-2|80|divers"
 "open2|-1330,301|80|sewing"
 "open3|1141,1116|80|kitchen"
 "main|170,100;170,640;170,360|0|box-main -160 500 -80 800 4 1.3 900 13"
 "south|-1650,200;-1130,200;-1650,560;-1130,560;-1390,384|0|box-south -1840 -940 8 760 4 1.3 900 13"
 "mid|-840,10;-260,10;-550,10|0|box-mid -960 -140 -120 136 4 1.3 900 13"
 "nport|1090,1130|0|box-nport 1000 1210 1080 1180 4 1.3 900 13")
for P in "${PIECES[@]}"; do IFS='|' read -r N AT NEAR BOX <<< "$P"; [[ -n $3 && " $3 " != *" $N "* ]] && continue
 if [[ $STEPS == *export* ]]; then AT="$AT" NEAR=$NEAR node export.cjs "$D/$N" || exit 1; fi
 if [[ $STEPS == *trace* ]]; then IFS=';' read -ra L <<< "$BOX"; for B in "${L[@]}"; do set -- "$1" "$2" "$3" $B; if [[ -n $5 ]]; then python bake.py "$D/$N" "$D/$4.bin" $R "${@:5}"; else python bake.py "$D/$N" "$D/$4.bin" $((R*4)) room $4; fi || exit 1; done; [[ -n $KEEP ]] || rm -f "$D/$N/tri.f32" "$D/$N/col.u8"; fi
done
if [[ $STEPS == *pack* ]]; then python pack.py "$D/light.bin" "$D"/{hall,salt,term,white,brownlow,brownup,hide,hidebed,store,storeback,school,schoollib,fisher,fisherbed,sewing,kitchen,divers,box-town,box-white,box-hide,box-power,box-port,box-raker,box-school,box-main,box-mid,box-south,box-nport}.npz; fi
