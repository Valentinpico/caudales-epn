import { useMemo, useState } from "react";
import { api, type ImputationDetail, type StationSummary } from "../../shared/api";
import { formatDec, formatInt, originLabel, unit } from "../../shared/format";
import { ErrorNote, Loading } from "../../shared/Status";
import { useApi } from "../../shared/useApi";
import { ORIGIN_COLORS, ORIGIN_ORDER, originShares } from "./functional";
import { Segmented } from "./parts";

type Choice = "precipitation" | "temperature" | "discharge";
const CHOICES = [
  { value: "precipitation" as const, label: "Precipitación" },
  { value: "temperature" as const, label: "Temperatura" },
  { value: "discharge" as const, label: "Caudal" },
];

export function ImputationTab() {
  const [choice, setChoice] = useState<Choice>("precipitation");
  return (
    <div className="space-y-6">
      <Segmented label="Variable" value={choice} options={CHOICES} onChange={setChoice} />
      {choice === "discharge" ? <DischargeOrigins /> : <Network key={choice} variable={choice} />}
    </div>
  );
}

const pct = (n: number | null) => (n === null ? "—" : `${formatDec(n)} %`);
const dec = (n: number | null) => (n === null ? "—" : n.toLocaleString("es-EC", { maximumFractionDigits: 2 }));

