// Drives the installed debug app on an emulator through the WebView's debugging port, and saves screenshots.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const PKG = 'io.github.carlok.twoaday.debug', MAIN = `${PKG}/io.github.carlok.twoaday.MainActivity`;
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 28 });
const wait = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync('smoke', { recursive: true });
const shot = name => fs.writeFileSync(`smoke/${name}.png`, adb('exec-out', 'screencap', '-p'));

async function open() {
  adb('shell', 'am', 'start', '-W', '-n', MAIN);
  for (let i = 0; i < 60; i++) {
    await wait(2000);
    try {
      const pid = adb('shell', 'pidof', PKG).toString().trim();
      adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${pid}`);
      const page = (await (await fetch('http://127.0.0.1:9222/json')).json()).find(p => p.url.includes('index.html'));
      if (!page) continue;
      const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
      let n = 0; const waiting = {};
      ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) waiting[m.id]?.(m.result); else if (m.method === 'Runtime.exceptionThrown') { console.error(m.params.exceptionDetails); process.exitCode = 1; } };
      const send = (method, params = {}) => new Promise(ok => { waiting[++n] = ok; ws.send(JSON.stringify({ id: n, method, params })); });
      await send('Runtime.enable');
      const ask = async expression => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })).result?.value;
      return { ask, text: id => ask(`document.getElementById('${id}')?.innerText`), click: id => ask(`document.getElementById('${id}').click()`) };
    } catch { /* not up yet */ }
  }
  throw new Error('the page never appeared');
}
async function until(what, test, seconds = 40) {
  for (let i = 0; i < seconds * 2; i++) { if (await test()) return console.log('ok:', what); await wait(500); }
  shot('failed'); throw new Error(`gave up waiting: ${what}`);
}

try {
  let p = await open();
  await until('the page is drawn', async () => (await p.text('start')) === 'Start');
  await until('the fonts have loaded', () => p.ask(`document.fonts.ready.then(f => [...f].some(x => x.family.includes('Barlow') && x.status === 'loaded'))`));
  if (await p.ask(`document.querySelectorAll('#fig *, #list svg.f').length`)) throw new Error('the flat figure shows while the athlete loads');
  await until('the 3D athlete has loaded', () => p.ask(`!!document.querySelector('#pic canvas')`), 90);
  console.log('WebView', await p.ask('navigator.userAgent.match(/Chrome.[0-9.]+/)[0]'), '| bars', await p.ask(`getComputedStyle(document.documentElement).getPropertyValue('--sat') + ' ' + getComputedStyle(document.documentElement).getPropertyValue('--sab')`));
  await wait(6000); shot('1-home');

  const field = (id, v) => p.ask(`(() => { const e = document.getElementById('${id}'); ${v ? `e.value = ${v}; e.onchange({ target: e });` : ''} return e.value; })()`);
  await field('main', 17); await field('work', 45); await p.ask(`document.querySelector('[data-gear=dumbbell]').click()`); await wait(1500);
  adb('shell', 'am', 'force-stop', PKG);
  p = await open();
  await until('the settings are still there', async () => (await field('main')) === '17' && (await field('work')) === '45' && (await p.ask(`document.querySelector('[data-gear=dumbbell]').getAttribute('aria-pressed')`)) === 'false');
  await until('the athlete is back', () => p.ask(`!!document.querySelector('#pic canvas')`), 90);

  await p.click('start');
  const first = await p.text('clock');
  await until('the clock runs by itself', async () => (await p.text('clock')) !== first && (await p.text('run')) === 'Pause');
  await wait(3000); shot('2-session');
  for (let i = 0; i < 3; i++) await p.click('nextb');
  await until('Next moves on', async () => (await p.text('title')) === 'Warm-up 4 of 5');
  await p.click('skip');
  const fresh = await p.text('clock');
  await until('Skip goes on with another move by itself', async () => (await p.text('run')) === 'Pause' && (await p.text('clock')) !== fresh && !(await p.ask(`document.getElementById('skipnote').hidden`)));
  shot('3-skipped'); await p.click('run');
  const held = await p.text('clock'); await wait(3000);
  if (await p.text('clock') !== held) throw new Error('the clock ran while on hold');

  adb('shell', 'am', 'force-stop', PKG);
  p = await open();
  await until('a killed session comes back on hold', async () => (await p.text('title')) === 'Warm-up 4 of 5' && (await p.text('run')) !== 'Pause');
  adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
  await until('the Back button goes back one move', async () => (await p.text('title')) === 'Warm-up 3 of 5');
  await p.click('end');
  await until('End shows the result', async () => (await p.text('title')) === 'Done');
  await wait(4000); shot('4-done');
  await p.click('dshare');
  await until('the picture of the result is drawn', () => p.ask(`(() => { const c = document.getElementById('card'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return new Set(new Uint32Array(d.buffer)).size > 2000 && !document.getElementById('send').hidden; })()`));
  await wait(1500); shot('4-share');
  const top = () => adb('shell', 'dumpsys', 'activity', 'activities').toString().match(/(topResumedActivity|mResumedActivity)[^\n]*/)?.[0] || '';
  for (const k of ['me', 'app']) {
    await p.ask(`document.querySelector('[data-what=${k}]').click()`); await p.click('send');
    await until(`sharing ${k === 'me' ? 'the results' : 'the app'} opens Android's own sheet`, async () => /Chooser|Resolver/.test(top()), 20);
    await wait(2500); shot(`4-sheet-${k}`); adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); await until('and Back returns to the app', async () => top().includes(PKG), 20);
  }
  await p.ask('goBack()');
  const peek = adb('shell', `content read --uri content://${PKG}.share/two-a-day.png 2>&1 | head -c 400; true`).toString(); // the picture was there a moment ago
  if (!/Permission Denial|SecurityException|not exported/i.test(peek)) throw new Error('the shared picture can be read by anyone: ' + peek.slice(0, 120)); console.log('ok: nobody else can read the shared picture');
  await p.click('menub'); await until('the menu has the credits', async () => (await p.text('menu')).includes('MakeHuman') && (await p.text('ver')).length > 2); shot('4-menu'); await p.ask('goBack()');
  await p.click('close'); await until('the evening is next', async () => (await p.ask('document.body.dataset.slot')) === 'pm' || (await p.text('title')) !== 'Done');
  await p.ask(`document.querySelector('[data-slot=pm]').click()`); await wait(8000); shot('5-evening');
} finally {
  let log = null; // without the log there is no telling whether it crashed, so this must work, but the emulator may drop the line once
  for (let i = 1; log === null; i++) try { log = adb('logcat', '-d').toString(); } catch (e) { if (i === 4) throw new Error('the log could not be read: ' + String(e.message).slice(0, 200)); console.log('reading the log again'); await wait(5000); execFileSync('adb', ['wait-for-device'], { timeout: 60000 }); }
  fs.writeFileSync('smoke/logcat.txt', log);
  if (new RegExp(`FATAL EXCEPTION[\\s\\S]{0,400}${PKG}`).test(log)) { console.error('the app crashed, see logcat.txt'); process.exitCode = 1; }
}
process.exit();
