/**
 * Font picker: tabs (Arabic / Hebrew / English / My fonts). Every row shows the
 * typed text (or a sample) drawn by the real engine, so what you see is what
 * gets engraved. Fonts download only when their row scrolls into view.
 *
 * "My fonts": add a font file (TTF/OTF/TTC/WOFF, also by drag and drop) or pick
 * a font installed on this computer (Chrome/Edge). Stored in this browser only.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { EngraveFont } from '../core/font';
import type { BaseDirection } from '../core/layout';
import { textPreview } from '../core/preview';
import { dominantScript, scriptOf } from '../core/script';
import { FONT_GROUPS } from '../fonts/catalog';
import {
  addComputerFont,
  addUserFont,
  canListComputerFonts,
  listComputerFonts,
  removeUserFont,
  type ComputerFont,
  type UserFontRecord,
} from '../fonts/userFonts';
import type { FamilyChoice, StyleChoice, TabId } from './fontChoices';

const TABS: readonly { id: TabId; label: string }[] = [...FONT_GROUPS.map((g) => ({ id: g.id, label: g.label })), { id: 'mine', label: 'My fonts' }];

const SAMPLES: Record<TabId, string> = {
  arabic: 'حب إلى الأبد',
  hebrew: 'אהבה לנצח',
  english: 'Forever Yours',
  mine: 'Abc אבג أبج',
};

const SCRIPT_TAB: Record<string, TabId> = { Arab: 'arabic', Hebr: 'hebrew', Latn: 'english' };

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** True once the element has been on screen (fonts load lazily). */
function useSeen(ref: { current: Element | null }): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setSeen(true), { rootMargin: '120px' });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return seen;
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

interface Sample {
  text: string;
  /** True when it is the user's own text (so missing letters matter). */
  own: boolean;
}

function sampleFor(tab: TabId, text: string): Sample {
  const line = text.replace(/\s*\n\s*/g, ' ').trim();
  if (tab === 'mine') return line ? { text: line, own: true } : { text: SAMPLES.mine, own: false };
  const script = FONT_GROUPS.find((g) => g.id === tab)!.script;
  for (const ch of line) if (scriptOf(ch.codePointAt(0)!) === script) return { text: line, own: true };
  return { text: SAMPLES[tab], own: false };
}

interface RowProps {
  family: FamilyChoice;
  selectedKey: string;
  sample: Sample;
  direction: BaseDirection;
  onSelect(key: string): void;
  onRemove?(): void;
}

