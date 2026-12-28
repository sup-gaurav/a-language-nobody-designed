#!/bin/bash
# bash rebuild.sh             rebuild the page data from the recordings
# bash rebuild.sh --simulate  run every simulation again first
set -e; cd "$(dirname "$0")"
B="--lr 0.005 --zipf 0.5 --K 5 --nd 10 --garble 0.5 --lam 0.1 --habit 0.4 --ramp 60"
if [ "$1" = --simulate ]; then
  g++ -std=c++17 -O3 -march=native -mprefer-vector-width=512 -ffast-math -fopenmp -o sim/sim sim/sim.cpp
  python3 sim/island.py 11
  ./sim/sim --sites data/sites.txt --gens 360 --seed 1 --matevery 40 --D 400 --ep 12 --out data/main $B
  ./sim/sim --sites data/sites.txt --gens 360 --seed 1 --matevery 40 --D 400 --ep 12 --contact 0 --out data/iso $B
  ./sim/sim --nv 8 --seed 101 --contact 0 --gens 130 --matevery 65 --D 400 --ep 12 --out data/rep $B
  ./sim/sim --nv 4 --seed 101 --contact 0 --gens 130 --matevery 65 --D 1600 --ep 3 --out data/ctl $B --zipf 0
else
  for f in main iso rep ctl; do [ -f data/$f.bin ] || gunzip -k data/$f.bin.gz; done
fi
mkdir -p data/iso_out
python3 sim/export.py main 10 page
python3 sim/export.py iso 10 data/iso_out
python3 sim/compare.py rep ctl
python3 sim/finish.py
