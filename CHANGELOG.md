# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.2] - 2027-01-02

### Added

- A button on the picture shows that the athlete can be turned: drag him, or tap it for a quarter turn.

## [0.1.1] - 2027-01-01

### Changed

- Swapping a move goes straight on with the new one, also when the clock was paused.
- The athlete appears at once as he is: the flat figure no longer flashes by while he loads. It still stands in where there is no 3D.
- All moves were solved again with the shape of his real skin, and measured as they are drawn by a new [audit](avatar/audit/README.md).

### Fixed

- Bird dog lifted both hands in its first half. Lunges put the back foot down before the knee bends, not at the bottom.
- Seated twist, hug, halo, bicycle, shoulder taps and cat-cow: hands and elbows go where the words say, and not through head, chest or legs.
- Bodies that hovered over the mat or the bench, or sank into it. Hands on the hips that went in.
- Step-ups, skater hops, squat jumps, burpees, pull-ups and single-leg moves that no one could have balanced.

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
