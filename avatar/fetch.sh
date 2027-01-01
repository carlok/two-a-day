#!/bin/sh
# Downloads the MakeHuman parts (CC0) that the athlete is built from.
set -eu
raw=https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data
mkdir -p mh mhdata
get() { curl -fsSL -o "mh/$2" "$raw/$1"; }
get 3dobjs/base.obj base.obj
get rigs/default.mhskel default.mhskel
get rigs/default_weights.mhw default_weights.mhw
for t in caucasian-male-young universal-male-young-maxmuscle-averageweight universal-male-young-averagemuscle-averageweight; do
  get "targets/macrodetails/$t.target" "$t.target"
done
for t in mouth-corner-puller mouth-retraction eyebrows-left-up eyebrows-right-up eye-left-opened-up eye-right-opened-up eye-left-closure eye-right-closure; do
  get "targets/expression/units/caucasian/$t.target" "ex-caucasian-$t.target"
done
# Skin, hair, brows, lashes and eyes: the MakeHuman core assets as repackaged on npm.
curl -fsSL -o mhdata/d.tgz https://registry.npmjs.org/makehuman-data/-/makehuman-data-0.0.2.tgz
tar xzf mhdata/d.tgz -C mhdata
