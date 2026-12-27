import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { list } from 'tar';

export function install(root, dest, plugin, engine) {
  const { name, version } = plugin;
  assert.match(name, /^dsh-[a-z0-9-]+$/);
  assert.match(version, /^\d+\.\d+\.\d+$/);
  const data = readFileSync(
    join(root, '.cache/packs', name + '-' + version + '.tgz'),
  );
  const tar = gunzipSync(data, { maxOutputLength: 2 ** 20 });
  const files = new Map();
  list({
    sync: true,
    onReadEntry(entry) {
      const key = entry.path.slice(8);
      assert.equal(entry.path, 'package/' + key);
      assert.equal(entry.type, 'File');
      assert.match(
        key,
        /^(LICENSE|CHANGELOG\.md|README(\.zh-CN)?\.md|package\.json|cordis\.patch\.yml|lib\/(index\.js|client\.js|build-info\.json))$/,
      );
      assert(!files.has(key));
      const chunks = [];
      files.set(key, chunks);
      entry.on('data', (chunk) => chunks.push(chunk));
    },
  }).end(tar);
  for (const key of [
    'package.json',
    'cordis.patch.yml',
    'lib/index.js',
    'lib/client.js',
    'lib/build-info.json',
  ])
    assert(files.has(key), key);
  const pkg = JSON.parse(Buffer.concat(files.get('package.json')));
  assert.equal(pkg.name, name);
  assert.equal(pkg.version, version);
  assert.equal(pkg.engines.dsh, engine);
  assert.equal(pkg.exports['.'], './lib/index.js');
  assert.equal(pkg.exports['./client'], './lib/client.js');
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  for (const [key, chunks] of files) {
    const bytes = Buffer.concat(chunks);
    if (key !== 'package.json')
      assert(
        bytes.equals(readFileSync(join(root, 'packages', name, key))),
        key,
      );
    else
      assert.deepEqual(
        pkg,
        JSON.parse(readFileSync(join(root, 'packages', name, key))),
      );
    const target = join(dest, name, key);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes, { flag: 'wx' });
  }
  return createHash('sha256').update(data).digest('hex');
}
