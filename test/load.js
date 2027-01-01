// The app's scripts are plain browser scripts that see each other as globals. This loads them the same way for the tests.
const fs = require('node:fs'), path = require('node:path');
const WEB = path.join(__dirname, '../app/src/main/assets/web'), file = f => path.join(WEB, f);
globalThis.window = globalThis;
const moves = require(file('moves.js')); Object.assign(globalThis, moves);
const session = require(file('session.js'));
const constant = (f, name) => new Function(fs.readFileSync(file(f), 'utf8') + `;return ${name}`)();
let athlete;
/** The athlete, without a screen: what he should do (pose) and what is shown (clip). */
function loadAthlete() {
  if (athlete) return athlete;
  globalThis.THREE = require(file('three.min.js')); globalThis.AV = constant('avatar-data.js', 'AV'); globalThis.CLIPS = constant('motion-data.js', 'CLIPS');
  return athlete = require(file('avatar.js'));
}
/** Chance that can be repeated: the same seed draws the same session. */
function seeded(seed, run) {
  const real = Math.random; let a = seed >>> 0;
  Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  try { return run(); } finally { Math.random = real; }
}
/** A page's worth of state around the session logic. */
function app(prefs = {}, log = {}) {
  const st = { prefs: session.cleanPrefs({ v: 2, ...prefs }), log, S: null }; return Object.assign(session.sessionFor(st), { st });
}
module.exports = { moves, session, loadAthlete, seeded, app, file };
