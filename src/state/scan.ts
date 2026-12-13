import { create } from 'zustand';
import { LIBRARY } from '../data/materials';
import { PHOTO_SCAN_ENABLED } from '../features';
import { buildProposal } from '../scan/proposal';
import { roomPlanToScanResult } from '../scan/roomPlan';
import type { ScanProposal, ScanUsage } from '../scan/types';
import { loadStoredKey, saveStoredKey, type KeyStore } from './keyStorage';
import { usePhotos } from './photos';
import { useStore } from './store';

/**
 * The state of a room scan: the API key of the user, the scan in progress,
 * and the proposal that the user examines.
 *
 * The API key stays in the memory of the page. It is gone when the page closes
 * or loads again. The browser keeps the key only if the user selects "Remember
 * the key on this computer" (see keyStorage.ts). The key is not in the saved
 * app state, not in the repo, and not in the build. The app sends it only to
 * the Anthropic API, together with a photo scan.
 */

function keyStore(): KeyStore | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

const storedKey = loadStoredKey(keyStore(), PHOTO_SCAN_ENABLED);

interface ScanState {
  apiKey: string;
  /** The user asked the browser to keep the key. */
  rememberKey: boolean;
  busy: boolean;
  error: string | null;
  /** A short message about the last action. */
  message: string | null;
  proposal: ScanProposal | null;
  /** Changes with each new proposal. The review uses it to start again. */
  proposalId: number;
  /** The tokens of the last photo scan. null for a scan file and before the first scan. */
  usage: ScanUsage | null;
  setApiKey: (key: string) => void;
  setRememberKey: (remember: boolean) => void;
  /** Remove the key from the page and from the storage of the browser. */
  removeKey: () => void;
  /** Send the photos to the Anthropic API and make a proposal from the answer. */
  scanPhotos: () => Promise<void>;
  /** Read an Apple RoomPlan scan file and make a proposal from it. Nothing leaves the browser. */
  importRoomPlan: (file: File) => Promise<void>;
  /** Remove the proposal and show a message. */
  finish: (message: string | null) => void;
}

export const useScan = create<ScanState>()((set, get) => ({
  apiKey: storedKey.apiKey,
  rememberKey: storedKey.remember,
  busy: false,
  error: null,
  message: null,
  proposal: null,
  proposalId: 0,
  usage: null,

  setApiKey: (key) => {
    const apiKey = key.trim();
    saveStoredKey(keyStore(), { apiKey, remember: get().rememberKey });
    set({ apiKey });
  },

  setRememberKey: (rememberKey) => {
    saveStoredKey(keyStore(), { apiKey: get().apiKey, remember: rememberKey });
    set({ rememberKey });
  },

  removeKey: () => {
    saveStoredKey(keyStore(), { apiKey: '', remember: false });
    set({ apiKey: '', rememberKey: false });
  },

  scanPhotos: async () => {
    // A production build has no photo scan until a live scan is verified. See features.ts.
    if (!PHOTO_SCAN_ENABLED) return;
    const { apiKey, busy } = get();
    const photos = usePhotos.getState().photos;
    if (busy || !apiKey || photos.length === 0) return;
    set({ busy: true, error: null, message: null });
    // The scan code and the Anthropic SDK load only when the user starts a scan.
    const vision = await import('../scan/claudeVision');
    try {
      const answer = await vision.scanWithClaude(
        apiKey,
        photos.map((photo) => ({ blob: photo.blob, surface: photo.surface })),
        LIBRARY,
      );
      const proposal = buildProposal(answer.result, 'vision', useStore.getState().room.size, LIBRARY);
      set({ busy: false, proposal, proposalId: get().proposalId + 1, usage: answer.usage });
    } catch (error) {
      const text = error instanceof vision.ScanError ? error.message : `The scan did not work. ${String(error)}`;
      set({ busy: false, error: text });
    }
  },

  importRoomPlan: async (file) => {
    set({ error: null, message: null });
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      set({ error: `The file "${file.name}" is not a JSON file.` });
      return;
    }
    const proposal = buildProposal(roomPlanToScanResult(data), 'roomplan', useStore.getState().room.size, LIBRARY);
    set({ proposal, proposalId: get().proposalId + 1, usage: null });
  },

  finish: (message) => set({ proposal: null, message, error: null }),
}));
