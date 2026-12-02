import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { parseCsv, stringifyCsv } from './csv.js';

const stamp = () => new Date().toISOString().replaceAll(':', '').replaceAll('-', '').replace(/\.\d{3}Z$/, 'Z');
export async function loadCsvFile(path) { return parseCsv(await readFile(path, 'utf8')); }
export async function saveJsonReport(data, outputPath) {
  const destination = resolve(outputPath);
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  return destination;
}
export async function saveCsvReport(rows, outputPath, headers) {
  const destination = resolve(outputPath);
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, stringifyCsv(rows, headers), 'utf8');
  return destination;
}
export function defaultReportPath(prefix, extension = 'json') { return resolve('reports', `${prefix}_${stamp()}.${extension}`); }
