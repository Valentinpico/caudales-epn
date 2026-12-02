"""Convierte una base procesada 1985-2015 al formato diario de ACMANT v4.

Uso: python3 acmant_preparar.py <base_procesada_1985_2015.csv> <carpeta_salida> [red]
Crea <carpeta_salida>/Input con un archivo por estación (<red>NNNNd.txt, red = 5 caracteres):
cabecera con código y nombre y una línea por mes (año, mes y los valores diarios;
-999.9 = faltante), desde enero del primer año con datos hasta diciembre del último.
Escribe además <carpeta_salida>/estaciones.csv con la numeración asignada.
"""
import calendar, csv, os, sys

src, out = sys.argv[1:3]
net = sys.argv[3] if len(sys.argv) > 3 else "ECUAD"
data, names = {}, {}
for r in csv.DictReader(open(src, encoding="utf-8-sig")):
    y, m = int(r["ANIO"]), int(r["MES"])
    if not (1985 <= y <= 2015 and 1 <= m <= 12):
        continue
    names[r["CODIGO"]] = r["NOMBRE"]
    for d in range(1, calendar.monthrange(y, m)[1] + 1):
        v = r[str(d)].strip()
        if v:
            data.setdefault(r["CODIGO"], {})[(y, m, d)] = float(v)

os.makedirs(os.path.join(out, "Input"), exist_ok=True)
with open(os.path.join(out, "estaciones.csv"), "w") as idx:
    idx.write("numero,codigo,nombre,primer_anio,ultimo_anio,dias\n")
    for n, code in enumerate(sorted(data), 1):
        s = data[code]
        y0, y1 = min(k[0] for k in s), max(k[0] for k in s)
        with open(os.path.join(out, "Input", f"{net}{n:04d}d.txt"), "w", newline="\r\n") as f:
            f.write(f"{code} {names[code]}"[:40] + "\n")
            for y in range(y0, y1 + 1):
                for m in range(1, 13):
                    vals = [s.get((y, m, d), -999.9) for d in range(1, calendar.monthrange(y, m)[1] + 1)]
                    f.write(f"{y} {m:2d} " + " ".join(f"{v:.1f}" for v in vals) + "\n")
        idx.write(f"{n},{code},{names[code]},{y0},{y1},{len(s)}\n")
print(len(data), "estaciones")
