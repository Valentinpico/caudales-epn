import { useState } from "react";
import { Link } from "react-router-dom";
import { api, type FunctionalVariable, type Regionalization } from "../../shared/api";
import { formatDec, variableLabel } from "../../shared/format";
import { ErrorNote, Loading } from "../../shared/Status";
import { useApi } from "../../shared/useApi";
import { ECUADOR_OUTLINE } from "./ecuadorOutline";
import { GALAPAGOS, MAINLAND, clusterColor, isGalapagos, project, type Bounds } from "./functional";
import { BarStrip, CycleChart, Segmented } from "./parts";
import { FUNCTIONAL_VARIABLES } from "./SmoothingTab";

type K = "opt" | number;
const K_OPTIONS = [{ value: "opt" as K, label: "Óptimo" }, ...[2, 3, 4, 5, 6, 7, 8].map((k) => ({ value: k as K, label: String(k) }))];
type Station = Regionalization["stations"][number];

export function RegionalizationTab() {
  const [variable, setVariable] = useState<FunctionalVariable>("precipitation");
  const [k, setK] = useState<K>("opt");
  const res = useApi(() => api.regionalization(variable, k === "opt" ? undefined : k), [variable, k]);
  const d = res.data && res.data.variable === variable ? res.data : null;
  const discharge = variable === "dischargeFinal";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Segmented label="Variable" value={variable} options={FUNCTIONAL_VARIABLES} onChange={setVariable} />
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted">Grupos</span>
          <Segmented label="Número de grupos" value={k} options={K_OPTIONS} onChange={setK} />
        </div>
      </div>
      {res.error && <ErrorNote message={res.error} />}
      {!d && !res.error && <Loading what="la regionalización" />}
      {d && (
        <>
          <p className="max-w-[72ch] text-sm text-muted">
            Las estaciones se agrupan por la forma de su ciclo anual suavizado ({d.harmonics} armónicos, 1985–2015). Se
            muestran {d.clusters} grupos, con silueta media de {formatDec(d.silhouette)}; valores cercanos a 1 indican grupos bien separados.
          </p>
          <div className="grid gap-8 xl:grid-cols-[minmax(0,460px)_1fr]">
            <MapPanel d={d} discharge={discharge} />
            <div className="space-y-6">
              <div className="panel space-y-2 p-5">
                <h3 className="font-semibold">Regímenes por grupo</h3>
                <CycleChart
                  yLabel={variable === "temperature" ? "Anomalía respecto de la media, °C" : "Proporción de la media"}
                  baseline={variable === "temperature" ? 0 : 1}
                  decimals={2}
                  lines={d.groups.map((g) => ({ key: String(g.id), label: `Grupo ${g.id}`, color: clusterColor(g.id), values: g.centroid }))}
                />
                <Legend d={d} />
              </div>
              <div className="panel space-y-2 p-5">
                <h3 className="font-semibold">Silueta según el número de grupos</h3>
                <BarStrip
                  items={d.silhouetteByK.map((s) => ({ label: String(s.k), value: s.silhouette }))}
                  highlight={String(d.clusters)}
                  format={(v) => formatDec(v)}
                />
              </div>
            </div>
          </div>
          <Membership d={d} variable={variable} />
        </>
      )}
    </div>
  );
}

function Legend({ d }: { d: Regionalization }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {d.groups.map((g) => (
        <li key={g.id} className="flex items-center gap-1.5">
          <span className="grid h-4 w-4 place-items-center rounded-full text-[10px] font-semibold text-white" style={{ background: clusterColor(g.id) }}>
            {g.id}
          </span>
          Grupo {g.id}
          <span className="num text-muted">({g.size})</span>
        </li>
      ))}
    </ul>
  );
}

const MAP_W = 400;
const MAP_H = (MAP_W * (MAINLAND.latMax - MAINLAND.latMin)) / (MAINLAND.lonMax - MAINLAND.lonMin);
const INSET = { x: 6, y: 6, w: 120, h: 88 };

const ring = (r: number[][], b: Bounds, w: number, h: number) =>
  r.map(([lon, lat], i) => `${i ? "L" : "M"}${project(lon, lat, b, w, h).map((n) => n.toFixed(1)).join(",")}`).join("") + "Z";