function FontRow({ family, selectedKey, sample, direction, onSelect, onRemove }: RowProps) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useSeen(ref);
  const current = family.styles.find((s) => s.key === selectedKey);
  const selected = !!current;
  const style: StyleChoice = current ?? family.defaultStyle;
  const [font, setFont] = useState<EngraveFont | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    if (!seen) return;
    let cancelled = false;
    style.load().then(
      (f) => !cancelled && (setFont(f), setFailed(null)),
      (e: unknown) => !cancelled && setFailed(errorText(e)),
    );
    return () => {
      cancelled = true;
    };
  }, [seen, style.key]);

  const preview = useMemo(() => {
    if (!font) return null;
    try {
      return textPreview(sample.text, font, { align: 'center', lineSpacing: 1, direction });
    } catch {
      return null;
    }
  }, [font, sample.text, direction]);

  const missing = sample.own && !!preview && preview.missing.length > 0;
  const drawn = preview && preview.d ? preview : null;
  const pad = drawn ? drawn.height * 0.08 : 0;
  const placeholder = failed ? 'Could not load' : font ? 'Cannot write this text' : seen ? 'Loading…' : '';

  return (
    <div ref={ref} class={`font-row${selected ? ' selected' : ''}${missing ? ' has-missing' : ''}`}>
      <button
        type="button"
        class="font-pick"
        role="radio"
        aria-checked={selected}
        onClick={() => onSelect(style.key)}
        title={missing ? `${family.name}: some letters of your text are missing in this font` : family.name}
      >
        <span class="font-meta">
          <span class="font-name">{family.name}</span>
          <span class="font-desc">{family.description}</span>
          {missing && <span class="font-missing">Missing letters</span>}
        </span>
        <span class="font-sample" aria-hidden="true">
          {drawn ? (
            <svg
              viewBox={`${-pad} ${-pad} ${drawn.width + 2 * pad} ${drawn.height + 2 * pad}`}
              preserveAspectRatio="xMidYMid meet"
              style={{ aspectRatio: `${drawn.width + 2 * pad} / ${drawn.height + 2 * pad}` }}
            >
              <path d={drawn.d} />
            </svg>
          ) : (
            <span class="font-loading">{placeholder}</span>
          )}
        </span>
      </button>
      {(selected && family.styles.length > 1) || onRemove ? (
        <div class="font-row-tools">
          {selected && family.styles.length > 1 && (
            <label class="font-weight">
              <span class="visually-hidden">Weight of {family.name}</span>
              <select value={style.key} onChange={(e) => onSelect(e.currentTarget.value)}>
                {family.styles.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {onRemove && (
            <button type="button" class="font-remove" onClick={onRemove} aria-label={`Remove ${family.name} from My fonts`} title="Remove from My fonts">
              Remove
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

export interface FontPickerProps {
  families: readonly FamilyChoice[];
  selectedKey: string;
  onSelect(key: string): void;
  /** The text as it will be shaped (digits converted etc.). */
  text: string;
  direction: BaseDirection;
  /** False while "My fonts" are still being read from this browser's storage. */
  userFontsReady: boolean;
  /** False when the browser can't store fonts (they last for this visit only). */
  userFontsPersist: boolean;
  onUserFontAdded(record: UserFontRecord): void;
  onUserFontRemoved(id: string): void;
}

export function FontPicker(props: FontPickerProps) {
  const { families, selectedKey, onSelect, direction } = props;
  const text = useDebounced(props.text, 120);
  const selectedFamily = families.find((f) => f.styles.some((s) => s.key === selectedKey));
  const [tab, setTab] = useState<TabId>(selectedFamily?.tabs[0] ?? 'arabic');
  // A saved "My fonts" choice is only known after they are read from storage:
  // open its tab once it appears.
  const tabFollowedSelection = useRef(!!selectedFamily);
  useEffect(() => {
    if (tabFollowedSelection.current || !selectedFamily) return;
    tabFollowedSelection.current = true;
    setTab(selectedFamily.tabs[0]!);
  }, [selectedFamily?.id]);

  // When the text switches to another script, show that script's fonts
  // (unless the chosen font already handles it, or it is one of "My fonts").
  const scriptTab = SCRIPT_TAB[dominantScript(props.text) ?? ''];
  useEffect(() => {
    if (!scriptTab || !selectedFamily || selectedFamily.tabs.includes('mine')) return;
    if (!selectedFamily.tabs.includes(scriptTab)) setTab(scriptTab);
  }, [scriptTab]);

  const sample = useMemo(() => sampleFor(tab, text), [tab, text]);
  // The tab's own fonts first, then multi-script fonts that also cover it.
  const list = families.filter((f) => f.tabs[0] === tab).concat(families.filter((f) => f.tabs[0] !== tab && f.tabs.includes(tab)));
  const mineCount = families.filter((f) => f.tabs.includes('mine')).length;

  // ---- My fonts: adding and removing ----
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [computer, setComputer] = useState<ComputerFont[] | null>(null);
  const [query, setQuery] = useState('');

  const addFiles = async (files: readonly File[]) => {
    if (files.length === 0) return;
    setBusy(true);
    setMessage(null);
    const problems: string[] = [];
    for (const file of files) {
      try {
        props.onUserFontAdded(await addUserFont(await file.arrayBuffer(), file.name, 'file'));
      } catch (e) {
        problems.push(`${file.name}: ${errorText(e)}`);
      }
    }
    setBusy(false);
    if (problems.length > 0) setMessage({ kind: 'error', text: problems.join(' ') });
  };

  const openComputerFonts = async () => {
    setMessage(null);
    try {
      setComputer(await listComputerFonts());
    } catch (e) {
      const denied = e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
      setMessage({
        kind: 'error',
        text: denied
          ? 'The browser did not allow access to the fonts on this computer. To allow it, click the icon left of the web address, turn on "Fonts", and try again.'
          : `Could not list this computer's fonts: ${errorText(e)}`,
      });
    }
  };

  const addFromComputer = async (f: ComputerFont) => {
    setBusy(true);
    setMessage(null);
    try {
      props.onUserFontAdded(await addComputerFont(f));
      setComputer(null);
      setQuery('');
    } catch (e) {
      setMessage({ kind: 'error', text: `${f.fullName}: ${errorText(e)}` });
    }
    setBusy(false);
  };

  const remove = async (family: FamilyChoice) => {
    if (!family.userFontId) return;
    await removeUserFont(family.userFontId);
    props.onUserFontRemoved(family.userFontId);
  };

  const computerMatches = useMemo(() => {
    if (!computer) return [];
    const q = query.trim().toLowerCase();
    return q ? computer.filter((f) => f.fullName.toLowerCase().includes(q) || f.family.toLowerCase().includes(q)) : computer;
  }, [computer, query]);
  const computerSample = sample.own ? sample.text.slice(0, 40) : SAMPLES.mine;

  return (
    <div class="font-picker">
      <div class="tabs" role="tablist" aria-label="Font groups">
        {TABS.map((t) => (
          <button
            type="button"
            role="tab"
            key={t.id}
            aria-selected={tab === t.id}
            class={selectedFamily?.tabs[0] === t.id ? 'has-selected' : undefined}
            onClick={() => setTab(t.id)}
          >
            {t.label}
            {t.id === 'mine' && mineCount > 0 ? ` (${mineCount})` : ''}
          </button>
        ))}
      </div>

      <div
        class="font-panel"
        role="tabpanel"
        aria-label={TABS.find((t) => t.id === tab)!.label}
        onDragOver={(e) => {
          if (tab === 'mine') e.preventDefault();
        }}
        onDrop={(e) => {
          if (tab !== 'mine') return;
          e.preventDefault();
          void addFiles([...(e.dataTransfer?.files ?? [])]);
        }}
      >
        {tab === 'mine' && (
          <div class="mine-actions">
            <div class="mine-buttons">
              <button type="button" class="secondary" disabled={busy} onClick={() => fileInput.current?.click()}>
                Add a font file…
              </button>
              {canListComputerFonts() && (
                <button type="button" class="secondary" disabled={busy} onClick={openComputerFonts}>
                  Fonts on this computer…
                </button>
              )}
              <input
                ref={fileInput}
                type="file"
                accept=".ttf,.otf,.ttc,.woff,.woff2,font/ttf,font/otf,font/collection,font/woff"
                multiple
                hidden
                onChange={(e) => {
                  const files = [...(e.currentTarget.files ?? [])];
                  e.currentTarget.value = '';
                  void addFiles(files);
                }}
              />
            </div>
            <p class="hint">
              Use any font you have: TTF, OTF, TTC or WOFF (you can also drop the file here). Your fonts stay in this browser on this
              computer and are never uploaded.
              {!props.userFontsPersist && ' This browser cannot store them, so they last for this visit only.'}
            </p>
            {busy && <p class="status">Reading the font…</p>}
          </div>
        )}

        {message && (
          <p class={`status ${message.kind === 'error' ? 'error' : ''}`} role="alert">
            {message.text}
          </p>
        )}

        {tab === 'mine' && computer && (
          <div class="computer-fonts">
            <div class="computer-head">
              <input type="search" placeholder={`Search ${computer.length} installed fonts`} value={query} onInput={(e) => setQuery(e.currentTarget.value)} />
              <button type="button" class="secondary" onClick={() => setComputer(null)}>
                Close
              </button>
            </div>
            <div class="computer-list">
              {computerMatches.slice(0, 300).map((f) => (
                <button type="button" class="computer-font" key={f.postscriptName || f.fullName} disabled={busy} onClick={() => addFromComputer(f)}>
                  <span class="computer-name">{f.fullName}</span>
                  <span class="computer-sample" dir="auto" style={{ fontFamily: `"${f.family}", sans-serif` }}>
                    {computerSample}
                  </span>
                </button>
              ))}
              {computerMatches.length === 0 && <p class="hint">No installed font matches "{query}".</p>}
            </div>
          </div>
        )}

        {tab === 'mine' && !props.userFontsReady && <p class="status">Loading your fonts…</p>}
        {tab === 'mine' && props.userFontsReady && list.length === 0 && !computer && (
          <p class="hint empty">No fonts added yet.</p>
        )}

        <div class="font-list" role="radiogroup" aria-label="Fonts">
          {list.map((family) => (
            <FontRow
              key={family.id}
              family={family}
              selectedKey={selectedKey}
              sample={sample}
              direction={direction}
              onSelect={onSelect}
              {...(family.userFontId ? { onRemove: () => void remove(family) } : {})}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
