# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2027-01-01

### Added

- Random morning and evening sessions from 103 moves, for three places with their own gear.
- One session clock with a countdown for each move, change-over time, beeps, and pause.
- Skip with a replacement, undo, drop, and filters for gear, single moves, jumping and sore spots.
- A 3D athlete for every move, which you can turn with a finger. Each movement was solved with the MuJoCo physics engine
  for a body with human joint ranges and solid limbs. A flat figure stands in without WebGL.
- Random, but even: as many upper as lower body moves in every session.
- A log of the last seven days.
- Settings are kept as you left them.
- No permissions. CI checks the permission list and uses the app on an emulator.
