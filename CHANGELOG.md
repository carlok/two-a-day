# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2027-01-01

### Added

- Random morning and evening sessions from 108 moves, for three places with their own gear: stick, dumbbells, kettlebell,
  exercise bike, bench, barbell, pull-up bar. 5 warm-up moves and 15 exercises unless you choose otherwise.
- One session clock with a countdown for each move, change-over time, beeps, and pause.
- Skip with a replacement, undo, drop, and filters for gear, single moves, jumping and sore spots.
- A 3D athlete for every move, which you can turn with a finger. Each movement was solved with the MuJoCo physics engine
  for a body with human joint ranges, solid limbs and solid gear, and his hands close round what they hold. A flat figure stands in without WebGL.
- Random, but even: as many upper as lower body moves in every session.
- A log of the last seven days.
- A menu with credits, and two things to share: the app (code or link) or a picture of your results.
- A web page with the download and the app in a browser.
- Settings are kept as you left them.
- Unit tests with coverage, and tests of form: a plank rests on its forearms, a press ends on straight arms.
- No permissions. CI checks the permission list and uses the app on an emulator.
