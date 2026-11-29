import { NavLink, Navigate, useParams } from "react-router-dom";
import { SmoothingTab } from "./SmoothingTab";
import { ImputationTab } from "./ImputationTab";
import { RegionalizationTab } from "./RegionalizationTab";

const TABS = [
  { slug: "suavizamiento", label: "Suavizamiento", View: SmoothingTab },
  { slug: "imputacion", label: "Imputación", View: ImputationTab },
  { slug: "regionalizacion", label: "Regionalización", View: RegionalizationTab },
];

export function FunctionalPage() {
  const { tab = "suavizamiento" } = useParams();
  const active = TABS.find((t) => t.slug === tab);
  if (!active) return <Navigate to="/analisis" replace />;

  return (
    <div className="space-y-8">
      <header className="max-w-3xl space-y-3">
        <h1 className="type-display text-4xl">Análisis funcional</h1>
        <p className="max-w-[68ch] text-muted">
          Cada serie anual se trata como una curva: se suaviza con una base de Fourier, se imputan sus vacíos con
          estaciones vecinas y la climatología, y se agrupan las estaciones de comportamiento similar. Periodo de análisis
          1985–2015.
        </p>
      </header>
      <nav aria-label="Secciones del análisis" className="flex gap-1 border-b border-grid">
        {TABS.map((t) => (
          <NavLink
            key={t.slug}
            to={`/analisis/${t.slug}`}
            className={({ isActive }) =>
              `-mb-px border-b-2 px-3 py-2 text-sm ${isActive ? "border-river font-semibold text-ink" : "border-transparent text-muted hover:text-ink"}`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      <active.View />
    </div>
  );
}
