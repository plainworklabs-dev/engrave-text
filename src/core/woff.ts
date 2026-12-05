/**
 * Font container detection and WOFF 1.0 decoding.
 *
 * HarfBuzz only reads raw sfnt data (TTF/OTF/TTC). WOFF 1.0 is sfnt with
 * zlib-compressed tables, so we rebuild the sfnt using the platform's
 * DecompressionStream (browsers and Node 18+). WOFF2 needs a Brotli + glyf
 * transform decoder and is handled separately (not yet supported).
 *
 * Spec: https://www.w3.org/TR/WOFF/
 */

export type FontContainer = 'ttf' | 'otf' | 'ttc' | 'woff' | 'woff2' | 'unknown';

export function sniffFontContainer(bytes: Uint8Array): FontContainer {
  if (bytes.length < 4) return 'unknown';
  const tag = String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!);
  if (tag === '\x00\x01\x00\x00' || tag === 'true') return 'ttf';
  if (tag === 'OTTO') return 'otf';
  if (tag === 'ttcf') return 'ttc';
  if (tag === 'wOFF') return 'woff';
  if (tag === 'wOF2') return 'woff2';
  return 'unknown';
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Decodes a WOFF 1.0 file into an sfnt (TTF/OTF) byte array. */
export async function decodeWoff(bytes: Uint8Array): Promise<Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const flavor = view.getUint32(4);
  const numTables = view.getUint16(12);
  const totalSfntSize = view.getUint32(16);

  const entries: Array<{ tag: number; offset: number; compLength: number; origLength: number; checksum: number }> = [];
  for (let i = 0; i < numTables; i++) {
    const o = 44 + i * 20;
    entries.push({
      tag: view.getUint32(o),
      offset: view.getUint32(o + 4),
      compLength: view.getUint32(o + 8),
      origLength: view.getUint32(o + 12),
      checksum: view.getUint32(o + 16),
    });
  }

  const out = new Uint8Array(totalSfntSize);
  const ov = new DataView(out.buffer);
  // sfnt header
  ov.setUint32(0, flavor);
  ov.setUint16(4, numTables);
  let entrySelector = 0;
  while (2 ** (entrySelector + 1) <= numTables) entrySelector++;
  const searchRange = 2 ** entrySelector * 16;
  ov.setUint16(6, searchRange);
  ov.setUint16(8, entrySelector);
  ov.setUint16(10, numTables * 16 - searchRange);

  let dataOffset = 12 + numTables * 16;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]!;
    const src = bytes.subarray(e.offset, e.offset + e.compLength);
    const table = e.compLength < e.origLength ? await inflate(src) : src;
    if (table.length !== e.origLength) throw new Error('Corrupt WOFF table');
    const rec = 12 + i * 16;
    ov.setUint32(rec, e.tag);
    ov.setUint32(rec + 4, e.checksum);
    ov.setUint32(rec + 8, dataOffset);
    ov.setUint32(rec + 12, e.origLength);
    out.set(table, dataOffset);
    dataOffset += (e.origLength + 3) & ~3; // tables are 4-byte aligned
  }
  return out;
}
