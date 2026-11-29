<!-- source: /files/documentos/datos/README-base-datos-caudales-1985-2015.md -->
# Base de Datos de Caudales Diarios (1985 – 2015)

Esta carpeta contiene la serie temporal de caudales medios diarios generada y validada por el **INAMHI** (Instituto Nacional de Meteorología e Hidrología) para estaciones hidrométricas de Ecuador.

---

## 1. Características del Dataset

* **Archivo:** `caudales_rellenos.xlsx`
* **Período temporal:** **1 de enero de 1985 al 31 de diciembre de 2015** (exactamente **11,322 días continuos** sin saltos temporales).
* **Número de estaciones:** **69 estaciones hidrométricas** activas (códigos desde `H0011` hasta `H0900`).
* **Variable:** Caudal medio diario en metros cúbicos por segundo (m³/s).

---

## 2. Metodologías de Relleno y Control de Calidad Aplicadas por INAMHI

La base de datos original contiene series completadas y homogeneizadas utilizando las siguientes técnicas hidrológicas y estadísticas:

1. **Hydraccess:** Control de calidad y consistencia hidrométrica (desarrollado por IRD/INAMHI).
2. **Climatol:** Homogeneización y reconstrucción estadística de series de tiempo.
3. **Modelos lluvia-escorrentía GR4J / GR6J:** Simulación y relleno continuo de caudales diarios mediante modelación hidrológica forzada con precipitación y evapotranspiración.
4. **RPA (Razón de Proporcionalidad de Áreas):** Transposición de caudales entre cuencas hidrológicas geomorfológicamente similares.
5. **PDM (Promedio Diario Multianual):** Estimación de regímenes base para períodos secos continuos.

---

## 3. Relación con las Bases Meteorológicas del Proyecto

Esta serie temporal de 1985 a 2015 es la **base de referencia temporal** utilizada para acoplar y sincronizar las bases de datos de precipitación diaria y temperatura diaria del proyecto (`Base de datos precipitacion-temperatura procesada (1985-2015)`).
