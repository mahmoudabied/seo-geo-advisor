#!/usr/bin/env node
// Syntax-checks every JavaScript file in src/ and scripts/ (replaces a hand-maintained list).
import { readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const entries = await readdir(root, { recursive: true });
const files = entries.filter(f => /^(src|scripts)[\\/].*\.js$/.test(f));
for (const file of files) execFileSync(process.execPath, ['--check', file], { cwd: root, stdio: 'inherit' });
console.log(`Syntax OK: ${files.length} files`);
