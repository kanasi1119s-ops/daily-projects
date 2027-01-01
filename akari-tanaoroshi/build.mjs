import { rm, mkdir, cp } from 'node:fs/promises';
const dist = new URL('./dist/', import.meta.url);
await rm(dist, { recursive: true, force: true });
await mkdir(dist);
for (const f of ['index.html', 'style.css', 'src']) {
  await cp(new URL(f, import.meta.url), new URL(f, dist), { recursive: true });
}
console.log('dist/ を作成しました');
