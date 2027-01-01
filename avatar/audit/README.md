# Audit

Measures the moves as the app shows them: it opens the real page code in Chrome, takes the skin of the athlete and every piece of gear
at each moment of each move, and looks for what a body cannot do. The solver in [`avatar/motion`](../motion/README.md) works with
simplified solids; this looks at the 27,735 points that are drawn, so neither takes the other's word.

```
pip install playwright numpy scipy numba trimesh pillow
python3 capture.py out                    # films all moves in Chrome; add move ids for only those
python3 audit.py out                      # about a minute; the worst move comes first
python3 try_audit.py out                  # spoils good moves on purpose and checks that the audit notices
python3 sheet.py sheet.png squat plank    # pictures, to see what a number means
```

| What | How | Limit |
|---|---|---|
| Body in body | winding number of the skin | 1.8 cm where skin presses on skin; thighs 2.8, thigh on chest 3 |
| Gear, floor and bench in body | distance to the surface of each object | 1.6 cm, feet and hands in the floor 1 |
| Hands that leave their gear | distance from hand to gear | 1.2 cm |
| Feet and hands that slide | travel of the skin that touches the floor while the plan says it stands | 1.5 cm |
| Balance | segment masses (de Leva 1996) and their accelerations; can pushes from the floor, the bench or the bar, with friction 0.8, carry them? | 7 cm, 10 near a step or a hop, 30 while only the hands hold, 25 in flight |

The limits were set after looking at what was left, and each is meant to be what flesh, a rolling foot or the simple body model explains.
Two moves have their own, with the reason, in `MORE` in `audit.py`.

What it does not see: a hand that has shifted on its handle but still touches it (`quality.py` in `avatar/motion` measures that),
whether a joint is turned too far (`check.py` there), muscle force, and whether a move is good for you.
