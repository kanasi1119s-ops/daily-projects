import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const core = read('src/core.js').replace(/^export /gm, '');
const app = read('src/app.js').replace(/^import .*\n/gm, '');
const script = `(() => {\n${core}\n${app}\n})();`.replace(/<\/script/gi, '<\\/script');
mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/iryohi-matome.html', root), read('src/index.html').replace('/*SCRIPT*/', () => script));
console.log('dist/iryohi-matome.html');
