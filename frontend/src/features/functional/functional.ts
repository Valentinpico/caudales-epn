import { monthNames } from "../../shared/format";

/** First day-of-year of each month in a 365-day (non-leap) year. */
const MONTH_START = [1, 32, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335];

/** Month ticks for a day-of-year axis (1..365). */
export const monthTicks = () => MONTH_START.map((day, i) => ({ day, label: monthNames[i][0].toUpperCase() + monthNames[i].slice(1) }));

/** Month label ("Ene") of a day of year. */
export function monthOfDay(day: number): string {
  let m = 0;
  while (m < 11 && MONTH_START[m + 1] <= day) m++;
  return monthNames[m][0].toUpperCase() + monthNames[m].slice(1);
}

export interface Bounds {
  lonMin: number;
  lonMax: number;
  latMin: number;
  latMax: number;
}

export const MAINLAND: Bounds = { lonMin: -81.2, lonMax: -75.1, latMin: -5.1, latMax: 1.6 };
export const GALAPAGOS: Bounds = { lonMin: -92.1, lonMax: -89.2, latMin: -1.5, latMax: 0.8 };

/** Galapagos stations sit well west of the mainland. */
export const isGalapagos = (lon: number) => lon < -82;

/** Plain equirectangular projection into a w x h box (y grows downward). */
export function project(lon: number, lat: number, b: Bounds, w: number, h: number): [number, number] {
  return [((lon - b.lonMin) / (b.lonMax - b.lonMin)) * w, ((b.latMax - lat) / (b.latMax - b.latMin)) * h];
}

/** Share of each origin over the stored total, in the given order; unknown origins keep their own slice. */
export function originShares(origins: Record<string, number>, order: string[]) {
  const total = Object.values(origins).reduce((a, b) => a + b, 0);
  if (total === 0) return [];
  const keys = [...order.filter((k) => k in origins), ...Object.keys(origins).filter((k) => !order.includes(k))];
  return keys.filter((k) => origins[k] > 0).map((k) => ({ origin: k, count: origins[k], share: origins[k] / total }));
}

/** Colors for up to 8 groups; green/ochre/blue/rust separated in hue and lightness for color-blind readers. */
export const CLUSTER_COLORS = ["#1F6F8B", "#A8742A", "#2E8A6B", "#A3412F", "#6B5B95", "#C9A227", "#5B6B72", "#D17A9B"];
export const clusterColor = (id: number) => CLUSTER_COLORS[(id - 1) % CLUSTER_COLORS.length];

export const ORIGIN_ORDER = ["H", "GR4J", "GR6J", "RPA", "PDM", "sin dato"];
export const ORIGIN_COLORS: Record<string, string> = {
  H: "#1F6F8B",
  GR4J: "#2E8A6B",
  GR6J: "#7FB89E",
  RPA: "#A8742A",
  PDM: "#A3412F",
  "sin dato": "#D3DCDB",
};
