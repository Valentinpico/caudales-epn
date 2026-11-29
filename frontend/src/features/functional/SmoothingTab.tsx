import { useState } from "react";
import { api, type FunctionalVariable } from "../../shared/api";
import { formatDec, formatInt, unit, variableLabel } from "../../shared/format";
import { ErrorNote, Loading } from "../../shared/Status";
import { useApi } from "../../shared/useApi";
import { monthOfDay } from "./functional";
import { BarStrip, CycleChart, Segmented, StationPicker, useDebounced } from "./parts";

export const FUNCTIONAL_VARIABLES = [
  { value: "precipitation" as const, label: "Precipitación" },
  { value: "temperature" as const, label: "Temperatura" },
  { value: "dischargeFinal" as const, label: "Caudal final" },
];

export function SmoothingTab() {
  const [variable, setVariable] = useState<FunctionalVariable>("precipitation");
  const [picked, setPicked] = useState<string | null>(null);
  const [harmonics, setHarmonics] = useState(3);
  const debounced = useDebounced(harmonics, 200);

  const stations = useApi(() => api.stations(variable), [variable]);
  const list = (stations.data ?? []).filter((s) => s.variable === variable);
  const code = list.find((s) => s.code === picked)?.code ?? list[0]?.code ?? null;

  const fit = useApi(() => (code ? api.smoothing(code, variable, debounced) : Promise.resolve(null)), [code, variable, debounced]);
  const d = fit.data && fit.data.code === code && fit.data.variable === variable ? fit.data : null;
  const best = d?.gcv.length ? d.gcv.reduce((a, b) => (b.gcv < a.gcv ? b : a)) : null;

  return (
    <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
      <aside className="space-y-3">
        <Segmented label="Variable" value={variable} options={FUNCTIONAL_VARIABLES} onChange={setVariable} />
        {stations.error && <ErrorNote message={stations.error} />}
        {stations.loading ? <Loading what="estaciones" /> : <StationPicker stations={list} selected={code} onSelect={setPicked} />}
        <label className="block space-y-1 text-sm">
          <span className="flex justify-between">
            <span>Armónicos</span>
            <span className="num font-semibold">{harmonics}</span>
          </span>
          <input type="range" min={1} max={8} value={harmonics} onChange={(e) => setHarmonics(+e.target.value)} className="w-full accent-river" />
        </label>
      </aside>

      <section className="space-y-6">
        {fit.error && <ErrorNote message={fit.error} />}
        {!d && !fit.error && <Loading what="el ajuste" />}
        {d && (
          <>
            <div className="flex flex-wrap items-baseline gap-x-4">
              <h2 className="type-display text-3xl">{d.name}</h2>
              <span className="type-condensed text-2xl font-semibold text-river">{d.code}</span>
            </div>
            <dl className="grid grid-cols-2 gap-px overflow-hidden border border-grid bg-grid text-sm sm:grid-cols-4">
              {[
                ["R²", formatDec(d.r2 * 100) + " %"],
                ["RMSE", `${d.rmse.toLocaleString("es-EC", { maximumFractionDigits: 2 })} ${unit(variable)}`],
                ["Media", `${d.mean.toLocaleString("es-EC", { maximumFractionDigits: 2 })} ${unit(variable)}`],
                ["Observaciones", formatInt(d.observations)],
              ].map(([k, v]) => (
                <div key={k} className="bg-sheet px-4 py-3">
                  <dt className="text-xs text-muted">{k}</dt>
                  <dd className="num mt-0.5 font-semibold">{v}</dd>
                </div>
              ))}
            </dl>

            <div className="panel space-y-2 p-5">
              <h3 className="font-semibold">
                Ciclo anual de {variableLabel[variable].toLowerCase()} ({unit(variable)})
              </h3>
              <CycleChart
                yLabel={`${variableLabel[variable]} media por día del año, ${unit(variable)}`}
                dots={d.climatology.map((c) => c.mean)}
                dotsLabel="Media observada por día del año"
                lines={[{ key: "fit", label: `Ajuste con ${d.harmonics} armónicos`, color: "#1F6F8B", values: d.curve }]}
                decimals={2}
              />
              <p className="max-w-[72ch] text-xs text-muted">
                Serie 1985–2015; base de Fourier ajustada por mínimos cuadrados sobre el ciclo anual.
              </p>
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
              <div className="panel space-y-2 p-5">
                <h3 className="font-semibold">Coeficientes</h3>
                <table className="num w-full text-left text-sm">
                  <thead className="text-xs text-muted">
                    <tr>
                      <th className="py-1 font-normal">k</th>
                      <th className="text-right font-normal">a_k</th>
                      <th className="text-right font-normal">b_k</th>
                      <th className="text-right font-normal">Amplitud</th>
                      <th className="text-right font-normal">Día del máximo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-grid">
                    {d.coefficients.map((c) => (
                      <tr key={c.k}>
                        <td className="py-1">{c.k}</td>
                        <td className="text-right">{formatDec(c.a)}</td>
                        <td className="text-right">{formatDec(c.b)}</td>
                        <td className="text-right">{formatDec(c.amplitude)}</td>
                        <td className="text-right">{c.phaseDay === null ? "—" : `${Math.round(c.phaseDay)} (${monthOfDay(Math.round(c.phaseDay))})`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-xs text-muted">k = 0 es el término medio.</p>
              </div>

              <div className="panel space-y-2 p-5">
                <h3 className="font-semibold">Validación cruzada generalizada (GCV)</h3>
                <p className="text-xs text-muted">
                  Penaliza el error de ajuste según el número de armónicos; el menor valor indica el equilibrio entre
                  detalle y sobreajuste.
                </p>
                {d.gcv.length > 0 && (
                  <>
                    <BarStrip
                      items={d.gcv.map((g) => ({ label: String(g.harmonics), value: g.gcv }))}
                      highlight={String(best?.harmonics)}
                      format={(v) => v.toLocaleString("es-EC", { maximumSignificantDigits: 3 })}
                    />
                    <p className="text-xs text-muted">
                      Mínimo con {best?.harmonics} {best?.harmonics === 1 ? "armónico" : "armónicos"} (barra ocre).
                    </p>
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
