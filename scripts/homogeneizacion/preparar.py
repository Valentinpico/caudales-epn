"""Convierte una base procesada 1985-2015 (precipitación o temperatura) al formato de Climatol.

Uso: python3 preparar.py <base_procesada_1985_2015.csv> <estaciones.csv> <carpeta_salida> [variable] [min_dias]
variable es el prefijo de los archivos: Pcp (por defecto) o Tmed.
Las estaciones con menos de min_dias datos (365 por defecto) se excluyen: Climatol no admite
series sin ningún mes completo.
Genera <variable>_1985-2015.dat (una estación tras otra, en orden cronológico, NA = faltante)
y <variable>_1985-2015.est (longitud, latitud, altitud, código, nombre).
"""
import csv, sys
from datetime import date, timedelta

src, est, out = sys.argv[1:4]
var = sys.argv[4] if len(sys.argv) > 4 else "Pcp"
min_days = int(sys.argv[5]) if len(sys.argv) > 5 else 365
days = [date(1985, 1, 1) + timedelta(n) for n in range((date(2015, 12, 31) - date(1985, 1, 1)).days + 1)]
idx = {d: i for i, d in enumerate(days)}

coords = {r["codigo"]: r for r in csv.DictReader(open(est, encoding="utf-8-sig"))}
series, names = {}, {}
for r in csv.DictReader(open(src, encoding="utf-8-sig")):
    s = series.setdefault(r["CODIGO"], ["NA"] * len(days))
    names[r["CODIGO"]] = r["NOMBRE"]
    for d in range(1, 32):
        v = r[str(d)].strip()
        try:
            day = date(int(r["ANIO"]), int(r["MES"]), d)
        except ValueError:
            continue
        if v and day in idx:
            s[idx[day]] = v

count = {c: sum(v != "NA" for v in s) for c, s in series.items()}
codes = sorted(c for c in series if c in coords and count[c] >= min_days)
missing = sorted(set(series) - set(coords))
short = {c: count[c] for c in sorted(series) if count[c] < min_days}
with open(f"{out}/{var}_1985-2015.dat", "w") as f:
    for c in codes:
        for i in range(0, len(days), 10):
            f.write(" ".join(series[c][i:i + 10]) + "\n")
with open(f"{out}/{var}_1985-2015.est", "w") as f:
    for c in codes:
        k = coords[c]
        f.write(f'{k["longitud"]} {k["latitud"]} {k["altitud"]} "{c}" "{names[c]}"\n')
n = sum(v != "NA" for c in codes for v in series[c])
print(f"{len(codes)} estaciones, {len(days)} días, {n} datos; sin coordenadas: {missing}; excluidas por pocos datos: {short}")
