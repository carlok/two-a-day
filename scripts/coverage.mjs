// Runs the unit tests and measures how much of the app's own scripts they use. Prints a table, writes coverage.json for the
// badge, and fails below the floor. node scripts/coverage.mjs
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

const WEB = 'app/src/main/assets/web/', FLOOR = { 'session.js': [100, 95], 'moves.js': [98, 90], 'avatar.js': [60, 60] }; // lines, branches
const run = spawnSync('node', ['--test', '--experimental-test-coverage', `--test-coverage-include=${WEB}{session,moves,avatar}.js`, '--test-reporter=spec', '--test-reporter-destination=stdout', '--test-reporter=lcov', '--test-reporter-destination=coverage.lcov', 'test/session.test.js', 'test/moves.test.js', 'test/motion.test.js'], { stdio: 'inherit' });
if (run.status) process.exit(run.status);

const files = {};
for (const part of fs.readFileSync('coverage.lcov', 'utf8').split('end_of_record')) {
  const f = part.match(/SF:(.*)/)?.[1]; if (!f) continue; const n = k => Number(part.match(new RegExp(`^${k}:(\\d+)`, 'm'))?.[1] || 0), pc = (h, t) => t ? h / t * 100 : 100;
  files[f.split('/').pop()] = { lines: pc(n('LH'), n('LF')), branches: pc(n('BRH'), n('BRF')), functions: pc(n('FNH'), n('FNF')), LH: n('LH'), LF: n('LF') };
}
const r = x => x.toFixed(1) + '%', rows = Object.entries(files), all = rows.reduce((a, [, f]) => [a[0] + f.LH, a[1] + f.LF], [0, 0]), total = all[0] / all[1] * 100;
const table = ['| File | Lines | Branches | Functions |', '|---|---|---|---|', ...rows.map(([k, f]) => `| ${k} | ${r(f.lines)} | ${r(f.branches)} | ${r(f.functions)} |`), `| **Together** | **${r(total)}** | | |`].join('\n');
console.log('\n' + table);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Unit test coverage\n\n${table}\n\nThe screen itself (index.html, and the WebGL part of avatar.js) is exercised on the emulator and is not in these numbers.\n`);
fs.writeFileSync('coverage.json', JSON.stringify({ schemaVersion: 1, label: 'coverage', message: `${Math.floor(total)}%`, color: total >= 90 ? 'brightgreen' : total >= 75 ? 'green' : 'yellow' }));
const low = Object.entries(FLOOR).flatMap(([k, [l, b]]) => !files[k] ? [`${k} was not measured`] : [files[k].lines < l && `${k}: lines ${r(files[k].lines)}, floor ${l}%`, files[k].branches < b && `${k}: branches ${r(files[k].branches)}, floor ${b}%`].filter(Boolean));
if (low.length) { console.error('\nBelow the floor:\n' + low.join('\n')); process.exit(1); }
