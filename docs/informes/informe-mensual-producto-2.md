<!-- rag: exclude -->
# INFORME MENSUAL DE PRODUCTOS ENTREGADOS

> Documento corto (formato administrativo). El detalle técnico está en
> `informe-tecnico-producto-2.md`.
> Campos `[COMPLETAR: ...]` pendientes.

| Campo | Valor |
|-------|-------|
| **NOMBRE DEL PRODUCTO** | Informe técnico de desarrollo de una aplicación web para la visualización de series hidrometeorológicas y resultados de suavizamiento, imputación y regionalización funcional. |
| **CÓDIGO PROYECTO** | PISF-25-03 |
| **NOMBRE DE PROYECTO** | Metodología para la regionalización de caudales en Ecuador basada en el Análisis de Datos Funcionales y la homogeneización de variables hidrometeorológicas |
| **NOMBRE DEL PROFESIONAL** | Kenig Valentín Pico Ponce |
| **PERÍODO** | 01 al 30 de noviembre de 2026 |
| **FECHA DE PRESENTACIÓN** | 30 de noviembre de 2026 |

---

## 1. OBJETIVO

Desarrollar una aplicación web, integrada a la plataforma del proyecto, para la visualización de
las series hidrometeorológicas y de los resultados de suavizamiento, imputación y
regionalización funcional calculados sobre el período común 1985–2015, de modo que el equipo de
investigación pueda consultarlos, contrastarlos y descargarlos.

## 2. ACTIVIDADES REALIZADAS

Durante el período se desarrollaron las siguientes actividades:

1. Incorporación de los **insumos entregados por el equipo de investigación** en noviembre de
   2026: el informe de preprocesamiento de los datos meteorológicos y la descripción de la base
   de caudales diarios, de los que se toma el período común de análisis (1 de enero de 1985 al
   31 de diciembre de 2015, 11 322 días). Ambos documentos se agregaron al repositorio digital y
   al corpus del sistema de consulta.
2. Carga de las **coordenadas y altitudes de 104 estaciones meteorológicas**, extraídas de la
   hoja de resumen del equipo, y creación del nodo *Base meteorológica procesada (1985–2015)*
   en el grafo de conocimiento.
3. Implementación del **suavizamiento** del ciclo anual de cada estación con una base de
   Fourier ajustada por mínimos cuadrados ponderados (1 a 8 armónicos), con R², RMSE,
   coeficientes, amplitud, día del máximo y validación cruzada generalizada.
4. Implementación de la **imputación** de precipitación y temperatura con las estaciones
   vecinas más cercanas, ponderadas por distancia, y con la climatología de la estación como
   respaldo; validación ocultando cerca del 10 % de los días observados; descarga de la serie
   completada en CSV con el origen de cada día.
5. Presentación del **origen de los datos de caudal** (Hydraccess, GR4J, GR6J, RPA y PDM) tal
   como los entregó el INAMHI, sin imputarlos de nuevo.
6. Implementación de la **regionalización funcional** de precipitación, temperatura y caudal
   final con k-medias sobre las curvas normalizadas, número de grupos seleccionable (2 a 8),
   silueta y mapa de Ecuador para las estaciones meteorológicas.
7. Desarrollo de la página **«Análisis funcional»** con las pestañas Suavizamiento,
   Imputación y Regionalización, con gráficos SVG propios.
8. Incorporación al corpus del sistema de consulta de un documento generado con los
   **resultados de regionalización funcional**.
9. Pruebas automatizadas (159 en verde: 111 del backend y 48 del frontend), verificación de
   tipos y medición de tiempos sobre los datos reales; elaboración del informe técnico del
   producto, control de versiones (Git, rama `producto-2`) y publicación en la instancia pública junto con los Productos 1 y 3.

## 3. PRODUCTOS ALCANZADOS

Los productos generados durante el presente período incluyen:

### Producto 2 — Aplicación web para la visualización de series hidrometeorológicas y resultados de suavizamiento, imputación y regionalización funcional

El producto entregado extiende la plataforma web del proyecto con la página «Análisis
funcional» (`/analisis`). La visualización de las series se mantiene en la página «Estaciones»
del Producto 1, ahora con las coordenadas de las estaciones meteorológicas. Los resultados se
calculan con los métodos de la propuesta —datos funcionales, bases de Fourier y agrupamiento
funcional— como una implementación operativa de la plataforma; son preliminares y se
contrastarán con los resultados oficiales del equipo de investigación. La homogeneización con
Climatol y SNHT no forma parte de este producto. El producto se desarrolló y se verificó
localmente y se publicó en la instancia pública (https://100-49-251-85.sslip.io/, página
`/analisis`) junto con los Productos 1 y 3, con el mecanismo de despliegue existente y sin
infraestructura nueva; los cambios están en la rama `producto-2` del repositorio.

**Resultados alcanzados:**

1. Suavizamiento de Fourier por estación: en M0001 INGUINCHO (precipitación, 3 armónicos), R² de
   61,6 % y RMSE de 1,30 mm; en el caudal final de H0011 (4 armónicos), R² de 93,1 % y RMSE de
   11,6 m³/s.
2. Imputación de 104 estaciones de precipitación y 73 de temperatura: 422 647 y 266 576 días de
   estación completados con vecinas, y 1 272 y 11 con la climatología.
3. Validación de la imputación (103 y 71 estaciones): mediana del RMSE de 8,31 mm y correlación
   de 0,51 en precipitación; 0,90 °C y 0,72 en temperatura.
