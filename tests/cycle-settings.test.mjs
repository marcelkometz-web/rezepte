import test from 'node:test';
import assert from 'node:assert/strict';
import {localCycleSettings} from '../src/cycle-settings.mjs';

test('cycle settings stay with the signed-in account on a shared device', () => {
  const entries = new Map([
    ['rezepte:cycleStart', '"2020-06-01"'], ['rezepte:cycleLength', '31'],
    ['gartenMuttiCycleStart','2020-06-01'], ['gartenMuttiCycleLen','31']
  ]);
  const storage = () => ({
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: key => entries.delete(key)
  });
  const a = localCycleSettings('test-a', storage), b = localCycleSettings('test-b', storage);
  assert.equal(a.read(), null);
  assert.equal(b.read(), null);
  assert.equal(a.save('2020-07-01', 26), true);
  assert.equal(b.read(), null);
  assert.deepEqual(localCycleSettings('test-a', storage).read(), {start:'2020-07-01', length:26});
  assert.equal(b.save('2020-08-03', 29), true);
  assert.equal(a.remove(), true);
  assert.equal(a.read(), null);
  assert.deepEqual(b.read(), {start:'2020-08-03', length:29});
  assert.equal(entries.size,1);
});

test('storage failure, a corrupt entry and signed-out state never reveal another record', () => {
  const blocked = localCycleSettings('test-a', () => { throw Error('unavailable'); });
  assert.equal(blocked.read(), null);
  assert.equal(blocked.save('2020-07-01', 28), false);
  assert.equal(blocked.remove(), false);
  assert.equal(localCycleSettings('test-b', () => ({getItem: () => '{'})).read(), null);
  assert.throws(() => localCycleSettings(null), /anmelden/);
});
