// Puts the page together in _site: the page itself, its pictures, and the whole app under app/ for the browser.
// The newest APK comes from the GitHub API: release.json holds the answer of /repos/.../releases?per_page=1.
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url), at = p => new URL(p, root), out = at('_site/');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(at('site/media/'), new URL('media/', out), { recursive: true });
fs.cpSync(at('app/src/main/assets/web/'), new URL('app/', out), { recursive: true });

const { MOVES } = vm.runInNewContext(fs.readFileSync(at('app/src/main/assets/web/moves.js'), 'utf8') + '\n;({ MOVES })');
const app = fs.readFileSync(at('app/src/main/assets/web/index.html'), 'utf8'), media = fs.readFileSync(at('site/media.py'), 'utf8');
const SHOW = Object.fromEntries([...media.match(/^GEAR = (\{[\s\S]*?\})$/m)[1].matchAll(/'(\w+)': \[([^\]]*)\]/g)].map(m => [m[1], [...m[2].matchAll(/'([\w-]+)'/g)].map(x => x[1])]));
const half = m => ({ push: 'U', pull: 'U', legs: 'L', hinge: 'L' })[m.p] || 'X';

let page = fs.readFileSync(at('site/index.html'), 'utf8');
const put = (a, b) => { if (!page.includes(a)) throw new Error('not in the page: ' + a); page = page.replaceAll(a, () => b); };
put('__MOVES__', JSON.stringify(MOVES.map(m => [m.id, m.n, m.g || '', half(m), m.p])));
put('__SHOW__', JSON.stringify(SHOW));
put('__COUNT__', String(MOVES.length));
put('__QR__', app.match(/<div id="qr">(<svg[\s\S]*?<\/svg>)/)[1]);

const file = at('release.json'), r = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8'))[0] : null, apk = r?.assets?.find(a => a.name.endsWith('.apk'));
if (apk) {
  const day = new Date(r.published_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  put('data-apk href="https://github.com/carlok/two-a-day/releases"', `href="${apk.browser_download_url}"`);
  put('<span data-size></span>', ` The download is ${(apk.size / 1e6).toFixed(1)} MB.`);
  put('<p class="small" data-version></p>', `<p class="small">Version ${r.tag_name.replace(/^v/, '')}, ${day}.${r.prerelease ? ' This is a test build: uninstall an older one before you install it.' : ''} <a href="${r.html_url}">Checksum and notes</a></p>`);
  console.log('links to', apk.name);
} else { put('<span data-size></span>', ''); put('<p class="small" data-version></p>', ''); console.log('no release yet: links to the list of releases'); }
fs.writeFileSync(new URL('index.html', out), page);
if (fs.existsSync(at('coverage.json'))) fs.copyFileSync(at('coverage.json'), new URL('coverage.json', out)); // for the badge in the README

// In the browser the app can go on a phone's home screen.
const head = '<link rel="icon" href="../media/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="../media/icon-180.png"><link rel="manifest" href="manifest.webmanifest"><meta name="apple-mobile-web-app-capable" content="yes">\n</head>';
fs.writeFileSync(new URL('app/index.html', out), app.replace('</head>', () => head));
fs.writeFileSync(new URL('app/manifest.webmanifest', out), JSON.stringify({ name: 'Two a day', short_name: 'Two a day', start_url: './', display: 'standalone', background_color: '#ffffff', theme_color: '#ffb938', icons: [{ src: '../media/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '../media/icon.svg', sizes: 'any', type: 'image/svg+xml' }] }));

for (const f of page.matchAll(/(?:src|srcset|href)="((?:media|app)\/[^"#$]*)"/g)) if (!fs.existsSync(new URL(f[1], out))) throw new Error('missing: ' + f[1]);
for (const id of [...new Set(Object.values(SHOW).flat())]) for (const x of ['avif', 'webp']) if (!fs.existsSync(new URL(`media/${id}.${x}`, out))) throw new Error(`missing: media/${id}.${x}`);
for (const [k, ids] of Object.entries(vm.runInNewContext('(' + page.match(/const HERO = (\{.*?\});/)[1] + ')'))) for (const id of ids) for (const x of ['avif', 'webp']) if (!fs.existsSync(new URL(`media/${k}-${id}.${x}`, out))) throw new Error(`missing: media/${k}-${id}.${x}`);