function Network({ variable }: { variable: "precipitation" | "temperature" }) {
  const [code, setCode] = useState<string | null>(null);
  const rows = useApi(() => api.imputationSummary(variable), [variable]);
  const sorted = useMemo(() => [...(rows.data ?? [])].sort((a, b) => a.code.localeCompare(b.code)), [rows.data]);

  return (
    <div className="space-y-6">
      <p className="max-w-[72ch] text-sm text-muted">
        Los días sin dato se completan con estaciones vecinas ponderadas por distancia; si no hay vecinas con dato, se usa la
        climatología del día. La validación oculta días observados y compara el valor imputado con el real.
      </p>
      {rows.error && <ErrorNote message={rows.error} />}
      {rows.loading && (
        <div className="panel p-6">
          <p className="text-sm">Calculando el resumen de la red de estaciones…</p>
          <p className="mt-1 text-xs text-muted">La primera consulta puede tardar varios segundos.</p>
          <div className="mt-4 space-y-2" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-4 animate-pulse bg-grid" style={{ width: `${90 - i * 12}%` }} />
            ))}
          </div>
        </div>
      )}
      {rows.data && (
        <div className="panel max-h-[420px] overflow-auto">
          <table className="num w-full min-w-[760px] text-left text-sm">
            <thead className="sticky top-0 border-b border-grid bg-sheet text-xs text-muted">
              <tr>
                <th className="px-3 py-2 font-normal">Código</th>
                <th className="font-normal">Nombre</th>
                <th className="text-right font-normal">Observado</th>
                <th className="text-right font-normal">Imputados con vecinas</th>
                <th className="text-right font-normal">Imputados con climatología</th>
                <th className="text-right font-normal">RMSE</th>
                <th className="text-right font-normal">MAE</th>
                <th className="px-3 text-right font-normal">Correlación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-grid">
              {sorted.map((r) => (
                <tr
                  key={r.code}
                  tabIndex={0}
                  aria-selected={r.code === code}
                  onClick={() => setCode(r.code)}
                  onKeyDown={(e) => e.key === "Enter" && setCode(r.code)}
                  className={`cursor-pointer hover:bg-paper ${r.code === code ? "bg-paper font-semibold" : ""}`}
                >
                  <td className="type-condensed px-3 py-1.5 font-semibold">{r.code}</td>
                  <td>{r.name}</td>
                  <td className="text-right">{pct(r.observedPct)}</td>
                  <td className="text-right">{formatInt(r.imputedNeighbors)}</td>
                  <td className="text-right">{formatInt(r.imputedClimatology)}</td>
                  <td className="text-right">{dec(r.rmse)}</td>
                  <td className="text-right">{dec(r.mae)}</td>
                  <td className="px-3 text-right">{dec(r.correlation)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {code ? <Detail key={`${code}-${variable}`} code={code} variable={variable} /> : rows.data && <p className="text-sm text-muted">Seleccione una estación de la tabla para ver su serie completada.</p>}
    </div>
  );
}

function Detail({ code, variable }: { code: string; variable: "precipitation" | "temperature" }) {
  const d = useApi(() => api.imputation(code, variable), []);
  if (d.error) return <ErrorNote message={d.error} />;
  if (!d.data) return <Loading what="la serie completada" />;
  const x = d.data;
  const v = x.validation;
  return (
    <article className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-4">
          <h2 className="type-display text-3xl">{x.name}</h2>
          <span className="type-condensed text-2xl font-semibold text-river">{x.code}</span>
        </div>
        <a className="btn-quiet" href={api.imputationExportUrl(code, variable)} download>
          Descargar serie completada (CSV)
        </a>
      </div>
      <dl className="grid grid-cols-2 gap-px overflow-hidden border border-grid bg-grid text-sm sm:grid-cols-4">
        {[
          ["Días del periodo", formatInt(x.totalDays)],
          ["Observados", `${formatInt(x.observed)} (${formatDec((x.observed / x.totalDays) * 100)} %)`],
          ["Imputados con vecinas", formatInt(x.imputedNeighbors)],
          ["Imputados con climatología", formatInt(x.imputedClimatology)],
        ].map(([k, val]) => (
          <div key={k} className="bg-sheet px-4 py-3">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="num mt-0.5 font-semibold">{val}</dd>
          </div>
        ))}
      </dl>
      <div className="panel space-y-2 p-5">
        <h3 className="font-semibold">Serie mensual completada ({unit(variable)})</h3>
        <MonthlyBars months={x.monthly} variable={variable} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="panel space-y-2 p-5">
          <h3 className="font-semibold">Validación</h3>
          {v ? (
            <>
              <dl className="num grid grid-cols-5 gap-2 text-sm">
                {[
                  ["n", formatInt(v.n)],
                  ["RMSE", dec(v.rmse)],
                  ["MAE", dec(v.mae)],
                  ["Sesgo", dec(v.bias)],
                  ["Correlación", dec(v.correlation)],
                ].map(([k, val]) => (
                  <div key={k}>
                    <dt className="text-xs text-muted">{k}</dt>
                    <dd className="font-semibold">{val}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-xs text-muted">Errores en {unit(variable)}, sobre días observados ocultados de forma aleatoria.</p>
            </>
          ) : (
            <p className="text-sm text-muted">No hay suficientes datos para validar esta estación.</p>
          )}
        </div>
        <div className="panel space-y-2 p-5">
          <h3 className="font-semibold">Estaciones vecinas</h3>
          {x.neighbors.length === 0 ? (
            <p className="text-sm text-muted">Sin vecinas utilizables: se usó solo la climatología.</p>
          ) : (
            <ul className="num divide-y divide-grid text-sm">
              {x.neighbors.map((n) => (
                <li key={n.code} className="grid grid-cols-[4.2rem_1fr_auto] gap-x-2 py-1">
                  <span className="type-condensed font-semibold">{n.code}</span>
                  <span className="truncate">{n.name}</span>
                  <span className="text-muted">{formatDec(n.distanceKm)} km</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </article>
  );
}

const W = 900;
const H = 240;
const PAD = { l: 44, r: 12, t: 12, b: 26 };

/** Monthly bars; the ochre part of each bar is the share of its days that were imputed. */
function MonthlyBars({ months, variable }: { months: ImputationDetail["monthly"]; variable: "precipitation" | "temperature" }) {
  const [hover, setHover] = useState<number | null>(null);
  if (months.length === 0) return <p className="py-10 text-center text-sm text-muted">Sin datos.</p>;
  const lo = Math.min(0, ...months.map((m) => m.value));
  const hi = Math.max(...months.map((m) => m.value)) || 1;
  const y = (v: number) => H - PAD.b - ((v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const bw = (W - PAD.l - PAD.r) / months.length;
  const years = [...new Set(months.map((m) => +m.date.slice(0, 4)))].filter((yr) => yr % 5 === 0);
  const h = hover !== null ? months[hover] : null;
  const share = (m: (typeof months)[number]) => (m.observedDays + m.imputedDays ? m.imputedDays / (m.observedDays + m.imputedDays) : 0);

  return (
    <div>
      <p className="num min-h-6 text-sm" aria-live="polite">
        {h ? (
          <>
            <strong>{h.date.slice(0, 7)}</strong>: {formatDec(h.value)} {unit(variable)}
            <span className="text-muted">
              , {h.observedDays} días observados, {h.imputedDays} imputados
            </span>
          </>
        ) : (
          <span className="text-muted">Pase el cursor sobre una barra para ver el mes.</span>
        )}
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="Serie mensual completada"
        onMouseMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const i = Math.floor((((e.clientX - box.left) / box.width) * W - PAD.l) / bw);
          setHover(i >= 0 && i < months.length ? i : null);
        }}
        onMouseLeave={() => setHover(null)}
      >
        <line x1={PAD.l} x2={W - PAD.r} y1={y(0)} y2={y(0)} stroke="#D3DCDB" />
        <text x={PAD.l - 6} y={y(hi) + 4} textAnchor="end" fontSize={10.5} fill="#5B6B72" className="num">
          {formatDec(hi)}
        </text>
        <text x={PAD.l - 6} y={y(0) + 4} textAnchor="end" fontSize={10.5} fill="#5B6B72" className="num">
          0
        </text>
        {years.map((yr) => {
          const i = months.findIndex((m) => m.date.startsWith(`${yr}-01`));
          return i < 0 ? null : (
            <text key={yr} x={PAD.l + i * bw} y={H - 8} textAnchor="middle" fontSize={10.5} fill="#5B6B72" className="num">
              {yr}
            </text>
          );
        })}
        {months.map((m, i) => {
          const top = y(Math.max(m.value, 0));
          const full = Math.abs(y(m.value) - y(0));
          const hh = Math.max(0.5, full);
          const s = share(m);
          return (
            <g key={m.date}>
              <rect x={PAD.l + i * bw} y={top} width={Math.max(0.8, bw - 0.4)} height={hh} fill="#1F6F8B" />
              {s > 0 && <rect x={PAD.l + i * bw} y={top + hh * (1 - s)} width={Math.max(0.8, bw - 0.4)} height={hh * s} fill="#A8742A" />}
            </g>
          );
        })}
        {hover !== null && <rect x={PAD.l + hover * bw - 1} y={PAD.t} width={bw + 2} height={H - PAD.t - PAD.b} fill="#14232E" opacity={0.08} />}
      </svg>
      <ul className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted">
        <li className="flex items-center gap-1.5">
          <span className="h-2 w-3 bg-river" aria-hidden />
          Días observados
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-2 w-3 bg-ochre" aria-hidden />
          Parte del mes completada por imputación
        </li>
      </ul>
    </div>
  );
}

const originName = (o: string) => (o === "sin dato" ? "sin dato" : o in originLabel ? `${o}: ${originLabel[o]}` : o);

function DischargeOrigins() {
  const origins = useApi(api.dischargeOrigins, []);
  const names = useApi(() => api.stations("dischargeFinal"), []);
  const nameOf = useMemo(() => new Map((names.data ?? []).map((s: StationSummary) => [s.code, s.name])), [names.data]);
  const rows = useMemo(() => [...(origins.data ?? [])].sort((a, b) => a.code.localeCompare(b.code)), [origins.data]);

  return (
    <div className="space-y-6">
      <p className="max-w-[72ch] text-sm text-muted">
        El INAMHI entregó los caudales ya completados, por lo que no se imputan de nuevo. Cada día lleva su origen: H es el
        dato observado en Hydraccess; GR4J y GR6J, modelos lluvia–escorrentía; RPA, razón de proporcionalidad de áreas; PDM,
        promedio diario multianual.
      </p>
      {origins.error && <ErrorNote message={origins.error} />}
      {origins.loading && <Loading what="los orígenes del caudal" />}
      {origins.data && (
        <div className="panel space-y-4 p-5">
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
            {ORIGIN_ORDER.map((o) => (
              <li key={o} className="flex items-center gap-1.5">
                <span className="h-2.5 w-3" style={{ background: ORIGIN_COLORS[o] }} aria-hidden />
                {originName(o)}
              </li>
            ))}
          </ul>
          <ul className="max-h-[560px] space-y-1 overflow-y-auto">
            {rows.map((r) => (
              <li key={r.code} className="grid grid-cols-[4.2rem_minmax(0,12rem)_1fr] items-center gap-x-3 text-sm">
                <span className="type-condensed font-semibold">{r.code}</span>
                <span className="truncate text-muted">{nameOf.get(r.code) ?? ""}</span>
                <span className="flex h-3.5 overflow-hidden bg-grid" role="img" aria-label={originShares(r.origins, ORIGIN_ORDER).map((s) => `${s.origin} ${formatDec(s.share * 100)} %`).join(", ")}>
                  {originShares(r.origins, ORIGIN_ORDER).map((s) => (
                    <span key={s.origin} title={`${originName(s.origin)}: ${formatDec(s.share * 100)} %`} style={{ width: `${s.share * 100}%`, background: ORIGIN_COLORS[s.origin] ?? "#5B6B72" }} />
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
