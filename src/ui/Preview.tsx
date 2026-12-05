/**
 * Live preview of the exact geometry that will be exported, on a millimetre
 * grid with axis labels, so what you see is what gets engraved.
 */
import type { Geometry } from '../core/geometry';

/** Grid step (mm) giving roughly 4-30 lines across the larger dimension. */
function gridStep(span: number): number {
  for (const s of [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100]) if (span / s <= 30) return s;
  return 200;
}

function pathData(geom: Geometry): string {
  const f = (n: number) => n.toFixed(4);
  return geom.rings.map((r) => 'M' + r.map((p) => `${f(p.x)} ${f(p.y)}`).join('L') + 'Z').join('');
}

function trimNum(n: number): string {
  return String(Math.round(n * 1000) / 1000);
}

export function Preview({ geom }: { geom: Geometry }) {
  const W = geom.width;
  const H = geom.height;
  const span = Math.max(W, H);
  const step = gridStep(span);
  const major = step * 5;
  const label = span * 0.045; // label font size in mm
  const pad = span * 0.06;
  // viewBox in mm (y flipped below via the group transform); room for axis labels left and below
  const vbX = -(pad + label * 2.2);
  const vbY = -pad;
  const vbW = W + pad * 2 + label * 2.2;
  const vbH = H + pad + label * 3.4;

  const xs: number[] = [];
  for (let x = 0; x <= W + 1e-9; x += step) xs.push(x);
  const ys: number[] = [];
  for (let y = 0; y <= H + 1e-9; y += step) ys.push(y);
  const isMajor = (v: number) => Math.abs(v / major - Math.round(v / major)) < 1e-6;

  return (
    <svg
      class="preview-svg"
      viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
      role="img"
      aria-label={`Engraving preview, ${W.toFixed(2)} by ${H.toFixed(2)} millimetres`}
    >
      <g transform={`translate(0 ${H}) scale(1 -1)`}>
        <rect x={0} y={0} width={W} height={H} class="preview-page" />
        {xs.map((x) => (
          <line key={`x${x}`} x1={x} y1={0} x2={x} y2={H} class={isMajor(x) ? 'grid major' : 'grid'} />
        ))}
        {ys.map((y) => (
          <line key={`y${y}`} x1={0} y1={y} x2={W} y2={y} class={isMajor(y) ? 'grid major' : 'grid'} />
        ))}
        <path d={pathData(geom)} class="preview-ink" fill-rule="nonzero" />
      </g>
      {/* axis labels (not flipped) */}
      {xs.filter(isMajor).map((x) => (
        <text key={`lx${x}`} x={x} y={H + label * 1.4} font-size={label} class="axis-label" text-anchor="middle">
          {trimNum(x)}
        </text>
      ))}
      {ys.filter(isMajor).map((y) => (
        <text key={`ly${y}`} x={-label * 0.5} y={H - y + label * 0.35} font-size={label} class="axis-label" text-anchor="end">
          {trimNum(y)}
        </text>
      ))}
      <text x={W} y={H + label * 2.8} font-size={label} class="axis-unit" text-anchor="end">
        grid: {trimNum(step)} mm
      </text>
    </svg>
  );
}
