import test from 'node:test';
import assert from 'node:assert/strict';
import {access, mkdtemp, readFile, rm, stat, symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {writePrivateImport} from '../scripts/private-import-file.mjs';

test('the published tree contains food references only and rejects export writes, including via directory symlinks', async () => {
  const data = fileURLToPath(new URL('../data/',import.meta.url));
  const tmp = await mkdtemp(join(tmpdir(),'private-import-'));
  try {
    await assert.rejects(access(join(data,'recipe-expansion-20261101.json')), {code:'ENOENT'});
    const publicFood = JSON.parse(await readFile(join(data,'food-references.json'),'utf8'));
    assert.deepEqual(Object.keys(publicFood).sort(), ['attribution','foods']);
    assert.ok(publicFood.foods.every(food => Object.keys(food).sort().join(',') === 'label,per100,source'));
    await symlink(data, join(tmp,'app'), 'dir');
    await assert.rejects(writePrivateImport(join(tmp,'app','test-export.json'),'test'), /außerhalb/);
    const output = join(tmp,'private.json');
    await writePrivateImport(output,'test');
    await writePrivateImport(output,'updated');
    assert.equal(await readFile(output,'utf8'),'updated');
    assert.equal((await stat(output)).mode & 0o077,0);
    const alias = join(tmp,'private-link.json');
    await symlink(output,alias);
    await writePrivateImport(alias,'separate');
    assert.equal(await readFile(output,'utf8'),'updated');
    assert.equal(await readFile(alias,'utf8'),'separate');
  } finally { await rm(tmp,{recursive:true,force:true}); }
});
