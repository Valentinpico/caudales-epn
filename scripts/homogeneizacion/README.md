# Homogeneización y relleno de precipitación y temperatura diarias (1985–2015)

Primera corrida de homogeneización de las bases de precipitación y temperatura del proyecto PISF-25-03
(objetivo específico 2), con evaluación de las herramientas propuestas por el equipo.
Es un resultado preliminar para discusión: los quiebres no están contrastados con metadatos.

## 1. Herramientas evaluadas

| Herramienta | Escala diaria | Relleno | Automatizable | Decisión |
|---|---|---|---|---|
| Climatol 4.1.0 (R) | Sí: detecta en mensual y ajusta el diario | Sí, todas las series quedan completas | Sí, por guion | **Usada** |
| MASH v3.03 / v4.01 | Sí, también a partir de los resultados mensuales | Sí | Programa cerrado, manejado con archivos por lotes de Windows; se descarga con un formulario del servicio meteorológico de Hungría | No probada |
| HOMER 2.6 (R, GPL) | No: solo mensual y anual | No | No: el operador marca los quiebres con el ratón sobre los gráficos | Descartada para el diario |
| ACMANT 4.4 (no estaba en la lista) | Sí | Sí, opcional | Sí, pero son ejecutables de Windows de 32 bits | Entrada preparada, corrida pendiente |

Climatol es además el método previsto en la postulación y el usado en la base de caudales.

Estado de las otras herramientas:

- **ACMANT 4.4** es la versión gratuita (las 5.3 y 6.0 son de pago; el autor anuncia que todas
  serán gratuitas desde enero de 2028). Es la mejor ubicada en las comparaciones publicadas
  (MULTITEST). Exige series de al menos 10 años y tres vecinas con correlación de 0,4 o más:
  12 estaciones de precipitación y 4 de temperatura no llegan a 10 años de extensión y quedarían
  fuera. `acmant_preparar.py` genera los archivos de entrada; falta ejecutarlo en un equipo con
  Windows (carpeta `Input` de ACMANT, respuestas `RR`, `d`, `ECUAD`, 104, 1985, 31, 0, `Y` para
  precipitación y `TT`, `d`, `ECUAD`, 73, 1985, 31, `I`, `Y` para temperatura).
- **HOMER 2.6** se revisó en su código: abre ventanas gráficas y pide marcar los quiebres con
  el ratón y contestar menús, así que requiere un operador entrenado y no se puede repetir por
  guion. Depende además de un paquete de R de 2011 (`cghseg` 0.0.1). Solo serviría para
  contrastar los quiebres mensuales.
- **MASH** no se descargó: el formulario pide un correo electrónico y el programa corre solo
  en Windows.

## 2. Datos y procedimiento

- Entrada: `precipitacion_procesada_1985_2015.csv` y `temperatura_procesada_1985_2015.csv` del
  equipo, y las coordenadas de `data/estaciones.csv`. 11 322 días.
- Precipitación: 103 estaciones, 753 489 datos. Temperatura: 71 estaciones, 559 869 datos.
- Estaciones excluidas por no tener ningún mes completo (Climatol no corre con ellas):
  **M1218** en ambas variables (89 y 50 días de datos) y **M1085** en temperatura (8 días).
- Paso 1, detección mensual: totales (precipitación) o medias (temperatura) mensuales; los meses
  con más de 30 % de faltantes quedan vacíos. Quiebres con SNHT; normalización por razones a la
  media en precipitación (`std = 2`) y por diferencias en temperatura (`std = 1`).
- Paso 2, umbrales por *bootstrap* (`bootstrap.R`): para cada estación se arma la serie de
  anomalías respecto a sus 10 vecinas más cercanas, se remuestrea 999 veces por bloques y se
  toma el percentil 95 del SNHT máximo, con Moving Block Bootstrap y con Stationary Bootstrap.
  El umbral de la red es la mediana entre estaciones (el mayor de los dos esquemas):

  | Variable | Por ventanas de 120 meses | Serie completa | Valor fijo de Climatol |
  |---|---|---|---|
  | Precipitación | 27 | 21 | 25 |
  | Temperatura | 32 | 30 | 25 |

