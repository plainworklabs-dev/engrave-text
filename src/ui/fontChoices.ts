/**
 * One list of everything the font picker can show: the bundled families
 * (src/fonts/catalog.ts) and the user's own fonts (src/fonts/userFonts.ts),
 * in the same shape, so the picker and App don't care where a font came from.
 */
import { loadFont, type EngraveFont } from '../core/font';
import { asciiSlug } from '../export/common';
import {
  FONT_FAMILIES,
  defaultStyle,
  familyStyles,
  loadBundledStyle,
  styleLabel,
  weightStops,
  type FontGroup,
} from '../fonts/catalog';
import type { UserFontRecord } from '../fonts/userFonts';

export type TabId = FontGroup | 'mine';

export interface StyleChoice {
  /** Unique key, stored in settings. */
  key: string;
  label: string;
  /** ASCII text used in exported file names (never the engraved text). */
  fileTag: string;
  load(): Promise<EngraveFont>;
}

export interface FamilyChoice {
  id: string;
  name: string;
  description: string;
  tabs: readonly TabId[];
  styles: StyleChoice[];
  defaultStyle: StyleChoice;
  /** Set for the user's own fonts (so they can be removed). */
  userFontId?: string;
  /** Licence file (bundled fonts). */
  license?: string;
}

export const BUNDLED_CHOICES: readonly FamilyChoice[] = FONT_FAMILIES.map((family) => {
  const all = familyStyles(family);
  const def = defaultStyle(all);
  const styles = all.map<StyleChoice>((s) => ({
    key: s.key,
    label: s.label,
    fileTag: s.key,
    load: () => loadBundledStyle(family, s),
  }));
  return {
    id: family.id,
    name: family.name,
    description: family.style,
    tabs: family.groups,
    styles,
    defaultStyle: styles.find((s) => s.key === def.key)!,
    license: family.license,
  };
});

const userLoaded = new Map<string, Promise<EngraveFont>>();

/** Picker entries for the user's own fonts: one family per font in each file. */
export function userChoices(records: readonly UserFontRecord[]): FamilyChoice[] {
  const out: FamilyChoice[] = [];
  for (const rec of records) {
    for (const face of rec.faces) {
      const base = `my-${rec.id}-${face.index}`;
      const nameTag = asciiSlug(face.name);
      const tag = nameTag === 'font' ? 'my-font' : nameTag;
      const make = (key: string, label: string, fileTag: string, variations?: Record<string, number>): StyleChoice => ({
        key,
        label,
        fileTag,
        load: () => {
          let p = userLoaded.get(key);
          if (!p) {
            p = loadFont(rec.bytes, { key, family: face.name, index: face.index, ...(variations ? { variations } : {}) });
            p.catch(() => userLoaded.delete(key));
            userLoaded.set(key, p);
          }
          return p;
        },
      });
      const weights = face.wght ? weightStops(face.wght[0], face.wght[1]) : [400];
      const styles = face.wght
        ? weights.map((w) => make(`${base}-${w}`, styleLabel(w, false), w === 400 ? tag : `${tag}-${asciiSlug(styleLabel(w, false))}`, { wght: w }))
        : [make(base, 'Regular', tag)];
      let defIndex = 0;
      weights.forEach((w, i) => {
        if (Math.abs(w - 400) < Math.abs(weights[defIndex]! - 400)) defIndex = i;
      });
      const def = styles[defIndex]!;
      out.push({
        id: base,
        name: face.name,
        description: rec.source === 'computer' ? 'From this computer' : `From file ${rec.fileName}`,
        tabs: ['mine'],
        styles,
        defaultStyle: def,
        userFontId: rec.id,
      });
    }
  }
  return out;
}

export function findChoice(families: readonly FamilyChoice[], key: string): { family: FamilyChoice; style: StyleChoice } | undefined {
  for (const family of families) {
    const style = family.styles.find((s) => s.key === key);
    if (style) return { family, style };
  }
  return undefined;
}
