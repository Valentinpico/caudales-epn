import { useEffect, useMemo, useState } from "react";
import type { StationSummary } from "../../shared/api";
import { formatDec, niceTicks } from "../../shared/format";
import { monthOfDay, monthTicks } from "./functional";

export function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-sm border border-grid bg-sheet p-0.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-sm px-3 py-1 text-sm ${value === o.value ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Filterable station list; filtering is client-side. */
export function StationPicker({
  stations,
  selected,
  onSelect,
}: {
  stations: StationSummary[];
  selected: string | null;
  onSelect: (code: string) => void;
}) {
  const [search, setSearch] = useState("");
  const list = useMemo(() => {
    const s = search.trim().toLowerCase();
    return stations.filter((x) => !s || x.code.toLowerCase().includes(s) || x.name.toLowerCase().includes(s));
  }, [stations, search]);
  return (
    <div className="space-y-2">
      <input
        className="field"
        placeholder="Buscar por código o nombre"
        aria-label="Buscar estación"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <ul className="panel max-h-[420px] divide-y divide-grid overflow-y-auto">
        {list.map((s) => (
          <li key={s.code}>
            <button
              onClick={() => onSelect(s.code)}
              aria-current={s.code === selected ? "true" : undefined}
              className={`grid w-full grid-cols-[4.2rem_1fr] gap-x-2 px-3 py-1.5 text-left text-sm hover:bg-paper ${s.code === selected ? "bg-paper font-semibold" : ""}`}
            >
              <span className="type-condensed font-semibold">{s.code}</span>
              <span className="truncate">{s.name}</span>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="px-3 py-2 text-sm text-muted">Sin coincidencias.</li>}
      </ul>
    </div>
  );
}

export interface CycleLine {
  key: string;
  label: string;
  color: string;
  values: (number | null)[];
  width?: number;
}

const W = 900;
const H = 300;
const PAD = { l: 48, r: 12, t: 12, b: 26 };

/** Annual-cycle chart: x = day of year (month ticks), lines per series and optional muted dots. */
export function CycleChart({
  lines,
  dots,
  dotsLabel,
  yLabel,
  baseline,
  decimals = 1,
}: {
  lines: CycleLine[];
  dots?: (number | null)[];
  dotsLabel?: string;
  yLabel: string;
  baseline?: number;
  decimals?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const fmt = (v: number) => v.toLocaleString("es-EC", { maximumFractionDigits: decimals });

  const sc = useMemo(() => {
    const all = [...lines.flatMap((l) => l.values), ...(dots ?? [])].filter((v): v is number => v !== null && Number.isFinite(v));
    if (baseline !== undefined) all.push(baseline);
    if (all.length === 0) return null;
    const max = Math.max(...all);
    const ticks = niceTicks(Math.min(...all), max);
    // niceTicks may stop below the maximum; add one step so nothing is clipped.
    if (ticks.length > 1 && ticks[ticks.length - 1] < max) ticks.push(+(2 * ticks[ticks.length - 1] - ticks[ticks.length - 2]).toFixed(10));
    const lo = ticks[0];
    const hi = ticks[ticks.length - 1];
    return {
      ticks,
      x: (d: number) => PAD.l + ((d - 1) / 364) * (W - PAD.l - PAD.r),
      y: (v: number) => H - PAD.b - ((v - lo) / (hi - lo || 1)) * (H - PAD.t - PAD.b),
    };
  }, [lines, dots, baseline]);

  if (!sc) return <p className="py-16 text-center text-sm text-muted">Sin datos para graficar.</p>;
  const { x, y, ticks } = sc;

  const path = (values: (number | null)[]) =>
    values
      .map((v, i) => (v === null || !Number.isFinite(v) ? "" : `${i > 0 && values[i - 1] !== null ? "L" : "M"}${x(i + 1).toFixed(1)},${y(v).toFixed(1)}`))
      .join("");

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    setHover(Math.min(365, Math.max(1, Math.round(1 + ((px - PAD.l) / (W - PAD.l - PAD.r)) * 364))));
  };

  return (
    <div>
      <p className="num min-h-6 text-sm" aria-live="polite">
        {hover ? (
          <>
            <strong>
              Día {hover} ({monthOfDay(hover)})
            </strong>
            {dots && dots[hover - 1] != null && <span className="text-muted">, media observada {fmt(dots[hover - 1]!)}</span>}
            {lines.map((l) =>
              l.values[hover - 1] != null ? (
                <span key={l.key} style={{ color: l.color }}>
                  , {l.label} {fmt(l.values[hover - 1]!)}
                </span>
              ) : null
            )}
          </>
        ) : (
          <span className="text-muted">{yLabel}. Pase el cursor sobre el gráfico para leer los valores.</span>
        )}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label={yLabel}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="#D3DCDB" strokeWidth={0.7} />
            <text x={PAD.l - 6} y={y(v) + 3.5} textAnchor="end" fontSize={10.5} fill="#5B6B72" className="num">
              {formatDec(v)}
            </text>
          </g>
        ))}
        {monthTicks().map((m) => (
          <text key={m.day} x={x(m.day)} y={H - 8} fontSize={10.5} fill="#5B6B72">
            {m.label}
          </text>
        ))}
        {baseline !== undefined && <line x1={PAD.l} x2={W - PAD.r} y1={y(baseline)} y2={y(baseline)} stroke="#14232E" strokeWidth={0.8} strokeDasharray="4 3" />}
        {dots?.map((v, i) => (v === null ? null : <circle key={i} cx={x(i + 1)} cy={y(v)} r={1.8} fill="#5B6B72" opacity={0.45} />))}
        {lines.map((l) => (
          <path key={l.key} d={path(l.values)} fill="none" stroke={l.color} strokeWidth={l.width ?? 2.2} strokeLinejoin="round" />
        ))}
        {hover && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} stroke="#14232E" strokeWidth={0.7} strokeDasharray="3 3" />}
      </svg>
      {(dots || lines.length > 1) && (
        <ul className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted">
          {dots && dotsLabel && (
            <li className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-muted opacity-60" aria-hidden />
              {dotsLabel}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

/** Small bar strip over discrete steps (GCV by harmonics, silhouette by k); the highlighted bar is the chosen one. */
export function BarStrip({
  items,
  highlight,
  format,
}: {
  items: { label: string; value: number }[];
  highlight: string;
  format: (v: number) => string;
}) {
  const lo = Math.min(0, ...items.map((i) => i.value));
  const hi = Math.max(...items.map((i) => i.value));
  const h = (v: number) => `${Math.max(3, ((v - lo) / (hi - lo || 1)) * 100)}%`;
  return (
    <ul className="flex h-28 items-end gap-1.5" aria-label="Valores por paso">
      {items.map((i) => (
        <li key={i.label} className="flex h-full flex-1 flex-col justify-end text-center" title={format(i.value)}>
          <span className="num text-[10px] text-muted">{format(i.value)}</span>
          <span className="flex min-h-0 flex-1 items-end">
            <span className={`block w-full ${i.label === highlight ? "bg-ochre" : "bg-river/40"}`} style={{ height: h(i.value) }} />
          </span>
          <span className={`num mt-0.5 text-xs ${i.label === highlight ? "font-semibold text-ink" : "text-muted"}`}>{i.label}</span>
        </li>
      ))}
    </ul>
  );
}
