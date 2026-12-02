import {cycleInfo} from './domain.mjs';

const legacyKeys = ['rezepte:cycleStart', 'rezepte:cycleLength', 'gartenMuttiCycleStart', 'gartenMuttiCycleLen'];

// Old device-wide entries have no owner. Only use them as deletion targets.
export function localCycleSettings(userId, getStorage = () => globalThis.localStorage) {
  if (!userId || typeof userId !== 'string') throw new Error('Bitte erneut anmelden.');
  const key = 'rezepte:cycle:' + userId;
  return {
    read() {
      try {
        const value = JSON.parse(getStorage().getItem(key));
        if (value && cycleInfo(value.start, value.length)) return value;
      } catch {}
      return null;
    },
    save(start, length) {
      if (!cycleInfo(start, length)) return false;
      try {
        getStorage().setItem(key, JSON.stringify({start, length: Number(length)}));
        return true;
      } catch { return false; }
    },
    remove() {
      try {
        const storage = getStorage();
        for (const name of [key, ...legacyKeys]) storage.removeItem(name);
        return true;
      } catch { return false; }
    }
  };
}
