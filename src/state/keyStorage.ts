/**
 * Where the Anthropic API key of the user stays.
 *
 * The default is the memory of the page only: the key is gone when the page
 * closes or loads again. The browser keeps the key only when the user selects
 * "Remember the key on this computer". Then the key and a mark are in the
 * storage of the browser (localStorage) until the user removes the key.
 *
 * A script on the page can read localStorage. For this reason the storage is
 * an opt-in, and not the default.
 *
 * The functions in this file have no React code and no network code.
 */

export const KEY_STORAGE = 'room-sense-anthropic-key';
/** The mark that the user asked the browser to keep the key. */
export const REMEMBER_STORAGE = 'room-sense-anthropic-key-remember';
const REMEMBER_ON = '1';

/** The part of the Web Storage interface that this file uses. */
export interface KeyStore {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface StoredKey {
  apiKey: string;
  remember: boolean;
}

const NO_KEY: StoredKey = { apiKey: '', remember: false };

function clear(store: KeyStore): void {
  store.removeItem(KEY_STORAGE);
  store.removeItem(REMEMBER_STORAGE);
}

/**
 * Read the key at the start of the page.
 *
 * The function gives a key only if the user asked the browser to keep it. It
 * deletes all other keys:
 * - a key with no mark. Version 0.1.0 of the scan kept each key with no question.
 * - each key, if the scan is off in this build. The user then has no button to remove it.
 *
 * @param store `null` if the browser gives no storage.
 */
export function loadStoredKey(store: KeyStore | null, scanEnabled: boolean): StoredKey {
  if (!store) return NO_KEY;
  try {
    const apiKey = store.getItem(KEY_STORAGE) ?? '';
    const remember = store.getItem(REMEMBER_STORAGE) === REMEMBER_ON;
    if (scanEnabled && remember && apiKey) return { apiKey, remember: true };
    clear(store);
  } catch {
    // The browser blocks the storage. The key then stays only in memory.
  }
  return NO_KEY;
}

/** Keep the key in the storage if the user asked for it. If not, make sure that the storage has no key. */
export function saveStoredKey(store: KeyStore | null, key: StoredKey): void {
  if (!store) return;
  try {
    if (key.remember && key.apiKey) {
      store.setItem(KEY_STORAGE, key.apiKey);
      store.setItem(REMEMBER_STORAGE, REMEMBER_ON);
    } else {
      clear(store);
    }
  } catch {
    // The browser blocks the storage. The key then stays only in memory.
  }
}
