/**
 * OpenType layout introspection: which features a font has and which kinds of
 * lookups they use (e.g. GPOS cursive attachment). Used by
 * scripts/inspect-font.ts and by tests that verify complex fonts are shaped
 * with their full feature set.
 */
import type { Face } from 'harfbuzzjs';

export const GSUB_LOOKUP_TYPES: Record<number, string> = {
  1: 'single',
  2: 'multiple',
  3: 'alternate',
  4: 'ligature',
  5: 'context',
  6: 'chaining-context',
  7: 'extension',
  8: 'reverse-chaining',
};

export const GPOS_LOOKUP_TYPES: Record<number, string> = {
  1: 'single-adjust',
  2: 'pair-adjust',
  3: 'cursive-attachment',
  4: 'mark-to-base',
  5: 'mark-to-ligature',
  6: 'mark-to-mark',
  7: 'context',
  8: 'chaining-context',
  9: 'extension',
};

export type LayoutTable = 'GSUB' | 'GPOS';

/** Lookup type of every lookup in a GSUB/GPOS table (extension lookups resolved). */
export function lookupTypes(face: Face, table: LayoutTable): number[] {
  const data = face.referenceTable(table);
  if (!data || data.length < 10) return [];
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const lookupList = v.getUint16(8);
  const count = v.getUint16(lookupList);
  const extType = table === 'GSUB' ? 7 : 9;
  const types: number[] = [];
  for (let i = 0; i < count; i++) {
    const lookup = lookupList + v.getUint16(lookupList + 2 + i * 2);
    let type = v.getUint16(lookup);
    if (type === extType) {
      const subCount = v.getUint16(lookup + 4);
      if (subCount > 0) {
        const sub = lookup + v.getUint16(lookup + 6);
        type = v.getUint16(sub + 2); // ExtensionPosFormat1/ExtensionSubstFormat1: extensionLookupType
      }
    }
    types.push(type);
  }
  return types;
}

export interface FeatureSummary {
  table: LayoutTable;
  tag: string;
  lookupTypes: string[];
}

/** Every feature of a table with the (deduplicated) kinds of lookups it uses. */
export function featureSummary(face: Face, table: LayoutTable): FeatureSummary[] {
  const types = lookupTypes(face, table);
  const names = table === 'GSUB' ? GSUB_LOOKUP_TYPES : GPOS_LOOKUP_TYPES;
  const tags = face.getTableFeatureTags(table);
  const byTag = new Map<string, Set<string>>();
  tags.forEach((tag, featureIndex) => {
    const set = byTag.get(tag) ?? new Set<string>();
    for (const li of face.getFeatureLookups(table, featureIndex)) set.add(names[types[li] ?? 0] ?? `type-${types[li]}`);
    byTag.set(tag, set);
  });
  return [...byTag].map(([tag, set]) => ({ table, tag, lookupTypes: [...set].sort() }));
}