- Paso 3, ajuste diario: los quiebres mensuales se aplican a la serie diaria, que se ajusta y
  se rellena con hasta 4 estaciones de referencia. Duración: 1 h 35 min en precipitación y
  3 min en temperatura.
- Valores extremos: **no se elimina ninguno** (`niqd = c(99, 99)`, `dz.max = c(5, 99)`); solo se
  listan los que se apartan más de 5 desviaciones de lo estimado con las vecinas.

## 3. Resultados

### 3.1 Precipitación (umbrales por bootstrap)

- Series completas para 103 estaciones: 747 880 días observados, 5 609 corregidos y
  412 677 rellenados (35,4 % del total).
- Error estimado del relleno (RMSE diario de Climatol): mediana 7,4 mm; 6,4 mm en las 47
  estaciones con al menos 80 % de datos y 7,7 mm en las 38 con menos de 50 %.
- 11 quiebres en 9 estaciones. Los dos últimos de la tabla aparecen solo con el umbral por
  bootstrap; con el valor fijo 25 son 9 quiebres en 7 estaciones (resultados en
  `resultados/precipitacion_umbral25/`).

| Estación | Quiebre | SNHT | Media anual observada → homogeneizada (mm) |
|---|---|---|---|
| M0001 Inguincho | 1994-04 | 26,1 | 1 230,8 → 1 145,3 |
| M0122 Pilaló | 1990-08 | 44,0 | 1 312,2 → 1 219,4 |
| M0126 Patate | 1999-06 y 2000-07 | 29,0 y 40,1 | 625,9 → 551,2 |
| M0153 Muisne | 1995-02 | 28,8 | 2 119,4 → 1 660,3 |
| M0191 Charles Darwin | 1998-06 | 31,2 | 450,9 → 411,7 |
| M0753 Ciano | 2013-12 | 25,6 | 1 009,1 → 307,3 |
| M1096 Guayaquil U. Estatal | 1997-12 y 1998-05 | 44,6 y 30,0 | 1 266,7 → 1 116,3 |
| M1170 Santa Elena-Universidad | 2003-03 | 21,3 | 202,7 → 166,5 |
| M1207 Nobol | 2002-05 | 21,5 | 926,1 → 1 014,3 |

### 3.2 Temperatura (umbrales por bootstrap)

- Series completas para 71 estaciones: 415 251 días observados, 144 618 corregidos y
  243 993 rellenados (30,4 % del total).
- Error estimado del relleno: mediana 0,95 °C; 0,85 °C en las 34 estaciones con al menos 80 %
  de datos y 1,11 °C en las 20 con menos de 50 %.
- 39 quiebres en 28 estaciones; con el valor fijo 25 eran 62 en 38. Lista en
  `resultados/temperatura/quiebres_mensuales.csv`.
- La media por estación cambia entre −0,8 y +0,7 °C tras el ajuste.

## 4. Problemas encontrados (a resolver con el equipo)

1. **La configuración por defecto borra El Niño.** Con los parámetros de fábrica Climatol
   elimina 197 valores mensuales por atípicos, concentrados en 1987, 1992 y 1997-98. Es lluvia
   real. Por eso esta corrida no elimina valores. Lista en
   `resultados/precipitacion/atipicos_que_borra_la_configuracion_por_defecto.csv`.
2. **Quiebres que parecen El Niño, no cambio de instrumento.** Los de M1096 (diciembre de 1997 y
   mayo de 1998) y M0191 (junio de 1998) delimitan el evento 1997-98. Corregirlos rebaja lluvia
   real. Deben contrastarse con metadatos del INAMHI y, si no hay cambio documentado, descartarse.
3. **Galápagos no tiene estaciones de referencia.** M0191, M0194 y M0221 están a unos 1 000 km
   del continente; su ajuste y su relleno se calculan con estaciones de la costa y no son
   confiables. Conviene tratarlas aparte.
4. **Valores diarios dudosos que siguen en la base.** Muisne (M0153) registra entre febrero y
   marzo de 1992 siete días de 255 a 925 mm, y 250 y 300 mm en diciembre de 1994; M0758 tiene
   530,1 mm (2003-12-14) y M1171 683,2 mm (2014-01-08). El quiebre de Muisne en 1995
   probablemente viene de esos valores.
