import {randomUUID} from 'node:crypto';
import {realpath, rename, rm, writeFile} from 'node:fs/promises';
import {basename, dirname, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

// GitHub Pages publishes this checkout. Only write recipe exports outside it.
export async function writePrivateImport(destination, contents) {
  const project = await realpath(fileURLToPath(new URL('../', import.meta.url)));
  const parent = await realpath(dirname(resolve(destination)));
  const path = join(parent, basename(destination));
  const fromProject = relative(project, path);
  if (fromProject !== '..' && !fromProject.startsWith('..' + sep)) {
    throw new Error('Private Importdateien außerhalb des App-Verzeichnisses speichern.');
  }
  const temporary = join(parent, '.recipe-import-' + randomUUID());
  await writeFile(temporary, contents, {flag: 'wx', mode: 0o600});
  try {
    await rename(temporary, path);
  } finally {
    await rm(temporary, {force: true});
  }
}
