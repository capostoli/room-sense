import { del, get, set } from 'idb-keyval';
import { create } from 'zustand';
import { SURFACE_IDS, type SurfaceId } from '../acoustics/types';

/**
 * Photos of the room surfaces. The photos stay on this computer: the app
 * keeps them in the browser database (IndexedDB) and sends them to no server.
 */

const MAX_PHOTO_PX = 1600;
const key = (surface: SurfaceId) => `room-sense-photo-${surface}`;

interface PhotoState {
  /** Object URL of the photo for each surface. */
  urls: Partial<Record<SurfaceId, string>>;
  error: string | null;
  load: () => Promise<void>;
  setPhoto: (surface: SurfaceId, file: File) => Promise<void>;
  removePhoto: (surface: SurfaceId) => Promise<void>;
}

async function resize(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_PHOTO_PX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('The browser cannot draw the photo.');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The browser cannot save the photo.'))),
      'image/jpeg',
      0.85,
    );
  });
}

export const usePhotos = create<PhotoState>()((setState, getState) => ({
  urls: {},
  error: null,

  load: async () => {
    const urls: Partial<Record<SurfaceId, string>> = {};
    try {
      for (const surface of SURFACE_IDS) {
        const blob = await get<Blob>(key(surface));
        if (blob) urls[surface] = URL.createObjectURL(blob);
      }
      setState({ urls });
    } catch (error) {
      setState({ error: `The saved photos did not load. ${String(error)}` });
    }
  },

  setPhoto: async (surface, file) => {
    try {
      const blob = await resize(file);
      await set(key(surface), blob);
      const previous = getState().urls[surface];
      if (previous) URL.revokeObjectURL(previous);
      setState({ urls: { ...getState().urls, [surface]: URL.createObjectURL(blob) }, error: null });
    } catch (error) {
      setState({ error: `The photo did not load. ${String(error)}` });
    }
  },

  removePhoto: async (surface) => {
    const previous = getState().urls[surface];
    if (previous) URL.revokeObjectURL(previous);
    const urls = { ...getState().urls };
    delete urls[surface];
    setState({ urls });
    try {
      await del(key(surface));
    } catch (error) {
      setState({ error: `The photo was not removed from storage. ${String(error)}` });
    }
  },
}));
