import { create } from 'zustand';
import { LIBRARY } from '../data/materials';
import { buildProposal } from '../scan/proposal';
import { roomPlanToScanResult } from '../scan/roomPlan';
import type { ScanProposal } from '../scan/types';
import { usePhotos } from './photos';
import { useStore } from './store';

/**
 * The state of a room scan: the API key of the user, the scan in progress,
 * and the proposal that the user examines.
 *
 * The API key stays in the storage of this browser (localStorage). It is not
 * in the saved app state, not in the repo, and not in the build. The app
 * sends it only to the Anthropic API, together with a photo scan.
 */

const KEY_STORAGE = 'room-sense-anthropic-key';

function readKey(): string {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

function writeKey(key: string): void {
  try {
    if (key) localStorage.setItem(KEY_STORAGE, key);
    else localStorage.removeItem(KEY_STORAGE);
  } catch {
    // The key then stays only in memory, until the page closes.
  }
}

interface ScanState {
  apiKey: string;
  busy: boolean;
  error: string | null;
  /** A short message about the last action. */
  message: string | null;
  proposal: ScanProposal | null;
  /** Changes with each new proposal. The review uses it to start again. */
  proposalId: number;
  setApiKey: (key: string) => void;
  /** Send the photos to the Anthropic API and make a proposal from the answer. */
  scanPhotos: () => Promise<void>;
  /** Read an Apple RoomPlan scan file and make a proposal from it. Nothing leaves the browser. */
  importRoomPlan: (file: File) => Promise<void>;
  /** Remove the proposal and show a message. */
  finish: (message: string | null) => void;
}

export const useScan = create<ScanState>()((set, get) => ({
  apiKey: readKey(),
  busy: false,
  error: null,
  message: null,
  proposal: null,
  proposalId: 0,

  setApiKey: (key) => {
    const apiKey = key.trim();
    writeKey(apiKey);
    set({ apiKey });
  },

  scanPhotos: async () => {
    const { apiKey, busy } = get();
    const photos = usePhotos.getState().photos;
    if (busy || !apiKey || photos.length === 0) return;
    set({ busy: true, error: null, message: null });
    // The scan code and the Anthropic SDK load only when the user starts a scan.
    const vision = await import('../scan/claudeVision');
    try {
      const raw = await vision.scanWithClaude(
        apiKey,
        photos.map((photo) => ({ blob: photo.blob, surface: photo.surface })),
        LIBRARY,
      );
      const proposal = buildProposal(raw, 'vision', useStore.getState().room.size, LIBRARY);
      set({ busy: false, proposal, proposalId: get().proposalId + 1 });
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
    set({ proposal, proposalId: get().proposalId + 1 });
  },

  finish: (message) => set({ proposal: null, message, error: null }),
}));
