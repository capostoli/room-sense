import { describe, expect, it } from 'vitest';
import { KEY_STORAGE, loadStoredKey, REMEMBER_STORAGE, saveStoredKey, type KeyStore } from './keyStorage';

/** A storage in memory, with the same interface as localStorage. */
function memoryStore(start: Record<string, string> = {}): KeyStore & { data: Map<string, string> } {
  const data = new Map(Object.entries(start));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const blockedStore: KeyStore = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
  removeItem: () => {
    throw new Error('blocked');
  },
};

describe('key storage', () => {
  it('keeps nothing in the storage by default', () => {
    const store = memoryStore();
    saveStoredKey(store, { apiKey: 'sk-test', remember: false });
    expect(store.data.size).toBe(0);
    expect(loadStoredKey(store, true)).toEqual({ apiKey: '', remember: false });
  });

  it('keeps the key only when the user asks for it', () => {
    const store = memoryStore();
    saveStoredKey(store, { apiKey: 'sk-test', remember: true });
    expect(store.data.get(KEY_STORAGE)).toBe('sk-test');
    expect(loadStoredKey(store, true)).toEqual({ apiKey: 'sk-test', remember: true });
  });

  it('removes the key from the storage when the user stops the opt-in', () => {
    const store = memoryStore();
    saveStoredKey(store, { apiKey: 'sk-test', remember: true });
    saveStoredKey(store, { apiKey: 'sk-test', remember: false });
    expect(store.data.size).toBe(0);
  });

  it('removes the key from the storage when the key is empty', () => {
    const store = memoryStore();
    saveStoredKey(store, { apiKey: 'sk-test', remember: true });
    saveStoredKey(store, { apiKey: '', remember: true });
    expect(store.data.size).toBe(0);
  });

  it('deletes a key that version 0.1.0 kept with no opt-in', () => {
    const store = memoryStore({ [KEY_STORAGE]: 'sk-old' });
    expect(loadStoredKey(store, true)).toEqual({ apiKey: '', remember: false });
    expect(store.data.size).toBe(0);
  });

  it('deletes a kept key when the scan is off in the build', () => {
    const store = memoryStore({ [KEY_STORAGE]: 'sk-test', [REMEMBER_STORAGE]: '1' });
    expect(loadStoredKey(store, false)).toEqual({ apiKey: '', remember: false });
    expect(store.data.size).toBe(0);
  });

  it('does not change other entries of the storage', () => {
    const store = memoryStore({ 'room-sense-v1': '{}', [KEY_STORAGE]: 'sk-old' });
    loadStoredKey(store, true);
    saveStoredKey(store, { apiKey: '', remember: false });
    expect(store.data.get('room-sense-v1')).toBe('{}');
  });

  it('works with no storage and with a blocked storage', () => {
    expect(loadStoredKey(null, true)).toEqual({ apiKey: '', remember: false });
    expect(loadStoredKey(blockedStore, true)).toEqual({ apiKey: '', remember: false });
    expect(() => saveStoredKey(null, { apiKey: 'sk-test', remember: true })).not.toThrow();
    expect(() => saveStoredKey(blockedStore, { apiKey: 'sk-test', remember: true })).not.toThrow();
  });
});