function MapPanel({ d, discharge }: { d: Regionalization; discharge: boolean }) {
  const [active, setActive] = useState<Station | null>(null);
  const located = d.stations.filter((s) => s.latitude !== null && s.longitude !== null);
  const missing = d.stations.length - located.length;
  const isle = (s: Station) => isGalapagos(s.longitude!);
  const mainland = ECUADOR_OUTLINE.filter((p) => !isGalapagos(p[0][0][0]));
  const islands = ECUADOR_OUTLINE.filter((p) => isGalapagos(p[0][0][0]));

  if (discharge)
    return (
      <div className="panel space-y-2 self-start p-5">
        <h3 className="font-semibold">Mapa</h3>
        <p className="border-l-2 border-ochre bg-paper px-3 py-2 text-sm">
          Las coordenadas de las estaciones hidrológicas están pendientes: los archivos de origen del INAMHI no incluyen su
          ubicación, por lo que el mapa no está disponible para caudal. La agrupación, los regímenes y la pertenencia se
          muestran igualmente.
        </p>
        <p className="text-xs text-muted">{missing} estaciones sin coordenadas.</p>
      </div>
    );

  return (
    <div className="panel space-y-2 self-start p-5">
      <h3 className="font-semibold">Mapa de grupos</h3>
      <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="w-full border border-grid bg-paper" role="group" aria-label="Mapa de Ecuador con estaciones por grupo">
        {mainland.map((p, i) => (
          <path key={i} d={p.map((r) => ring(r, MAINLAND, MAP_W, MAP_H)).join("")} fill="#FFFFFF" stroke="#5B6B72" strokeWidth={0.8} />
        ))}
        {located.filter((s) => !isle(s)).map((s) => (
          <Marker key={s.code} s={s} at={project(s.longitude!, s.latitude!, MAINLAND, MAP_W, MAP_H)} active={active?.code === s.code} onPick={setActive} />
        ))}
        <g transform={`translate(${INSET.x} ${INSET.y})`}>
          <rect width={INSET.w} height={INSET.h} fill="#FFFFFF" stroke="#D3DCDB" />
          {islands.map((p, i) => (
            <path key={i} d={p.map((r) => ring(r, GALAPAGOS, INSET.w, INSET.h - 14)).join("")} transform="translate(0 14)" fill="#F4F6F5" stroke="#5B6B72" strokeWidth={0.6} />
          ))}
          <text x={4} y={11} fontSize={9} fill="#5B6B72">
            Galápagos
          </text>
          {located.filter(isle).map((s) => (
            <Marker key={s.code} s={s} at={(([x, y]) => [x, y * ((INSET.h - 14) / INSET.h) + 14])(project(s.longitude!, s.latitude!, GALAPAGOS, INSET.w, INSET.h))} active={active?.code === s.code} onPick={setActive} />
          ))}
        </g>
      </svg>
      <p className="num min-h-10 text-sm" aria-live="polite">
        {active ? (
          <>
            <strong>{active.code}</strong> {active.name}, grupo {active.cluster}, silueta {formatDec(active.silhouette)}.{" "}
            <Link className="text-river underline underline-offset-4" to={`/estaciones/${active.code}?variable=${d.variable}`}>
              Ver serie
            </Link>
          </>
        ) : (
          <span className="text-muted">Pase el cursor o seleccione una estación para ver su detalle.</span>
        )}
      </p>
      {missing > 0 && <p className="text-xs text-muted">{missing} estaciones sin coordenadas no aparecen en el mapa.</p>}
    </div>
  );
}

function Marker({ s, at, active, onPick }: { s: Station; at: number[]; active: boolean; onPick: (s: Station) => void }) {
  return (
    <g
      transform={`translate(${at[0].toFixed(1)} ${at[1].toFixed(1)})`}
      tabIndex={0}
      role="button"
      aria-label={`${s.code} ${s.name}, grupo ${s.cluster}`}
      onMouseEnter={() => onPick(s)}
      onFocus={() => onPick(s)}
      onClick={() => onPick(s)}
      className="cursor-pointer"
    >
      <circle r={active ? 7.5 : 6} fill={clusterColor(s.cluster)} stroke={active ? "#14232E" : "#FFFFFF"} strokeWidth={active ? 1.6 : 1} />
      <text textAnchor="middle" y={3} fontSize={8} fontWeight={600} fill="#FFFFFF" pointerEvents="none">
        {s.cluster}
      </text>
    </g>
  );
}

function Membership({ d, variable }: { d: Regionalization; variable: FunctionalVariable }) {
  return (
    <div className="panel overflow-x-auto p-5">
      <h3 className="mb-2 font-semibold">Pertenencia a los grupos</h3>
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-muted">
          <tr>
            <th className="w-28 py-1 font-normal">Grupo</th>
            <th className="font-normal">Estaciones de {variableLabel[variable].toLowerCase()}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-grid">
          {d.groups.map((g) => (
            <tr key={g.id} className="align-top">
              <td className="py-2">
                <span className="flex items-center gap-1.5">
                  <span className="grid h-4 w-4 place-items-center rounded-full text-[10px] font-semibold text-white" style={{ background: clusterColor(g.id) }}>
                    {g.id}
                  </span>
                  <span className="num text-muted">({g.size})</span>
                </span>
              </td>
              <td className="num py-2">
                {d.stations
                  .filter((s) => s.cluster === g.id)
                  .map((s) => (
                    <Link key={s.code} to={`/estaciones/${s.code}?variable=${variable}`} title={s.name} className="mr-2.5 inline-block hover:text-river hover:underline">
                      {s.code}
                    </Link>
                  ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
