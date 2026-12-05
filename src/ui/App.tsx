/**
 * The whole page: text box, font, digits, size, live preview, export.
 * Everything runs locally in the browser.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { engrave, type EngraveOptions, type EngraveResult } from '../core/engine';
import type { EngraveFont } from '../core/font';
import { FORMATS, exportFileName, getFormat, type FormatId } from '../export/formats';
import { BUNDLED_FONTS, assetUrl, loadBundledFont } from '../fonts/catalog';
import { downloadText } from './download';
import { Preview } from './Preview';
import { loadSettings, saveSettings, type Settings } from './settings';

const SAMPLE_TEXT = 'حب إلى الأبد';

const PRECISIONS = [
  { label: 'Fine (0.001 mm)', value: 0.001 },
  { label: 'Normal (0.005 mm)', value: 0.005 },
  { label: 'Coarse (0.02 mm)', value: 0.02 },
] as const;

const DIGITS = [
  { label: 'As typed', value: 'keep' },
  { label: '0123 Western', value: 'western' },
  { label: '٠١٢٣ Arabic', value: 'arabic' },
  { label: '۰۱۲۳ Persian', value: 'persian' },
] as const;

type FontState = { status: 'loading' } | { status: 'ready'; font: EngraveFont } | { status: 'error'; message: string };

export function App() {
  const [text, setText] = useState(SAMPLE_TEXT);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [fontState, setFontState] = useState<FontState>({ status: 'loading' });
  const opts = settings.options;

  const bundled = BUNDLED_FONTS.find((f) => f.key === settings.fontKey) ?? BUNDLED_FONTS[0]!;

  useEffect(() => saveSettings(settings), [settings]);

  useEffect(() => {
    let cancelled = false;
    setFontState({ status: 'loading' });
    loadBundledFont(bundled).then(
      (font) => !cancelled && setFontState({ status: 'ready', font }),
      (e: unknown) => !cancelled && setFontState({ status: 'error', message: e instanceof Error ? e.message : String(e) }),
    );
    return () => {
      cancelled = true;
    };
  }, [bundled.key]);

  const result = useMemo<EngraveResult | { error: string } | null>(() => {
    if (fontState.status !== 'ready') return null;
    try {
      return engrave(text, fontState.font, opts);
    } catch (e) {
      console.error(e);
      return { error: e instanceof Error ? e.message : String(e) };
    }
  }, [text, fontState, opts]);

  const setOpt = <K extends keyof EngraveOptions>(key: K, value: EngraveOptions[K]) =>
    setSettings((s) => ({ ...s, options: { ...s.options, [key]: value } }));

  const format = getFormat(settings.format);
  const ok = result && !('error' in result) ? result : null;
  const geom = ok?.geometry;
  const hasInk = !!geom && geom.rings.length > 0;
  const hasMissing = !!ok && ok.missing.length > 0;

  const doDownload = () => {
    if (!ok || !hasInk) return;
    downloadText(format.write(ok.geometry), exportFileName(bundled.key, ok.geometry, format), format.mime);
  };

  return (
    <div class="app">
      <header class="top">
        <h1>Engrave Text</h1>
        <p class="tagline">Type text in any language, get a clean engraving file (DXF, SVG, PLT).</p>
        <p class="privacy">Everything happens in your browser. Your text and fonts are never uploaded.</p>
      </header>

      <main>
        <section class="card input-card" aria-label="Text and font">
          <label class="field">
            <span class="label">Text</span>
            <textarea
              class="text-input"
              dir="auto"
              rows={3}
              value={text}
              onInput={(e) => setText(e.currentTarget.value)}
              placeholder="Type the engraving text. Use Enter for a new line."
              spellcheck={false}
            />
          </label>

          <div class="row">
            <label class="field grow">
              <span class="label">Font</span>
              <select value={bundled.key} onChange={(e) => setSettings((s) => ({ ...s, fontKey: e.currentTarget.value }))}>
                {BUNDLED_FONTS.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}  ({f.style})
                  </option>
                ))}
              </select>
            </label>
            <label class="field">
              <span class="label">Digits</span>
              <select value={opts.digits} onChange={(e) => setOpt('digits', e.currentTarget.value as EngraveOptions['digits'])}>
                {DIGITS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>
            <label class="field size-field">
              <span class="label">{opts.sizeMode === 'width' ? 'Text width (mm)' : 'Text height (mm)'}</span>
              <input
                type="number"
                inputMode="decimal"
                min={0.2}
                max={2000}
                step={0.1}
                value={opts.size}
                onInput={(e) => {
                  const v = parseFloat(e.currentTarget.value);
                  if (v > 0) setOpt('size', v);
                }}
              />
            </label>
          </div>

          <div class="row">
            <div class="field">
              <span class="label">Align lines</span>
              <div class="segmented" role="group" aria-label="Align lines">
                {(['right', 'center', 'left'] as const).map((a) => (
                  <button type="button" key={a} aria-pressed={opts.align === a} onClick={() => setOpt('align', a)}>
                    {a[0]!.toUpperCase() + a.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            <label class="field">
              <span class="label">Line spacing</span>
              <input
                type="number"
                min={0.3}
                max={5}
                step={0.05}
                value={opts.lineSpacing}
                onInput={(e) => {
                  const v = parseFloat(e.currentTarget.value);
                  if (v > 0) setOpt('lineSpacing', v);
                }}
              />
            </label>
          </div>
        </section>

        <section class="card preview-card" aria-label="Preview">
          {fontState.status === 'loading' && <p class="status">Loading font…</p>}
          {fontState.status === 'error' && <p class="status error">{fontState.message}</p>}
          {result && 'error' in result && <p class="status error">Something went wrong: {result.error}</p>}
          {ok && hasInk && <Preview geom={ok.geometry} />}
          {ok && !hasInk && !hasMissing && <p class="status">Type some text to see it here.</p>}
          {ok && hasInk && (
            <p class="readout">
              <strong>
                {ok.geometry.inkWidth.toFixed(2)} × {ok.geometry.inkHeight.toFixed(2)} mm
              </strong>
              <span>
                {' '}
                · {ok.geometry.rings.length} outlines · {ok.geometry.vertexCount} points
              </span>
            </p>
          )}
          {ok?.warnings.map((w) => (
            <p class="status warning" role="alert" key={w}>
              {w} Choose another font, or remove these characters.
            </p>
          ))}
        </section>

        <section class="card export-card" aria-label="Export">
          <div class="row">
            <label class="field grow">
              <span class="label">File format</span>
              <select value={settings.format} onChange={(e) => setSettings((s) => ({ ...s, format: e.currentTarget.value as FormatId }))}>
                {FORMATS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
              <span class="hint">{format.hint}</span>
            </label>
          </div>

          <details class="options">
            <summary>Export options</summary>
            <div class="options-grid">
              <label class="check">
                <input type="checkbox" checked={opts.merge} onChange={(e) => setOpt('merge', e.currentTarget.checked)} />
                Merge overlapping parts (recommended)
              </label>
              <label class="check">
                <input type="checkbox" checked={opts.mirror} onChange={(e) => setOpt('mirror', e.currentTarget.checked)} />
                Mirror (flip left-right)
              </label>
              <label class="check">
                <input type="checkbox" checked={opts.removeMarks} onChange={(e) => setOpt('removeMarks', e.currentTarget.checked)} />
                Remove Arabic vowel marks (harakat)
              </label>
              <label class="field">
                <span class="label">Size sets the</span>
                <select value={opts.sizeMode} onChange={(e) => setOpt('sizeMode', e.currentTarget.value as EngraveOptions['sizeMode'])}>
                  <option value="height">Height of the text</option>
                  <option value="width">Width of the text</option>
                </select>
              </label>
              <label class="field">
                <span class="label">Curve precision</span>
                <select value={String(opts.tolerance)} onChange={(e) => setOpt('tolerance', parseFloat(e.currentTarget.value))}>
                  {PRECISIONS.map((p) => (
                    <option key={p.value} value={String(p.value)}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              <label class="field">
                <span class="label">Margin (mm)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={opts.margin}
                  onInput={(e) => {
                    const v = parseFloat(e.currentTarget.value);
                    if (v >= 0) setOpt('margin', v);
                  }}
                />
              </label>
            </div>
          </details>

          <div class="download-row">
            <button type="button" class="download" disabled={!hasInk || hasMissing} onClick={doDownload}>
              Download {format.extension.toUpperCase()}
            </button>
            {hasMissing && hasInk && (
              <button type="button" class="secondary" onClick={doDownload}>
                Download without the missing characters
              </button>
            )}
          </div>
          {ok && hasInk && <p class="hint file-name">{exportFileName(bundled.key, ok.geometry, format)}</p>}
        </section>
      </main>

      <footer class="bottom">
        <p>
          Bundled fonts are free under the SIL Open Font License:{' '}
          {BUNDLED_FONTS.filter((f, i, all) => all.findIndex((g) => g.license === f.license) === i).map((f, i) => (
            <span key={f.key}>
              {i > 0 && ', '}
              <a href={assetUrl(f.license)} target="_blank" rel="noopener">
                {f.label.replace(/ Bold$/, '')}
              </a>
            </span>
          ))}
          .
        </p>
        <p>
          Testing a new engraving program? Download the <a href={assetUrl('magicart-kit.zip')}>import test kit</a> (calibration
          shapes and sample files).
        </p>
      </footer>
    </div>
  );
}
