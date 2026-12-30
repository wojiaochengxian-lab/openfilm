import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Disable only npm packaging hooks while selecting and staging already-built files.
 * Keep all runtime metadata and other scripts, and restore the original bytes
 * even when npm pack or copying fails. The staged copy retains the disabled hooks.
 */
export function withPackLifecycleDisabled(directory, action) {
  const path = join(directory, 'package.json');
  const original = readFileSync(path);
  const manifest = JSON.parse(original.toString('utf8'));
  if (!manifest.scripts || !['prepare', 'prepack', 'postpack'].some(name => Object.hasOwn(manifest.scripts, name))) {
    return action();
  }
  for (const hook of ['prepare', 'prepack', 'postpack']) delete manifest.scripts[hook];
  try {
    writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n');
    return action();
  } finally {
    writeFileSync(path, original);
  }
}
