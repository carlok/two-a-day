# How the athlete is made

`app/src/main/assets/web/avatar-data.js` is generated. Nothing here runs in the app or in CI.

```sh
cd avatar
sh fetch.sh                                   # MakeHuman parts, about 90 MB
npm install                                   # Sculta
node sculta.mjs gear && node sculta.mjs wear  # gear and shoes
python3 data.py                               # needs numpy, scipy and Pillow; writes avatar-data.js
```

| File | What it does |
|---|---|
| `gear.pipe`, `wear.pipe` | Dumbbell, kettlebell, stick, barbell, bench, mat, bike and shoes, in Sculta's language |
| `body.py` | Shapes the MakeHuman body: build, face, smile, closed eyelids for the blink |
| `pose.py` | Scales it to centimetres, reduces the rig to 19 bones, poses the hands: closed round a 3 cm handle, flat, and a fist |
| `data.py` | Cuts the singlet, shorts and socks from the body, then packs everything |
| `head.py` | Photo skin, hair, brows, lashes, eyes, and the beard: thin shells with strands cut out of them |

How he moves is in the app itself: `moves.js` holds the poses, `avatar.js` turns them into 3D.

## Licences

| Part | Source | Licence |
|---|---|---|
| Body, rig, skin, hair, brows, lashes, eyes | [MakeHuman](https://github.com/makehumancommunity/makehuman) core assets | CC0 1.0 |
| Gear and shoes | Modelled for this app with [Sculta](https://github.com/wrong-nebula/sculta) | GPL-3.0-or-later, like the app |
