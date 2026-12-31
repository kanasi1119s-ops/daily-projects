import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const f of ['index.html', 'style.css', 'src']) await cp(f, `dist/${f}`, { recursive: true });
console.log('dist/ を作成しました');
