import { del, get, set } from 'idb-keyval';
import { create } from 'zustand';
import { SURFACE_IDS, type SurfaceId } from '../acoustics/types';

/**
 * Photos of the room. The app keeps the photos in the browser database
 * (IndexedDB). A photo leaves the browser only when the user starts a photo
 * scan: the scan sends the photos to the Anthropic API (see state/scan.ts).
 *
 * The user gives each photo to one surface, or to no surface. One surface
 * shows one photo in the 3D view.
 */

const MAX_PHOTO_PX = 1600;
/** A limit that keeps a scan request small. */
export const MAX_PHOTOS = 12;

const INDEX_KEY = 'room-sense-photos-v2';
const blobKey = (id: string) => `room-sense-photo-v2-${id}`;
/** Version 0.1.0 kept one photo for each surface with these keys. */
const legacyKey = (surface: SurfaceId) => `room-sense-photo-${surface}`;

export interface Photo {
  id: string;
  blob: Blob;
  /** Object URL of the photo, for the thumbnail and for the 3D view. */
  url: string;
  surface: SurfaceId | null;
}

interface IndexEntry {
  id: string;
  surface: SurfaceId | null;
}

interface PhotoState {
  photos: Photo[];
  /** Object URL of the photo for each surface. */
  urls: Partial<Record<SurfaceId, string>>;
  error: string | null;
  load: () => Promise<void>;
  addPhotos: (files: File[]) => Promise<void>;
  /** Give a photo to a surface. A photo that was on that surface gets no surface. */
  assign: (id: string, surface: SurfaceId | null) => Promise<void>;
  removePhoto: (id: string) => Promise<void>;
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

async function resize(file: Blob): Promise<Blob> {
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

function urlsOf(photos: Photo[]): Partial<Record<SurfaceId, string>> {
  const urls: Partial<Record<SurfaceId, string>> = {};
  for (const photo of photos) {
    if (photo.surface) urls[photo.surface] = photo.url;
  }
  return urls;
}

function isSurfaceId(value: unknown): value is SurfaceId {
  return typeof value === 'string' && (SURFACE_IDS as string[]).includes(value);
}

async function saveIndex(photos: Photo[]): Promise<void> {
  const index: IndexEntry[] = photos.map((p) => ({ id: p.id, surface: p.surface }));
  await set(INDEX_KEY, index);
}

/** Read the photos of version 0.1.0 and keep them in the new form. */
async function migrateLegacy(): Promise<Photo[]> {
  const photos: Photo[] = [];
  for (const surface of SURFACE_IDS) {
    const blob = await get<Blob>(legacyKey(surface));
    if (!blob) continue;
    const id = uid();
    await set(blobKey(id), blob);
    photos.push({ id, blob, url: URL.createObjectURL(blob), surface });
  }
  await saveIndex(photos);
  // The old data is removed only after the new data is saved.
  for (const photo of photos) {
    if (photo.surface) await del(legacyKey(photo.surface));
  }
  return photos;
}

async function loadPhotos(): Promise<Photo[]> {
  const index = await get<IndexEntry[]>(INDEX_KEY);
  if (!Array.isArray(index)) return migrateLegacy();
  const photos: Photo[] = [];
  for (const entry of index) {
    const blob = await get<Blob>(blobKey(entry.id));
    if (!blob) continue;
    photos.push({
      id: entry.id,
      blob,
      url: URL.createObjectURL(blob),
      surface: isSurfaceId(entry.surface) ? entry.surface : null,
    });
  }
  return photos;
}

/** The load runs one time for each page. A second call gets the same result. */
let loading: Promise<void> | null = null;

export const usePhotos = create<PhotoState>()((setState, getState) => ({
  photos: [],
  urls: {},
  error: null,

  load: () => {
    loading ??= loadPhotos().then(
      (saved) => {
        // Photos that the user added before the load was complete stay in the list.
        const photos = [...saved, ...getState().photos];
        setState({ photos, urls: urlsOf(photos) });
      },
      (error) => setState({ error: `The saved photos did not load. ${String(error)}` }),
    );
    return loading;
  },

  addPhotos: async (files) => {
    const space = MAX_PHOTOS - getState().photos.length;
    const accepted = files.slice(0, Math.max(0, space));
    let error: string | null =
      files.length > accepted.length ? `The limit is ${MAX_PHOTOS} photos. Some photos were not added.` : null;
    const added: Photo[] = [];
    for (const file of accepted) {
      try {
        const blob = await resize(file);
        const id = uid();
        await set(blobKey(id), blob);
        added.push({ id, blob, url: URL.createObjectURL(blob), surface: null });
      } catch (cause) {
        error = `The photo "${file.name}" did not load. ${String(cause)}`;
      }
    }
    const photos = [...getState().photos, ...added];
    setState({ photos, urls: urlsOf(photos), error });
    try {
      await saveIndex(photos);
    } catch (cause) {
      setState({ error: `The photos were not saved. ${String(cause)}` });
    }
  },

  assign: async (id, surface) => {
    const photos = getState().photos.map((photo) => {
      if (photo.id === id) return { ...photo, surface };
      // One surface shows one photo.
      if (surface && photo.surface === surface) return { ...photo, surface: null };
      return photo;
    });
    setState({ photos, urls: urlsOf(photos) });
    try {
      await saveIndex(photos);
    } catch (cause) {
      setState({ error: `The change was not saved. ${String(cause)}` });
    }
  },

  removePhoto: async (id) => {
    const removed = getState().photos.find((photo) => photo.id === id);
    if (!removed) return;
    const photos = getState().photos.filter((photo) => photo.id !== id);
    setState({ photos, urls: urlsOf(photos) });
    URL.revokeObjectURL(removed.url);
    try {
      await saveIndex(photos);
      await del(blobKey(id));
    } catch (cause) {
      setState({ error: `The photo was not removed from storage. ${String(cause)}` });
    }
  },
}));
