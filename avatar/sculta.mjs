// node sculta.mjs gear  ->  runs gear.pipe through Sculta and writes gear.glb
import { loadSculta } from 'sculta-3d';
import fs from 'node:fs';
const name = process.argv[2], session = (await loadSculta()).createSession();
const seen = session.eval(fs.readFileSync(`${name}.pipe`, 'utf8'), { strict: false });
if (!seen.ok) { console.error(seen); process.exit(1); }
fs.writeFileSync(`${name}.glb`, session.exportSceneBytes('glb'));
console.log(name, Object.keys(seen.parts).length, 'parts');
