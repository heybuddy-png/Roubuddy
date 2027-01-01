export type TrackCategory = 'walking' | 'meditation' | 'yoga';

export interface StoredTrack {
  id: string;
  category: TrackCategory;
  name: string;
  mimeType: string;
  size: number;
  addedAt: string;
  blob: Blob;
}

const DB_NAME = 'roubuddy_audio_v1';
const STORE_NAME = 'tracks';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('category', 'category', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveAudioTrack(
  category: TrackCategory,
  file: File
): Promise<StoredTrack> {
  const db = await openDb();
  const track: StoredTrack = {
    id: `trk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    category,
    name: file.name.replace(/\.[^.]+$/, '') || file.name,
    mimeType: file.type || 'audio/mpeg',
    size: file.size,
    addedAt: new Date().toISOString(),
    blob: file,
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(track);
    tx.oncomplete = () => {
      db.close();
      resolve(track);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function listAudioTracks(category: TrackCategory): Promise<StoredTrack[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const index = tx.objectStore(STORE_NAME).index('category');
      const req = index.getAll(category);
      req.onsuccess = () => {
        db.close();
        const items = (req.result as StoredTrack[]) ?? [];
        items.sort((a, b) => a.addedAt.localeCompare(b.addedAt));
        resolve(items);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return [];
  }
}

export async function deleteAudioTrack(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
