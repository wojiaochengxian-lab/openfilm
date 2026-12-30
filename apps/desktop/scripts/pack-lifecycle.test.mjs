import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, copyFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { withPackLifecycleDisabled } from './pack-lifecycle.mjs';

test('pack listing and staged package never rebuild; original manifest is restored', () => {
  const dir = mkdtempSync(join(tmpdir(), 'typestudio-pack-'));
  try {
    const source = join(dir, 'source'), stage = join(dir, 'stage');
    mkdirSync(source); mkdirSync(stage);
    const manifest = JSON.stringify({
      name: 'typestudio-pack-fixture', version: '1.0.0',
      main: 'index.js', files: ['index.js'],
      scripts: {
        prepare: 'node -e "process.exit(17)"',
        prepack: 'node -e "process.exit(18)"',
        postpack: 'node -e "process.exit(19)"',
        start: 'node index.js'
      }
    }, null, 2) + '\n';
    const sourceManifest = join(source, 'package.json');
    writeFileSync(sourceManifest, manifest);
    writeFileSync(join(source, 'index.js'), 'console.log("ok");\n');
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const pack = (cwd, args) => execFileSync(npm, ['pack', '--ignore-scripts', '--json', ...args], { cwd, encoding: 'utf8', shell: process.platform === 'win32' });
    withPackLifecycleDisabled(source, () => {
      const [listing] = JSON.parse(pack(source, ['--dry-run']));
      assert.ok(listing.files.some(file => file.path === 'index.js'));
      for (const {path} of listing.files) copyFileSync(join(source, path), join(stage, path));
      assert.deepEqual(JSON.parse(readFileSync(join(stage, 'package.json'), 'utf8')).scripts, { start: 'node index.js' });
    });
    assert.equal(readFileSync(sourceManifest, 'utf8'), manifest);
    const [packed] = JSON.parse(pack(stage, ['--pack-destination', dir]));
    assert.ok(existsSync(join(dir, packed.filename)));
    assert.throws(() => withPackLifecycleDisabled(source, () => { throw Error('pack failed'); }), /pack failed/);
    assert.equal(readFileSync(sourceManifest, 'utf8'), manifest);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
