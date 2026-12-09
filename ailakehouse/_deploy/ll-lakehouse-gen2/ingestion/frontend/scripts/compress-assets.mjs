import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';

const compress = promisify(gzip);
const dist = fileURLToPath(new URL('../dist/', import.meta.url));

for (const entry of await readdir(dist, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !/\.(?:m?js|css)$/.test(entry.name)) continue;

  const source = join(entry.parentPath, entry.name);
  if ((await stat(source)).size < 1024) continue;
  const compressed = await compress(await readFile(source));
  await writeFile(source + '.gz', compressed);
}
