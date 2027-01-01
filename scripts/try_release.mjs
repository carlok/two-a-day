// Opens the published APK on an emulator, as a person would: it is smaller than the test build (unused code is taken out),
// so it has to show that it still starts, runs the clock and can share. It sees only what is on the screen.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const PKG = 'io.github.carlok.twoaday', adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 28 }).toString(), wait = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync('smoke', { recursive: true });
const shot = n => fs.writeFileSync(`smoke/release-${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 }));
/** What can be read on the screen now, with the middle of each thing. */
function screen() {
  let xml = ''; // while things move it may not get a reading: then there is none this time
  try { adb('shell', 'rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml'); xml = adb('shell', 'cat', '/sdcard/ui.xml'); } catch { return []; }
  return [...xml.matchAll(/<node [^>]*>/g)].map(([n]) => { const g = k => n.match(new RegExp(` ${k}="([^"]*)"`))?.[1] || '', b = g('bounds').match(/\d+/g)?.map(Number) || [0, 0, 0, 0]; return { text: g('text') || g('content-desc'), x: (b[0] + b[2]) >> 1, y: (b[1] + b[3]) >> 1, big: b[2] > b[0] && b[3] > b[1] }; }).filter(n => n.text && n.big);
}
async function see(what, test, seconds = 60) {
  let last = []; for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(1500)) { last = screen(); const n = last.find(x => test(x.text)); if (n) { console.log('ok:', what); return n; } }
  shot('failed'); throw new Error(`not seen: ${what}. On the screen: ${last.map(x => x.text).slice(0, 40).join(' / ')}`);
}
const tap = n => adb('shell', 'input', 'tap', String(n.x), String(n.y)), is = t => x => x === t;

adb('shell', 'settings', 'put', 'global', 'animator_duration_scale', '0'); // he stands still, so that the screen can be read
adb('install', '-r', process.argv[2]); adb('logcat', '-c'); adb('shell', 'am', 'start', '-W', '-n', `${PKG}/${PKG}.MainActivity`);
const start = await see('it opens on the first screen', is('Start'), 120); await wait(5000); shot('1-home');
tap(start); await see('Start runs the clock', is('Pause')); await wait(12000); shot('2-session');
const a = (await see('the move is counting down', x => /^0:\d\d$/.test(x))).text; await wait(3000); const b = screen().find(x => /^0:\d\d$/.test(x.text))?.text; if (a === b) throw new Error(`the clock stands at ${a}`);
tap(await see('there is an End', is('End'))); tap(await see('End goes back or shows the result', x => x === 'Menu'));
await see('the menu names the version', x => x === process.argv[3]); shot('3-menu');
tap(await see('the app can be shared', x => x.startsWith('Share the app'))); tap(await see('there is a Send', is('Send')));
for (let i = 0; ; i++) { if (/Chooser|Resolver/.test(adb('shell', 'dumpsys', 'activity', 'activities').match(/(topResumedActivity|mResumedActivity)[^\n]*/)?.[0] || '')) { console.log('ok: Send opens Android\'s own sheet'); break; } if (i > 15) { shot('failed'); throw new Error('no share sheet'); } await wait(1000); }
shot('4-sheet');
if (new RegExp(`FATAL EXCEPTION[\\s\\S]{0,400}${PKG}`).test(adb('logcat', '-d'))) throw new Error('it crashed');
console.log('ok: no crash');
