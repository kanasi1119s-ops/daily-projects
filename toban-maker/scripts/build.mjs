import { cpSync, rmSync } from 'node:fs';
const from = new URL('../public/', import.meta.url);
const to = new URL('../dist/', import.meta.url);
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
console.log('dist/ を作成しました');
