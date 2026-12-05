/**
 * "My fonts": fonts the user adds from a file, or picks from the fonts
 * installed on this computer (Local Font Access API, Chrome/Edge).
 *
 * They are kept in this browser's IndexedDB so they are still there next time
 * (on this computer only). They are NEVER uploaded: there is no server.
 * If IndexedDB is unavailable (e.g. private browsing), fonts work for the
 * current visit only.
 *
 * A file may hold several fonts (a .ttc collection): each becomes its own
 * entry ("face") in the picker.
 */
import { fontCountInFile, loadFont, toSfnt } from '../core/font';

export interface UserFontFace {
  /** Face index inside the file (0 unless the file is a .ttc collection). */
  index: number;
  /** Display name, e.g. "Traditional Arabic Bold". May be non-ASCII. */
  name: string;
  /** wght range if this face is a variable font. */
  wght?: [number, number];
}

export interface UserFontRecord {
  /** Content hash of the font bytes (ASCII); the same file is never stored twice. */
  id: string;
  /** Original file name, or the PostScript name for computer fonts. */
  fileName: string;
  source: 'file' | 'computer';
  addedAt: number;
  /** Raw sfnt bytes (WOFF already decoded). */
  bytes: ArrayBuffer;
  faces: UserFontFace[];
}

const DB_NAME = 'engrave-text';
const STORE = 'user-fonts';

let dbPromise: Promise<IDBDatabase | null> | undefined;
const memoryOnly = new Map<string, UserFontRecord>();

function openDb(): Promise<IDBDatabase | null> {
  dbPromise ??= new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        if (!db) return reject(new Error('no database'));
        const req = fn(db.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('IndexedDB error'));
      }),
  );
}

/** True when added fonts survive a page reload in this browser. */
export async function userFontsPersist(): Promise<boolean> {
  return (await openDb()) !== null;
}

export async function listUserFonts(): Promise<UserFontRecord[]> {
  let stored: UserFontRecord[] = [];
  try {
    stored = await run('readonly', (s) => s.getAll() as IDBRequest<UserFontRecord[]>);
  } catch {
    // no IndexedDB: only this visit's fonts
  }
  const all = new Map(stored.map((r) => [r.id, r]));
  for (const r of memoryOnly.values()) all.set(r.id, r);
  return [...all.values()].sort((a, b) => a.addedAt - b.addedAt);
}

async function saveRecord(record: UserFontRecord): Promise<void> {
  memoryOnly.set(record.id, record);
  try {
    await run('readwrite', (s) => s.put(record));
    memoryOnly.delete(record.id);
  } catch {
    // keep it in memory for this visit
  }
}

export async function removeUserFont(id: string): Promise<void> {
  memoryOnly.delete(id);
  try {
    await run('readwrite', (s) => s.delete(id));
  } catch {
    // nothing stored
  }
}

/** FNV-1a 32-bit hash of the bytes plus their length: a short, stable, ASCII id. */
export function fontId(bytes: Uint8Array): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i]!;
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(16).padStart(8, '0')}${bytes.length.toString(16)}`;
}

/**
 * Reads a font file (TTF/OTF/TTC/WOFF), checks every font in it, and stores it.
 * Throws a FontLoadError with a plain-language message for unusable files.
 */
export async function addUserFont(
  data: ArrayBuffer,
  fileName: string,
  source: UserFontRecord['source'],
  /** For a collection: keep only the face with this full name (if found). */
  onlyFace?: string,
): Promise<UserFontRecord> {
  const sfnt = await toSfnt(data);
  const count = fontCountInFile(sfnt);
  let faces: UserFontFace[] = [];
  const fullNames: string[] = [];
  for (let index = 0; index < count; index++) {
    const font = await loadFont(sfnt, { key: 'check', index });
    const sub = font.subfamily && !/^(regular|normal|book|roman)$/i.test(font.subfamily) ? ` ${font.subfamily}` : '';
    const wght = font.axes.find((a) => a.tag === 'wght');
    faces.push({ index, name: `${font.family}${sub}`, ...(wght ? { wght: [wght.min, wght.max] as [number, number] } : {}) });
    fullNames.push(`${font.family} ${font.subfamily}`.trim());
  }
  if (onlyFace && faces.length > 1) {
    const wanted = faces.filter((f, i) => f.name === onlyFace || fullNames[i] === onlyFace);
    if (wanted.length > 0) faces = wanted;
  }
  const bytes = sfnt.buffer.slice(sfnt.byteOffset, sfnt.byteOffset + sfnt.byteLength) as ArrayBuffer;
  const record: UserFontRecord = { id: fontId(sfnt), fileName, source, addedAt: Date.now(), bytes, faces };
  await saveRecord(record);
  return record;
}

/* ---------- Fonts installed on this computer (Chrome / Edge) ---------- */

/** One installed font, as reported by window.queryLocalFonts(). */
export interface ComputerFont {
  family: string;
  fullName: string;
  postscriptName: string;
  style: string;
  blob(): Promise<Blob>;
}

type QueryLocalFonts = () => Promise<ComputerFont[]>;

export function canListComputerFonts(): boolean {
  return typeof window !== 'undefined' && typeof (window as unknown as { queryLocalFonts?: unknown }).queryLocalFonts === 'function';
}

/**
 * Lists installed fonts. The browser asks the user for permission the first
 * time; must be called from a click. Throws if the user says no.
 */
export async function listComputerFonts(): Promise<ComputerFont[]> {
  const query = (window as unknown as { queryLocalFonts: QueryLocalFonts }).queryLocalFonts;
  const fonts = await query.call(window);
  return [...fonts].sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export async function addComputerFont(font: ComputerFont): Promise<UserFontRecord> {
  const blob = await font.blob();
  return addUserFont(await blob.arrayBuffer(), font.postscriptName || font.fullName, 'computer', font.fullName);
}