4. Origen del caudal final (50 estaciones): 90,6 % de los días observados (H) y el resto
   completado con PDM, GR6J, GR4J y RPA.
5. Regionalización en dos grupos en las tres variables, con siluetas de 0,565 (precipitación, 91
   estaciones), 0,493 (temperatura, 68) y 0,470 (caudal final, 50).
6. Respuesta de la API inferior a 0,5 s tras el primer cálculo, y producto publicado en la instancia pública.

**Resultados de la regionalización** (número óptimo de grupos por silueta media):

| Variable | Estaciones | Grupos | Silueta | Descripción de los grupos |
|---|---|---|---|---|
| Precipitación | 91 | 2 (51 y 40) | 0,565 | Grupo 1, unimodal, máximo de unas 2,9 veces la media a fines de febrero; grupo 2, bimodal, máximo de unas 1,43 veces la media a inicios de abril y segundo máximo en octubre–noviembre |
| Temperatura | 68 | 2 (46 y 22) | 0,493 | Grupo 1, baja amplitud estacional (−0,59 a +0,33 °C); grupo 2, estacionalidad marcada (−1,28 °C en agosto a +1,51 °C en abril) |
| Caudal final | 50 | 2 (25 y 25) | 0,470 | Grupo 1, máximo tardío y atenuado de unas 1,42 veces la media en junio; grupo 2, pico temprano de unas 2,11 veces la media a fines de marzo |

*Tabla 1. Resultados de la regionalización funcional.*

**Pendientes y limitaciones:** coordenadas y áreas de cuenca de las estaciones hidrológicas
(sin ellas el caudal no se mapea), provincia de las estaciones, resultados oficiales del equipo
y homogeneización (Climatol y SNHT) para contrastar, bases B-spline (solo se implementaron
bases de Fourier) y repetición de la evaluación del sistema de consulta sobre el corpus
ampliado (9 documentos y 212 fragmentos). La precipitación diaria imputada tiene una destreza
moderada y debe usarse con cautela, preferentemente a escala mensual.

### Evidencias

![Suavizamiento de la precipitación de M0001 INGUINCHO con 3 armónicos: ciclo anual, curva de Fourier, coeficientes y validación cruzada generalizada.](../capturas/producto-2/suavizamiento.png)

![Imputación de precipitación por estación: porcentaje observado, días imputados con vecinas y métricas de validación (RMSE, MAE y correlación).](../capturas/producto-2/imputacion.png)

![Regionalización de la precipitación en dos grupos: mapa de Ecuador, regímenes por grupo y silueta según el número de grupos.](../capturas/producto-2/regionalizacion-precipitacion.png)

## 4. REFERENCIAS

- Escuela Politécnica Nacional. (2025). *Postulación del proyecto: Metodología para la
  regionalización de caudales en Ecuador basada en el Análisis de Datos Funcionales y la
  homogeneización de variables hidrometeorológicas*. Vicerrectorado de Investigación,
  Innovación y Vinculación.
- Ramsay, J. O., y Silverman, B. W. (2005). *Functional Data Analysis* (2.ª ed.). Springer.
- Equipo de investigación PISF-25-03. (2026). *Informe de preprocesamiento de datos
  meteorológicos (1985–2015)* y *Base de datos de caudales diarios (1985–2015)*. Documentos
  recibidos en noviembre de 2026. Escuela Politécnica Nacional.
- Pico Ponce, K. V. (2026). *Informe técnico de desarrollo de una aplicación web para la
  visualización de series hidrometeorológicas y resultados de suavizamiento, imputación y
  regionalización funcional* (Producto 2, PISF-25-03). Escuela Politécnica Nacional.

## 5. CONCLUSIONES

El análisis desarrollado a partir del informe permite concluir lo siguiente:

- La plataforma del proyecto incorpora ahora la visualización de los resultados de
  suavizamiento, imputación y regionalización funcional del período 1985–2015, sobre las
  mismas series y el mismo control de calidad de los productos anteriores y sin infraestructura
  nueva.
- El suavizamiento con una base de Fourier describe cada estación con pocos coeficientes
  interpretables, y la imputación con vecinas completa los vacíos con un error validado que
  es moderado en precipitación diaria y bajo en temperatura.
- La regionalización separa las estaciones en dos regímenes en las tres variables, con un mapa
  para las estaciones meteorológicas; el caudal se agrupa pero no se mapea hasta contar con las
  coordenadas de sus estaciones.
- Los resultados son preliminares y operativos: servirán para contrastarse con el análisis
  oficial del equipo de investigación, y el producto está publicado en la instancia pública.

En conjunto, este producto incorpora a la plataforma del proyecto una **capa de análisis
funcional** que permite ver, para cada estación y para la red, el comportamiento anual de las
variables hidrometeorológicas, sus vacíos completados y los grupos de estaciones con régimen
similar.

## 6. ACEPTACIÓN

Firma Kenig Valentín Pico Ponce en calidad de Servidor Público 3 (denominación del profesional
descrito en el contrato) del Proyecto PISF-25-03 y la directora del Proyecto Adriana Uquillas
Andrade, en calidad de directora del Proyecto PISF-25-03, para constancia de la recepción de
este producto y su aprobación a entera satisfacción.

| Elaborado por: | Aprobado por: |
|----------------|---------------|
| [COMPLETAR: firma electrónica] | |
| **Nombre:** Kenig Valentín Pico Ponce | **Nombre:** Adriana Uquillas Andrade |
| Servidor Público 3 | Directora del Proyecto PISF-25-03 |