5. **M0753 Ciano:** la serie homogeneizada queda en el 30 % de la observada porque Climatol
   toma como referencia el último tramo (desde diciembre de 2013). Lo más probable es que el
   tramo anómalo sea ese último y no el anterior.
6. **El relleno diario llovizna.** En los días rellenados llueve 1 mm o más el 46 % de las
   veces (35 % en los observados), solo el 31 % son días secos (53 % en los observados) y el
   percentil 99 baja de 56 a 46 mm. El relleno sirve para totales mensuales y anuales; para
   conteo de días de lluvia o extremos diarios hay que usar solo los datos observados.
7. **Valores dudosos de temperatura.** Muisne (M0153) registra 10,0 °C el 14 de abril de 2013
   (las vecinas dan 26,8 °C) y 17,5 y 17,4 °C el 25 y 26 de abril; M0188, a 3 150 m, tiene ocho
   días con 0,0 °C donde se esperan unos 11 °C; M0160 tiene 16,7 °C el 16 de septiembre de 1996
   contra 24,4 °C esperados. Lista completa (62 valores) en
   `resultados/temperatura/valores_diarios_sospechosos.csv`.
8. **Estaciones con pocos datos.** 38 estaciones tienen menos de 50 % de datos; en cuatro de
   ellas (M0753, M0758, M0770 y M1159) la media anual cambia más de 25 % tras el proceso;
   M1159 Cañaveral, con 10,7 % de datos, casi se duplica. Hay que fijar un mínimo de datos para incluirlas.

## 5. Pendiente

- Decidir con metadatos del INAMHI qué quiebres se aceptan y repetir el ajuste diario solo con
  esos (se edita el archivo de quiebres mensuales, ver sección 7).
- Mínimo de datos por estación y tratamiento de Galápagos.
- El umbral por bootstrap usa una serie de anomalías propia, parecida pero no idéntica a la
  interna de Climatol, y un largo de bloque de n^(1/3) meses (7 para la serie completa).
  Ambas decisiones son revisables por el equipo.
- Contrastar con una segunda herramienta (ACMANT o MASH).
- Mostrar los resultados en la plataforma.

## 6. Archivos

`resultados/precipitacion/` y `resultados/temperatura/` (umbrales por bootstrap):
- `precipitacion_homogeneizada_1985_2015.csv` o `temperatura_homogeneizada_1985_2015.csv`:
  serie diaria completa, una columna por estación.
- `indicadores_1985_2015.csv`: 0 = observado, 1 = rellenado, 2 = corregido.
- `resumen_estaciones.csv`: por estación, datos originales, días rellenados y corregidos,
  quiebres, medias y RMSE.
- `quiebres_mensuales.csv`, `umbrales_bootstrap.csv` (umbral por estación, MBB y SB),
  `valores_diarios_sospechosos.csv` (ninguno eliminado).
- `graficos_deteccion_mensual.pdf`: gráficos de diagnóstico de Climatol.
- Solo precipitación: `valores_mensuales_sospechosos.csv` y
  `atipicos_que_borra_la_configuracion_por_defecto.csv`.

`resultados/precipitacion_umbral25/`: la misma corrida con el umbral fijo 25, para comparar.

## 7. Cómo repetir la corrida

```sh
docker build -t caudales-climatol .
run() { docker run --rm -v "$PWD/work":/work -v "$PWD":/src caudales-climatol Rscript /src/"$@"; }
python3 preparar.py <precipitacion_procesada_1985_2015.csv> ../../data/estaciones.csv work Pcp
python3 preparar.py <temperatura_procesada_1985_2015.csv> ../../data/estaciones.csv work Tmed
run homogeneizar.R Pcp mensual            # primera pasada, genera las series mensuales
run bootstrap.R Pcp-m razon               # umbrales; para temperatura: Tmed-m diferencia
run homogeneizar.R Pcp mensual 27 21      # detección con los umbrales por bootstrap
run homogeneizar.R Pcp diario
run resumen.R Pcp
```

Para temperatura se repite con `Tmed` y los umbrales 32 y 30. Para aceptar o descartar
quiebres se edita `work/<variable>-m_1985-2015_brk.csv` antes del paso diario.
