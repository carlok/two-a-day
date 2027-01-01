# Motion

`moves.js` and the quick solver in `avatar.js` say what a move should look like. This folder turns that plan into motion a
human body can do. It runs once, by hand, whenever a move changes; the app only plays the result, `motion-data.js`.

The body is modelled in [MuJoCo](https://mujoco.org) with the athlete's own measurements: 21 bones, ranges for spine, neck,
shoulder blade, shoulder, elbow, forearm, wrist, hip, knee, ankle and toes, and solid limbs, trunk, head, clothes, gear and bench. The shoulder's
range depends on where the arm points. [mink](https://github.com/kevinzakka/mink) then follows the plan frame by frame:
joint ranges and solid limbs are hard limits, standing feet, planted hands and grips hold their place, and gear is a body
of its own that the hands share. Both are free software (Apache-2.0) and are not part of the app.

```
pip install mujoco mink daqp numpy
W=../../app/src/main/assets/web
node intent.mjs $W                        # intent.json: every frame of every plan
python3 check.py intent.json              # what the plans would do to a real body
python3 solve.py solved.json              # about 5 minutes on 2 cores; add move ids to solve only those
python3 check.py solved.json              # joint ranges, limbs inside limbs, gear inside the body
python3 quality.py solved.json            # contacts and smoothness
python3 bake.py solved.json $W/motion-data.js
```

Two exceptions: `stick-pass`, taking a stick over the head to the lower back, is allowed 22 degrees more shoulder rotation
than average, and `kb-halo` 12. The ranges are typical adult values, rounded, and not a medical model.
