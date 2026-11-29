export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8081";

export const DISCHARGE_SERIES = [
  "dischargeRaw",
  "dischargeObserved",
  "dischargeHydraccess",
  "dischargeSimulated",
  "dischargeFinal",
] as const;

export type Variable = "precipitation" | "temperature" | (typeof DISCHARGE_SERIES)[number];

export interface StationSummary {
  code: string;
  name: string;
  variable: Variable;
  observations: number;
  first: string;
  last: string;
  completeness: number;
  suspect: number;
  issues: number;
  latitude: number | null;
  longitude: number | null;
  altitude: number | null;
  province: string | null;
}

export interface SeriesPoint {
  date: string;
  value: number;
  days: number;
  suspect: boolean;
  /** dischargeFinal, daily only: H, GR4J, GR6J, RPA or PDM. */
  origin: string | null;
}

export interface MonthCoverage {
  year: number;
  month: number;
  days: number;
  daysInMonth: number;
}

export interface YearCoverage {
  code: string;
  year: number;
  days: number;
}

export interface QualityIssue {
  id: number;
  stationCode: string;
  variable: Variable;
  sourceLine: number;
  year: number;
  month: number;
  day: number | null;
  kind: string;
  detail: string;
}

export interface IssueCount {
  variable: Variable;
  kind: string;
  count: number;
}

export interface Overview {
  stations: number;
  observations: number;
  issues: number;
  documents: number;
  graphNodes: number;
  graphEdges: number;
  first: string | null;
  last: string | null;
}

export interface DocumentItem {
  id: number;
  title: string;
  category: string;
  objective: string | null;
  description: string | null;
  authors: string | null;
  filePath: string | null;
  createdAt: string;
}

export interface GraphNode {
  id: string;
  kind: string;
  label: string;
  description: string | null;
}

export interface GraphEdge {
  id: number;
  sourceId: string;
  targetId: string;
  relation: string;
}

export interface Neighborhood {
  node: GraphNode;
  neighbors: GraphNode[];
  edges: GraphEdge[];
}

export type FunctionalVariable = "precipitation" | "temperature" | "dischargeFinal";

export interface FourierCoefficient {
  k: number;
  a: number;
  b: number;
  amplitude: number;
  phaseDay: number | null;
}

export interface Smoothing {
  code: string;
  name: string;
  variable: FunctionalVariable;
  harmonics: number;
  observations: number;
  mean: number;
  r2: number;
  rmse: number;
  coefficients: FourierCoefficient[];
  climatology: { day: number; mean: number | null; count: number }[];
  curve: number[];
  gcv: { harmonics: number; gcv: number }[];
}

export interface ImputationDetail {
  code: string;
  name: string;
  variable: "precipitation" | "temperature";
  totalDays: number;
  observed: number;
  imputedNeighbors: number;
  imputedClimatology: number;
  neighbors: { code: string; name: string; distanceKm: number }[];
  validation: { n: number; rmse: number; mae: number; bias: number; correlation: number } | null;
  monthly: { date: string; value: number; observedDays: number; imputedDays: number }[];
}

export interface ImputationRow {
  code: string;
  name: string;
  observedPct: number;
  imputedNeighbors: number;
  imputedClimatology: number;
  rmse: number | null;
  mae: number | null;
  correlation: number | null;
}

export interface DischargeOrigins {
  code: string;
  total: number;
  origins: Record<string, number>;
}

export interface Regionalization {
  variable: FunctionalVariable;
  harmonics: number;
  clusters: number;
  silhouette: number;
  silhouetteByK: { k: number; silhouette: number }[];
  groups: { id: number; size: number; centroid: number[] }[];
  stations: {
    code: string;
    name: string;
    cluster: number;
    latitude: number | null;
    longitude: number | null;
    altitude: number | null;
    silhouette: number;
  }[];
}

let adminPassword: string | null = null;
export const setAdminPassword = (p: string | null) => (adminPassword = p);

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (adminPassword) headers.set("X-Admin-Password", adminPassword);
  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? `Error ${res.status} al consultar ${path}`);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

const qs = (params: Record<string, string | undefined | null>) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v && p.set(k, v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

export const api = {
  overview: () => request<Overview>("/api/overview"),
  stations: (variable?: Variable) => request<StationSummary[]>(`/api/stations${qs({ variable })}`),
  coverage: (variable: Variable) => request<YearCoverage[]>(`/api/coverage${qs({ variable })}`),
  series: (code: string, variable: Variable, resolution: "daily" | "monthly") =>
    request<SeriesPoint[]>(`/api/stations/${code}/series${qs({ variable, resolution })}`),
  completeness: (code: string, variable: Variable) =>
    request<MonthCoverage[]>(`/api/stations/${code}/completeness${qs({ variable })}`),
  exportUrl: (code: string, variable: Variable) => `${API_URL}/api/stations/${code}/export${qs({ variable })}`,
  qualitySummary: () => request<IssueCount[]>("/api/quality/summary"),
  issues: (filter: { station?: string; variable?: Variable; kind?: string }) =>
    request<QualityIssue[]>(`/api/quality/issues${qs(filter)}`),
  documents: (filter: { category?: string; objective?: string; search?: string }) =>
    request<DocumentItem[]>(`/api/documents${qs(filter)}`),
  createDocument: (form: FormData) => request<DocumentItem>("/api/documents", { method: "POST", body: form }),
  deleteDocument: (id: number) => request<void>(`/api/documents/${id}`, { method: "DELETE" }),
  fileUrl: (path: string) => `${API_URL}/files/${path}`,
  graph: () => request<{ nodes: GraphNode[]; edges: GraphEdge[] }>("/api/graph"),
  neighborhood: (id: string) => request<Neighborhood>(`/api/graph/nodes/${encodeURIComponent(id)}`),
  smoothing: (code: string, variable: FunctionalVariable, harmonics: number) =>
    request<Smoothing>(`/api/functional/smoothing/${code}${qs({ variable, harmonics: String(harmonics) })}`),
  imputation: (code: string, variable: string) =>
    request<ImputationDetail>(`/api/functional/imputation/${code}${qs({ variable })}`),
  imputationExportUrl: (code: string, variable: string) =>
    `${API_URL}/api/functional/imputation/${code}/export${qs({ variable })}`,
  imputationSummary: (variable: string) => request<ImputationRow[]>(`/api/functional/imputation${qs({ variable })}`),
  dischargeOrigins: () => request<DischargeOrigins[]>("/api/functional/discharge-origins"),
  regionalization: (variable: FunctionalVariable, clusters?: number) =>
    request<Regionalization>(`/api/functional/regionalization${qs({ variable, clusters: clusters?.toString() })}`),
  verifyAdmin: async (password: string) => {
    const res = await fetch(`${API_URL}/api/admin/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    return res.ok;
  },
};
