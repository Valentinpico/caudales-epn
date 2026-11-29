<!-- rag: exclude -->
# Aplicación Web para la Visualización de Series Hidrometeorológicas y Resultados de Suavizamiento, Imputación y Regionalización Funcional

**Metodología para la regionalización de caudales en Ecuador basada en el Análisis de Datos Funcionales y la homogeneización de variables hidrometeorológicas**

> Informe técnico — Producto 2 (PISF-25-03). Informe técnico de desarrollo de una aplicación
> web para la visualización de series hidrometeorológicas y resultados de suavizamiento,
> imputación y regionalización funcional.

| | |
|---|---|
| **Código del proyecto** | PISF-25-03 |
| **Directora del proyecto** | Adriana Uquillas Andrade |
| **Codirector del proyecto** | Miguel Alfonso Flores Sánchez |
| **Servidor Público 3** | Kenig Valentín Pico Ponce |
| **Unidad** | Escuela Politécnica Nacional, Departamento de Matemática |
| **Período** | 01 al 30 de noviembre de 2026 |
| **Fecha de entrega** | 30 de noviembre de 2026 |

---

## Tabla de contenido

1. Introducción
2. Objetivos
3. Metodología e implementación
4. Resultados
5. Evaluación de los resultados
6. Limitaciones y trabajo futuro
7. Conclusiones
8. Bibliografía
9. Anexos

---

## 1. Introducción

El presente informe describe el desarrollo de la **aplicación web para la visualización de
series hidrometeorológicas y de los resultados de suavizamiento, imputación y regionalización
funcional** del proyecto *Metodología para la regionalización de caudales en Ecuador basada en
el Análisis de Datos Funcionales y la homogeneización de variables hidrometeorológicas*
(PISF-25-03). El producto extiende la misma plataforma que los Productos 1 y 3: una API .NET 9
con Entity Framework Core y PostgreSQL 16, una interfaz React 18 con TypeScript, Vite y
Tailwind, gráficos dibujados a mano en SVG —sin biblioteca de gráficos— y Docker Compose como
forma de ejecución.

El Producto 1 dejó cargadas y verificadas las series diarias de precipitación, temperatura y
caudal, con su control de calidad, el repositorio digital y el grafo de conocimiento. Las series
se podían consultar estación por estación, pero el proyecto necesita dar un paso más: tratar
cada serie anual como una **curva** (el enfoque del Análisis de Datos Funcionales), completar
sus vacíos y agrupar las estaciones de comportamiento hidrometeorológico similar. El sistema de
consulta de la documentación del proyecto (Producto 3) comparte la plataforma, y los resultados
de suavizamiento, imputación y regionalización funcional se incorporan a su corpus.

El Producto 2 entrega esos tres resultados dentro de la plataforma, con su visualización:

1. **Suavizamiento.** Ajuste de una base de Fourier al ciclo anual de cada estación, con sus
   métricas de ajuste, sus coeficientes y la comparación del número de armónicos.
2. **Imputación.** Completado de los días sin dato de precipitación y temperatura con las
   estaciones vecinas y la climatología, con validación por ocultamiento de datos observados y
   descarga de la serie completada. El caudal no se imputa de nuevo: el INAMHI lo entregó ya
   completado, y la plataforma muestra el origen de cada día.
3. **Regionalización.** Agrupamiento de las estaciones por la forma de su ciclo anual
   suavizado, con selección del número de grupos y un mapa de Ecuador para las estaciones
   meteorológicas.

Tres decisiones atraviesan el producto:

1. **El período de análisis lo fija el equipo de investigación.** Se trabaja con el período
   común **1985-01-01 a 2015-12-31** (11 322 días), definido en los insumos que el equipo
   entregó en noviembre de 2026 (sección 3.2). Las observaciones marcadas como sospechosas por
   el control de calidad del Producto 1 se excluyen de todos los cálculos.
2. **Los resultados son una implementación operativa y preliminar.** La plataforma calcula
   los resultados con los métodos de la propuesta —datos funcionales, bases de Fourier,
   agrupamiento funcional—, pero no sustituye al análisis oficial del equipo. La
   homogeneización con Climatol y SNHT y los umbrales por *bootstrap* (objetivo específico 2)
   no forman parte de este producto, y los resultados se contrastarán con los oficiales cuando
   estos estén disponibles (sección 6).
3. **Sin infraestructura nueva.** Los cálculos se ejecutan en la propia API y se guardan en
   memoria; no hay servicios ni tablas adicionales.

## 2. Objetivos

### 2.1. Objetivo general

Desarrollar una aplicación web para la visualización de series hidrometeorológicas y de los
resultados de suavizamiento, imputación y regionalización funcional del proyecto PISF-25-03,
calculados sobre el período común 1985–2015 y accesibles desde la plataforma del proyecto.

### 2.2. Objetivos específicos

1. Mantener la visualización de las series diarias y mensuales de las estaciones de
   precipitación, temperatura y caudal, y enriquecerla con las coordenadas y la altitud de las
   estaciones meteorológicas.
2. Suavizar el ciclo anual de cada estación con una base de Fourier, y mostrar su ajuste,
   coeficientes y la comparación entre números de armónicos mediante validación cruzada
   generalizada.
3. Imputar los vacíos de precipitación y temperatura con estaciones vecinas ponderadas por
   distancia, validar el método ocultando datos observados y permitir la descarga de la serie
   completada con el origen de cada día.
4. Mostrar el origen de cada dato de caudal entregado por el INAMHI sin imputarlo de nuevo.
5. Regionalizar las estaciones por la forma de su ciclo anual mediante agrupamiento
   funcional, con número de grupos seleccionable, silueta por número de grupos y mapa.
6. Incorporar al repositorio digital, al grafo de conocimiento y al corpus del sistema de
   consulta los insumos y resultados que se derivan de este producto.
7. Respaldar el producto con pruebas automatizadas y con una corrida sobre los datos reales
   que registre sus tiempos de respuesta.

## 3. Metodología e implementación

### 3.1 Arquitectura y alcance

El análisis funcional se integró **dentro de la misma plataforma**, siguiendo la separación en
capas de los productos anteriores: los *endpoints* validan la petición y delegan; el servicio
de aplicación concentra la lógica; las rutinas numéricas son funciones puras sin acceso a
datos. La Tabla 1 resume lo que añade el producto.

| Componente | Rol | Ubicación |
|---|---|---|
| Rutinas numéricas | Ajuste de Fourier por mínimos cuadrados ponderados, k-medias, silueta y distancia entre estaciones | `backend/Application/Functional/FunctionalMath.cs` |
| Servicio de análisis funcional | Climatologías, suavizamiento, imputación, validación, regionalización y caché de resultados | `backend/Application/Functional/FunctionalService.cs` |
| Rutas de la API | Grupo `/api/functional` | `backend/Api/Endpoints.cs` |
| Interfaz «Análisis funcional» | Página `/analisis/:tab?` con las pestañas Suavizamiento, Imputación y Regionalización | `frontend/src/features/functional` |
| Coordenadas de estaciones | Latitud, longitud y altitud de 104 estaciones meteorológicas | `data/estaciones.csv` |
| Insumos del equipo | Dos documentos descriptivos de los datos, en el repositorio y en el corpus | `docs/corpus`, `data/documentos/datos` |
| Pruebas | Pruebas del análisis funcional | `backend/tests/FunctionalTests.cs`, `frontend/src/features/functional/functional.test.ts` |

*Tabla 1. Componentes añadidos a la plataforma.*

Los resultados dependen únicamente de datos que no cambian después de la carga inicial, por lo
que cada cálculo se guarda en la caché en memoria de la API sin vencimiento. La primera
consulta de una variable calcula; las siguientes responden de inmediato (sección 5).

El flujo general del análisis es el siguiente:

```
Observaciones diarias 1985-01-01 .. 2015-12-31 (sin las sospechosas)
   ↓
Climatología por estación: media y conteo por día del año (365 días)
   ↓
Ajuste de Fourier de 3 armónicos por estación
   ↓
Suavizamiento: 1 a 8 armónicos; R², RMSE y GCV
Imputación: vecinas y curva propia; validación por ocultamiento
Regionalización: curvas normalizadas, k-medias, k = 2..8, silueta y mapa
```

### 3.2 Datos de entrada y período de análisis

El análisis parte de los datos ya cargados por el Producto 1 y de dos insumos que el equipo de
investigación entregó en noviembre de 2026, incorporados a la carpeta `docs/corpus`:

- **Informe de preprocesamiento de datos meteorológicos (1985–2015).** Describe la limpieza
  del archivo nacional del INAMHI (106 estaciones únicas, corrección de un mes inexistente, de
  un valor de 999,9 mm por falla de sensor y de los días que no existen en el calendario) y
  justifica el período: entre 1985 y 2015 operaron entre 78 y 96 estaciones continuas, cumple
  los 30 años mínimos que pide la Organización Meteorológica Mundial y coincide con las fechas
  de la base de caudales. En esos 31 años hay **104 estaciones de precipitación y 73 de
  temperatura**.
- **Base de datos de caudales diarios (1985–2015).** Describe el libro de caudales del INAMHI,
  de **11 322 días continuos**, y las técnicas con que el instituto lo completó: Hydraccess,
  Climatol, los modelos lluvia-escorrentía GR4J y GR6J, la razón de proporcionalidad de áreas
  (RPA) y el promedio diario multianual (PDM).

De estos insumos se desprenden tres decisiones del producto. Primero, el **período común** de
todos los cálculos es 1985-01-01 a 2015-12-31, de modo que precipitación, temperatura y caudal
se comparan sin desfases. Segundo, el **caudal no se imputa de nuevo**: ya viene completado y
con una bandera de origen por día. Tercero, las **coordenadas y altitudes** de las estaciones
meteorológicas se extrajeron de la hoja de resumen del equipo (`resumen_procesado_1985_2015.xlsx`)
a `data/estaciones.csv` (104 estaciones), que la API aplica al cargar. La provincia de cada
estación no está en ese resumen y queda pendiente (sección 6).

La hoja de caudal final que la plataforma cargó contiene **50 estaciones hidrológicas**, aunque
el documento del equipo menciona 69; este informe reporta lo cargado. Esas estaciones no
tienen coordenadas todavía.

### 3.3 Visualización de las series

La visualización de las series es la página `/estaciones` del Producto 1 (lista de estaciones
por variable con su período y completitud, serie diaria o mensual, completitud mes a mes,
hallazgos de calidad y descarga en CSV), que este producto complementa sin reemplazar. Las
coordenadas y altitudes quedan en el catálogo de estaciones y alimentan el mapa de la
regionalización y la búsqueda de vecinas de la imputación. La página «Análisis funcional»
añade las vistas de los resultados, con el mismo estilo de gráficos SVG hechos a mano y lectura
de valores al pasar el cursor.

### 3.4 Suavizamiento con base de Fourier

**Climatología.** Para cada estación y variable se calcula la media de los valores
observados en cada día del año, y cuántas observaciones respaldan cada media. El 29 de febrero
se pliega sobre el 28 de febrero, de modo que el año tiene siempre 365 puntos.

**Ajuste.** A la curva de 365 medias se ajusta, por **mínimos cuadrados ponderados**, la serie
de Fourier

> y(d) = a₀ + Σₖ [ aₖ cos(2π k d / 365) + bₖ sen(2π k d / 365) ],  k = 1 … K

con peso igual al número de observaciones de cada día: un día respaldado por 31 años pesa más
que uno respaldado por tres. El número de armónicos K se elige entre **1 y 8** (por omisión
3). Las rutinas se resuelven por eliminación gaussiana con pivote parcial y una regularización
mínima que evita sistemas singulares cuando hay menos días con dato que parámetros.

**Métricas.** El servicio entrega, por estación: el número de observaciones, la media de la
curva, el coeficiente de determinación R² ponderado, el error cuadrático medio (RMSE) ponderado
en las unidades de la variable, y para cada armónico su coeficiente (aₖ, bₖ), su **amplitud**
y el **día del año del máximo** de ese armónico.

**Elección del número de armónicos.** Para comparar K = 1 … 8 se calcula la **validación
cruzada generalizada** (GCV), definida como n·SSE / (n − p)², con SSE el error cuadrático
sobre las medias diarias, n el número de días con dato y p = 2K + 1 el número de parámetros.
Penaliza el ajuste excesivo: el menor valor indica el equilibrio entre detalle y
sobreajuste. La interfaz muestra la comparación y marca el mínimo.

### 3.5 Imputación de precipitación y temperatura

La imputación completa cada día sin dato de una estación a partir de sus **vecinas** y, si no
hay ninguna con dato ese día, de su **propia climatología**. El procedimiento es el siguiente:

1. **Candidatas.** Las 10 estaciones más cercanas (distancia de círculo máximo, fórmula de
   *haversine*) con coordenadas y con datos de la misma variable.
2. **Vecinas del día.** Entre las candidatas, hasta **5** con dato ese día, ponderadas por el
   inverso del cuadrado de la distancia (1/d², con un mínimo de 1 km).
3. **Estimación funcional.** Para la **temperatura**, aditiva sobre anomalías: la curva de
   Fourier de la estación más el promedio ponderado de las anomalías de las vecinas respecto
   de sus propias curvas. Para la **precipitación**, multiplicativa: la curva de la estación
   por el promedio ponderado de las razones entre el valor de cada vecina y su curva (razón
   normal sobre la curva de Fourier), con un piso de 0,1 en el denominador y sin valores
   negativos.
4. **Respaldo.** Si ninguna vecina tiene dato, se usa el valor de la curva de Fourier de la
   propia estación. Cada día queda marcado con su **origen**: observado, vecinas o climatología.

Los valores imputados se redondean a un decimal. Las curvas de las estaciones usan siempre 3
armónicos.

**Validación por ocultamiento.** Para medir el error del método se oculta cerca del 10 % de los
días observados de cada estación (aquellos cuyo número de día cae en una clase fija módulo
10), se vuelve a ajustar la curva de la estación sin ellos y se predicen a partir de las
vecinas. Se reportan el número de días validados, el RMSE, el error absoluto medio (MAE), el
sesgo (predicho menos observado) y la correlación. Una estación se valida solo si se pueden
predecir al menos 30 de los días ocultos.

**Descarga.** La serie completada de cada estación se descarga en CSV con las columnas
`codigo`, `fecha`, `valor` y `origen`, de modo que el origen de cada día queda documentado.

**Caudal.** El caudal final no se imputa: la pestaña de caudal muestra, por estación, la
proporción de días de cada bandera de origen que entregó el INAMHI —H (Hydraccess), GR4J,
GR6J, RPA y PDM—.

### 3.6 Regionalización funcional

**Estaciones elegibles.** Entran a la regionalización las estaciones con al menos **1 826 días
observados** en el período y con **cobertura de los 365 días del año**, de modo que su curva
climatológica no tenga huecos. Se excluyen además las de media nula en precipitación y caudal.

**Curvas normalizadas.** Se normaliza la curva de Fourier de 3 armónicos de cada estación a
su régimen: en precipitación y caudal se divide entre la media de la curva (proporción de la
media, de modo que 1 es el promedio anual); en temperatura se resta la media (anomalía en °C).
Así se comparan **formas** y no magnitudes: una estación lluviosa y una seca con el mismo ciclo
quedan juntas.

**Agrupamiento.** Se agrupan las curvas, vistas como vectores de 365 puntos, con **k-medias**:
inicialización k-means++, 10 reinicios (se conserva el de menor inercia), hasta 100 iteraciones
y semilla fija, de modo que el resultado es reproducible. Se evalúa cada k de 2 a 8 con la
**silueta media** (distancia euclidiana); por omisión se presenta el k de mayor silueta y la
interfaz permite elegir cualquier otro. Los grupos se numeran por tamaño decreciente.

**Mapa.** Para las estaciones meteorológicas, la interfaz dibuja un mapa de Ecuador en SVG
a partir del contorno de Natural Earth (dominio público), con inserto para Galápagos. Las
estaciones hidrológicas no se mapean porque todavía no tienen coordenadas.

### 3.7 Interfaz

La página **«Análisis funcional»** (`/analisis`, cargada bajo demanda) está en el menú
principal, entre «Calidad de datos» y «Repositorio», y tiene tres pestañas con dirección
propia (`/analisis/suavizamiento`, `/analisis/imputacion`, `/analisis/regionalizacion`).
*Suavizamiento* ofrece el selector de variable, la lista de estaciones, el control de
armónicos, las métricas, el ciclo anual, los coeficientes y el gráfico de GCV. *Imputación*
ofrece, para precipitación y temperatura, la tabla de estaciones y el detalle de cada una
(serie mensual completada, validación, vecinas y descarga en CSV) y, para caudal, las barras
de origen. *Regionalización* ofrece el selector de variable y de número de grupos (óptimo o 2
a 8), el mapa, las curvas de régimen, la silueta por número de grupos y la pertenencia de las
estaciones. La sección 4 las muestra en funcionamiento.

### 3.8 Integración con el repositorio, el grafo y el sistema de consulta

- **Repositorio digital.** Los dos documentos del equipo se registran en el repositorio como
  documentos de la categoría «datos». El *seeder* inserta ahora los documentos semilla por su
  ruta de archivo, de modo que los nuevos también llegan a bases de datos que ya tenían
  información.
- **Grafo de conocimiento.** Se añade el nodo de conjunto de datos *Base meteorológica
  procesada (1985–2015)*, relacionado con las variables precipitación y temperatura (*mide*) y
  con la actividad A1.2 (*insumo de*).
- **Sistema de consulta del Producto 3.** El corpus gana, además de los dos documentos del
  equipo (se indexan como Markdown de `docs/corpus`), un documento generado a partir de los
  resultados, **«Resultados de regionalización funcional»**: describe el método y, por cada
  variable, el número de grupos, la silueta media y las estaciones de cada grupo. Se genera con
  el mismo servicio que alimenta la interfaz. Con estas incorporaciones el índice
  contiene 9 documentos y 212 fragmentos; la evaluación del Producto 3 se ejecutó sobre 195
  fragmentos y no se repitió (sección 6).

### 3.9 Pruebas

Las pruebas no dependen de red ni de servicios externos; los casos de análisis crean una base
en memoria con series sintéticas de resultado conocido. Al cierre de este informe:

| Suite | Total | Nuevas del Producto 2 | Comando |
|---|---|---|---|
| Backend (xUnit) | **111** | 5 | `dotnet test backend/tests/CaudalesPlatform.Tests.csproj` |
| Frontend (Vitest) | **48** | 6 | `cd frontend && npx vitest run` |
| Tipos (TypeScript) | sin errores | n. a. | `cd frontend && npx tsc --noEmit` |

*Tabla 2. Suites de prueba al cierre del Producto 2 (todas en verde).*

Se prueba que el ajuste de Fourier recupere una señal de dos armónicos conocida aun con días
sin dato; que k-medias separe dos familias de curvas de forma determinista; que un bloque sin
dato se rellene desde una vecina dos grados más cálida con anomalía aditiva; que la
regionalización devuelva el número de grupos pedido y asigne grupo a toda estación elegible;
que el suavizamiento reporte coeficientes y responda 404 sin datos; y, en la interfaz, los
rótulos del eje anual, la correspondencia entre día del año y mes, la proyección de
coordenadas, la detección de Galápagos y las proporciones de origen del caudal.

### 3.10 Verificación y despliegue

El producto se desarrolló y se verificó primero **de forma local** sobre los datos reales
(28 de noviembre de 2026), con los contenedores de Docker Compose de los productos anteriores y
sin variables de entorno nuevas; las capturas de la sección 4 provienen de esa ejecución.
Después se publicó en la instancia pública (https://100-49-251-85.sslip.io/, página
`/analisis`) junto con los Productos 1 y 3, con el mecanismo de despliegue existente y sin
infraestructura nueva. Los cambios están en la rama `producto-2` del repositorio. En la
instancia pública, las rutas de `/api/functional` entregan los mismos resultados que la
ejecución local (por ejemplo, regionalización de precipitación con k = 2, silueta 0,565, grupos
de 51 y 40 estaciones, sobre 91 estaciones con coordenadas), y el repositorio digital lista los
4 documentos. El índice del sistema de consulta se recalculó al arrancar la API, porque cambió
la huella del corpus.

### 3.11 Proceso de desarrollo

Se trabajó en la rama `producto-2`, a partir de `producto-3`, con *commits* según
*Conventional Commits*. Los cálculos se ejecutaron contra los datos reales desde el inicio, de
modo que las cifras de la sección 4 se leen de la API y no de ejemplos, y las funciones
numéricas se mantuvieron puras y verificables de forma aislada.

## 4. Resultados

El resultado del producto es la página **«Análisis funcional»** del menú principal de la
plataforma, con las tres pestañas descritas, y el enriquecimiento de la página «Estaciones»
con las coordenadas y altitudes de las estaciones meteorológicas.

### 4.1 Visualización de las series

La página «Estaciones» conserva el comportamiento del Producto 1 y ahora incluye el enlace
«Análisis funcional» en el menú. Lista las 106 estaciones con precipitación, con su período de
registro y la barra de completitud; al elegir una estación se muestran su serie, la completitud
mes a mes, los hallazgos de calidad y la descarga en CSV.

![Página de estaciones con el selector de variable (precipitación, temperatura, caudal), el buscador por código o nombre y la lista de estaciones con su período de registro y la barra de completitud; el menú incluye la nueva opción «Análisis funcional».](../capturas/producto-2/estaciones.png)

*Figura 1. Página de estaciones, con el acceso al análisis funcional en el menú.*

### 4.2 Suavizamiento

Para la estación **M0001 INGUINCHO** (precipitación, 3 armónicos), con 11 286 observaciones y
una media de 3,37 mm/día, la curva de Fourier explica el 61,6 % de la variabilidad de las medias
diarias (R²) con un RMSE de 1,30 mm. El primer armónico, el de mayor amplitud (1,87 mm), tiene su
máximo hacia el día 44 (febrero); el segundo, de amplitud 1,4 mm, hacia el día 114 (abril). La
curva reproduce un régimen con máximo en el primer semestre, época seca en julio y agosto y un
segundo máximo, más débil, en noviembre.

![Pestaña de suavizamiento de la estación M0001 INGUINCHO: R² de 61,6 %, RMSE de 1,3 mm, media de 3,37 mm y 11 286 observaciones; ciclo anual con las medias observadas por día del año y la curva de Fourier de 3 armónicos; tabla de coeficientes con amplitud y día del máximo, y gráfico de GCV de 1 a 8 armónicos con el mínimo marcado en 4.](../capturas/producto-2/suavizamiento.png)

*Figura 2. Suavizamiento de la precipitación de M0001 INGUINCHO con 3 armónicos.*

La validación cruzada generalizada de esta estación, de 1 a 8 armónicos, es 2,68; 1,74; 1,75;
1,72; 1,74; 1,76; 1,73 y 1,73: la mejora decisiva ocurre al pasar de 1 a 2 armónicos y el mínimo
(1,72) se alcanza con 4, pero entre 2 y 8 las diferencias son marginales, por lo que 3 armónicos
son un compromiso razonable entre detalle y suavidad.

En el caudal final de la estación **H0011** el ciclo anual es mucho más regular. Con 3
armónicos se obtiene un R² de 92,8 % y un RMSE de 11,92 m³/s sobre una media de 162,13 m³/s
(11 322 observaciones); con 4 armónicos, 93,1 % y 11,6 m³/s. La curva muestra un máximo
prolongado entre marzo y mayo y un mínimo en septiembre, en torno a 95 m³/s. En esta estación
el GCV desciende de forma sostenida y su mínimo está en 8 armónicos, lo que ilustra que el
número adecuado depende de la estación.

![Pestaña de suavizamiento con la variable Caudal final, estación H0011: R² de 92,8 %, RMSE de 11,92 m³/s, media de 162,13 m³/s y 11 322 observaciones; ciclo anual con un máximo de marzo a mayo y un mínimo en septiembre, coeficientes y GCV con el mínimo en 8 armónicos.](../capturas/producto-2/suavizamiento-caudal.png)

*Figura 3. Suavizamiento del caudal final de H0011 con 3 armónicos.*

### 4.3 Imputación

La Tabla 3 resume la imputación de las dos variables meteorológicas sobre el período
1985–2015.

| Indicador | Precipitación | Temperatura |
|---|---|---|
| Estaciones con datos en el período | 104 | 73 |
| Estaciones validadas | 103 | 71 |
| Mediana del porcentaje observado | 74,1 % | 79,7 % |
| Días de estación imputados con vecinas | 422 647 | 266 576 |
| Días de estación imputados con climatología | 1 272 | 11 |
| Mediana del RMSE | 8,31 mm | 0,90 °C |
| Mediana del MAE | 3,28 mm | 0,72 °C |
| Mediana de la correlación | 0,51 | 0,72 |

*Tabla 3. Resumen de la imputación de precipitación y temperatura.*

Casi todos los vacíos se completan con vecinas; el respaldo con la climatología propia es
excepcional. La temperatura se reconstruye con más fidelidad que la precipitación, como es de
esperar de una variable espacialmente más suave.

![Pestaña de imputación para precipitación: tabla de estaciones con el porcentaje observado, los días imputados con vecinas y con climatología, y el RMSE, MAE y correlación de la validación de cada una.](../capturas/producto-2/imputacion.png)

*Figura 4. Resumen de imputación de precipitación por estación.*

Al elegir una estación se abre su detalle. En **M0029 BAÑOS**, 10 209 de los 11 322 días del
período son observados (90,2 %) y 1 113 se imputaron con vecinas. La validación sobre 1 022
días ocultos arroja un RMSE de 7,71 mm, un MAE de 3,29 mm, un sesgo de −0,35 mm y una
correlación de 0,55. Las vecinas más cercanas son PATATE (13,6 km) y QUEROCHACA(UTA) (21 km).
La serie mensual completada distingue la parte observada de cada mes de la imputada.

![Detalle de la estación M0029 BAÑOS: 11 322 días del período, 10 209 observados (90,2 %), 1 113 imputados con vecinas y ninguno con climatología; serie mensual completada con la parte imputada destacada; validación con n = 1 022, RMSE 7,71, MAE 3,29, sesgo −0,35 y correlación 0,55; y las diez estaciones vecinas con su distancia.](../capturas/producto-2/imputacion-estacion.png)

*Figura 5. Detalle de la imputación de precipitación en M0029 BAÑOS, con validación y vecinas.*

**Caudal.** Como el INAMHI entregó el caudal completado, la pestaña muestra su origen. Entre las
estaciones de la hoja de caudal final, la distribución de las banderas es la de la Tabla 4.

| Origen | Significado | Días de estación | Proporción |
|---|---|---|---|
| H | Observado (Hydraccess) | 492 964 | 90,6 % |
| PDM | Promedio diario multianual | 19 627 | 3,6 % |
| GR6J | Modelo lluvia-escorrentía GR6J | 16 433 | 3,0 % |
| GR4J | Modelo lluvia-escorrentía GR4J | 8 016 | 1,5 % |
| RPA | Razón de proporcionalidad de áreas | 6 946 | 1,3 % |
| **Total** | 50 estaciones | **543 986** | 100 % |

*Tabla 4. Origen de los días del caudal final.*

Las estaciones no tienen todas el período completo: la que menos registros tiene aporta 6 645
días, y por eso el total es menor que el producto de 50 estaciones por 11 322 días.

![Pestaña de imputación con la variable Caudal: una barra por estación hidrológica con la proporción de días de cada origen (H, GR4J, GR6J, RPA, PDM y sin dato) y la leyenda correspondiente.](../capturas/producto-2/imputacion-caudal.png)

*Figura 6. Origen de los datos de caudal final por estación.*

### 4.4 Regionalización

La Tabla 5 resume la regionalización de cada variable con el número óptimo de grupos, es decir,
el de mayor silueta media.

| Variable | Estaciones elegibles | k óptimo | Silueta media | Tamaño de los grupos |
|---|---|---|---|---|
| Precipitación | 91 (de 104) | 2 | 0,565 | 51 y 40 |
| Temperatura | 68 (de 73) | 2 | 0,493 | 46 y 22 |
| Caudal final | 50 | 2 | 0,470 | 25 y 25 |

*Tabla 5. Regionalización con el número óptimo de grupos.*

**Precipitación.** El **grupo 1** (51 estaciones) tiene un régimen unimodal: su máximo, de
aproximadamente 2,9 veces la media, ocurre a fines de febrero y su mínimo, de unas 0,07 veces la
media, a fines de julio. Corresponde a estaciones de la costa y de la vertiente occidental. El
**grupo 2** (40 estaciones) es bimodal: un máximo de unas 1,43 veces la media a inicios de
abril, un segundo máximo en octubre–noviembre y un mínimo de unas 0,54 veces la media hacia
mediados de agosto. Agrupa estaciones interandinas y de la Amazonía.

![Pestaña de regionalización de precipitación: mapa de Ecuador con las estaciones coloreadas por grupo, curvas de régimen de los dos grupos como proporción de la media, silueta de 2 a 8 grupos con el mínimo de grupos destacado y lista de estaciones de cada grupo (51 y 40).](../capturas/producto-2/regionalizacion-precipitacion.png)

*Figura 7. Regionalización de la precipitación: dos grupos óptimos.*

**Temperatura.** El **grupo 1** (46 estaciones) tiene una amplitud estacional baja, con
anomalías entre −0,59 °C y +0,33 °C. El **grupo 2** (22 estaciones) tiene una estacionalidad
marcada: de −1,28 °C en agosto a +1,51 °C en abril.

![Pestaña de regionalización de temperatura: mapa de estaciones por grupo, anomalías respecto de la media de los dos grupos, silueta por número de grupos y pertenencia de las estaciones (46 y 22).](../capturas/producto-2/regionalizacion-temperatura.png)

*Figura 8. Regionalización de la temperatura: dos grupos óptimos.*

**Caudal final.** El **grupo 1** (25 estaciones) presenta un máximo tardío y atenuado, de
aproximadamente 1,42 veces la media, en junio. El **grupo 2** (25 estaciones) tiene un pico
temprano, de unas 2,11 veces la media a fines de marzo, y un caudal bajo de unas 0,43 veces la
media en septiembre. La interfaz no dibuja mapa para esta variable, porque las estaciones
hidrológicas no tienen coordenadas; muestra un aviso en su lugar, y el agrupamiento, los
regímenes y la pertenencia se presentan igual.

![Pestaña de regionalización de caudal final: aviso de que las coordenadas de las estaciones hidrológicas están pendientes y no hay mapa, curvas de régimen de los dos grupos como proporción de la media, silueta por número de grupos y estaciones de cada grupo (25 y 25).](../capturas/producto-2/regionalizacion-caudal.png)

*Figura 9. Regionalización del caudal final: dos grupos óptimos, sin mapa.*

## 5. Evaluación de los resultados

**Validación de la imputación.** La validación por ocultamiento mide el error en días que
realmente se observaron. En precipitación, la mediana del RMSE entre estaciones es 8,31 mm y la
del MAE 3,28 mm, con una correlación mediana de 0,51: el método reproduce moderadamente los
valores diarios, algo habitual en precipitación diaria, de gran variabilidad espacial. En
temperatura el desempeño es mucho mejor: RMSE 0,90 °C, MAE 0,72 °C y correlación 0,72. Por ello
conviene usar la precipitación imputada principalmente a escala mensual o superior, donde los
errores diarios se compensan en parte, y tener presente el origen de cada día, que la
descarga conserva.

**Selección del número de grupos.** La Tabla 6 reúne la silueta media por número de grupos.

| k | Precipitación | Temperatura | Caudal final |
|---|---|---|---|
| 2 | **0,565** | **0,493** | **0,470** |
| 3 | 0,447 | 0,373 | 0,443 |
| 4 | 0,423 | 0,462 | 0,363 |
| 5 | 0,409 | 0,397 | 0,371 |
| 6 | 0,416 | 0,384 | 0,344 |
| 7 | 0,369 | 0,303 | 0,343 |
| 8 | 0,343 | 0,316 | 0,367 |

*Tabla 6. Silueta media por número de grupos (en negrita, el máximo).*

El máximo está siempre en k = 2, con valores moderados (0,47 a 0,57), lo que indica que la
estructura principal de los datos es una división en dos regímenes y que dentro de ellos los
grupos se difuminan. En temperatura, k = 4 (0,462) queda cerca de k = 2 y puede ser una
partición alternativa a explorar; en caudal, k = 3 (0,443) está también próximo. La interfaz
permite elegir esos valores de k y muestra la silueta de cada uno.

**Tiempos de respuesta y reproducibilidad.** Sobre los datos reales, una vez calculado el
resultado, todas las rutas de `/api/functional` responden en menos de 0,5 s, porque se guardan
en memoria; solo la primera consulta de cada variable calcula. En la instancia pública, la
primera consulta tardó 0,4 s en la regionalización, 0,4 s en el suavizamiento, 1,0 s en los
orígenes del caudal y 3,2 s en el resumen de imputación de temperatura. El agrupamiento usa
semilla fija: la misma entrada produce los mismos grupos.

## 6. Limitaciones y trabajo futuro

- **Resultados preliminares frente a los oficiales.** Los resultados se calculan con los métodos
  de la propuesta como implementación operativa de la plataforma y se contrastarán con los
  resultados del equipo de investigación, o serán sustituidos por ellos. La homogeneización
  con Climatol y SNHT y los umbrales por *bootstrap* (objetivo específico 2) **no están
  implementados** en este producto.
- **Solo bases de Fourier.** No se implementaron bases B-spline. Para series con picos
  estrechos o discontinuidades, como los hidrogramas, las B-splines pueden ajustar mejor que
  una base periódica de pocos armónicos.
- **Imputación diaria de precipitación con destreza moderada.** Con una correlación mediana de
  0,51, la precipitación imputada se debe usar con cautela, preferentemente a escala mensual.
  Las estaciones sin coordenadas no pueden ser vecinas de ninguna otra ni usar vecinas, y las
  estaciones con pocas vecinas cercanas dependen más de su propia climatología.
- **Dos grupos como resultado óptimo.** La silueta favorece k = 2 en las tres variables; una
  regionalización útil para la hidrología podría requerir más grupos o criterios adicionales.
- **Coordenadas y áreas de las estaciones hidrológicas.** El libro de caudales no las trae, por
  lo que el caudal no se mapea y no es posible usar el área de cuenca como criterio.
  Corresponde al equipo entregarlas.
- **Provincia de las estaciones.** La provincia no figura en el resumen del equipo; la columna
  existe en el archivo de estaciones y está vacía.
- **Estaciones hidrológicas.** La hoja de caudal final cargada contiene 50 estaciones y no las
  69 que menciona el documento del equipo; debe aclararse con el equipo cuál es el conjunto
  correcto.
- **Evaluación del sistema de consulta.** El corpus incorporó nuevos documentos (9 documentos y
  212 fragmentos), de modo que las 32 preguntas de evaluación del Producto 3, ejecutadas sobre
  195 fragmentos, deben repetirse, y deben añadirse preguntas sobre los resultados funcionales.

## 7. Conclusiones

- Se incorporó a la plataforma la visualización de los resultados de suavizamiento,
  imputación y regionalización funcional del período común 1985–2015, sobre las mismas series
  y el mismo control de calidad de los productos anteriores y sin infraestructura nueva.
- El suavizamiento con una base de Fourier resume cada estación en pocos coeficientes
  interpretables (R² de 61,6 % en la precipitación de M0001 y de 93,1 % en el caudal final de
  H0011 con 4 armónicos), y la comparación por GCV muestra que el número adecuado de armónicos
  depende de la estación.
- La imputación completó 422 647 días de estación de precipitación y 266 576 de temperatura a
  partir de vecinas, con un error mediano validado de 8,31 mm y de 0,90 °C. El caudal conserva su
  origen sin imputarse de nuevo, con un 90,6 % de días observados.
- La regionalización separó las estaciones en dos regímenes en las tres variables, con siluetas
  de 0,565, 0,493 y 0,470, y un mapa para las estaciones meteorológicas.
- Los resultados son preliminares y operativos, y se contrastarán con el análisis oficial del
  equipo. Quedan pendientes la homogeneización (objetivo específico 2), las bases B-spline y las
  coordenadas de las estaciones hidrológicas.
- La calidad se respalda con 159 pruebas automatizadas en verde (111 del backend y 48 del
  frontend), tipos sin errores y respuestas inferiores a 0,5 s tras el primer cálculo.

## 8. Bibliografía

- Escuela Politécnica Nacional. (2025). *Postulación del proyecto: Metodología para la
  regionalización de caudales en Ecuador basada en el Análisis de Datos Funcionales y la
  homogeneización de variables hidrometeorológicas*. Vicerrectorado de Investigación,
  Innovación y Vinculación.
- Ramsay, J. O., y Silverman, B. W. (2005). *Functional Data Analysis* (2.ª ed.). Springer.
- Craven, P., y Wahba, G. (1979). Smoothing noisy data with spline functions. *Numerische
  Mathematik*, 31, 377–403.
- Arthur, D., y Vassilvitskii, S. (2007). k-means++: the advantages of careful seeding.
  *Proceedings of the 18th Annual ACM-SIAM Symposium on Discrete Algorithms*, 1027–1035.
- Rousseeuw, P. J. (1987). Silhouettes: a graphical aid to the interpretation and validation of
  cluster analysis. *Journal of Computational and Applied Mathematics*, 20, 53–65.
- Organización Meteorológica Mundial. (2017). *Directrices de la OMM sobre el cálculo de las
  normales climáticas* (OMM-N.º 1203).
- Natural Earth. *Admin 0 – Countries, 1:50m*. https://www.naturalearthdata.com/
- Equipo de investigación PISF-25-03. (2026). *Informe de preprocesamiento de datos
  meteorológicos (1985–2015)* y *Base de datos de caudales diarios (1985–2015)*. Documentos
  recibidos en noviembre de 2026. Escuela Politécnica Nacional.
- Pico Ponce, K. V. (2026). *Informe técnico de implementación de un aplicativo web para la
  gestión de series hidrometeorológicas y documentación del proyecto, con repositorio digital
  y grafo de conocimiento soportado en base de datos* (Producto 1, PISF-25-03). Escuela
  Politécnica Nacional.
- Pico Ponce, K. V. (2026). *Informe técnico de implementación de un sistema de consulta
  inteligente basado en RAG para documentación, metodologías, datos y resultados del proyecto*
  (Producto 3, PISF-25-03). Escuela Politécnica Nacional.

## 9. Anexos

### Anexo 1 — Diagramas

- El producto no introduce componentes de despliegue nuevos; la arquitectura general es la de
  los Productos 1 y 3 (`docs/diagramas/arquitectura-despliegue.svg` y
  `docs/diagramas/arquitectura-asistente.svg`). El flujo del análisis se describe en la
  sección 3.1.

### Anexo 2 — Endpoints del análisis funcional

El parámetro `variable` acepta `precipitation`, `temperature` y `dischargeFinal` según la
ruta; no distingue mayúsculas. Todas son de lectura y públicas.

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/functional/smoothing/{código}?variable=&harmonics=` | Suavizamiento de una estación: observaciones, media, R², RMSE, coeficientes, climatología diaria, curva de 365 valores y GCV de 1 a 8 armónicos (`harmonics` de 1 a 8, por omisión 3). Variables: precipitation, temperature, dischargeFinal |
| GET | `/api/functional/imputation?variable=` | Resumen de imputación de todas las estaciones: porcentaje observado, días imputados con vecinas y con climatología, RMSE, MAE y correlación. Variables: precipitation, temperature |
| GET | `/api/functional/imputation/{código}?variable=` | Imputación de una estación: totales, vecinas con su distancia, validación y serie mensual completada |
| GET | `/api/functional/imputation/{código}/export?variable=` | Descarga CSV de la serie completada (`codigo,fecha,valor,origen`) |
| GET | `/api/functional/discharge-origins` | Días de cada bandera de origen del caudal final por estación |
| GET | `/api/functional/regionalization?variable=&clusters=` | Regionalización: k elegido (2 a 8; por omisión el de mayor silueta), silueta por k, centroides de cada grupo y grupo de cada estación con sus coordenadas. Variables: precipitation, temperature, dischargeFinal |

*Tabla 7. Endpoints del análisis funcional.*

Las peticiones con una variable no admitida, un número de armónicos o de grupos fuera de rango,
o un número de grupos mayor que las estaciones disponibles menos una, responden con un error de
validación en español; una estación sin datos responde 404.

### Anexo 3 — Ejecución y pruebas

```bash
# Levantar el sistema (los archivos del INAMHI deben estar en info/; data/estaciones.csv ya está versionado)
cp env.example .env          # definir ADMIN_PASSWORD
docker compose up --build    # aplicativo en http://localhost:5174, página /analisis

# Pruebas
dotnet test backend/tests/CaudalesPlatform.Tests.csproj           # 111 pruebas
cd frontend && npx vitest run                                     # 48 pruebas
cd frontend && npx tsc --noEmit                                   # tipos

# Consultas de ejemplo (API en http://localhost:8081)
curl "http://localhost:8081/api/functional/smoothing/M0001?variable=precipitation&harmonics=3"
curl "http://localhost:8081/api/functional/imputation/M0029?variable=precipitation"
curl "http://localhost:8081/api/functional/regionalization?variable=temperature"
curl -o M0029_precipitation_imputado.csv "http://localhost:8081/api/functional/imputation/M0029/export?variable=precipitation"
```

### Anexo 4 — Repositorio y despliegue

- **Código fuente (GitHub, rama producto-2):**
  https://github.com/Valentinpico/caudales-epn/tree/producto-2
- **Plataforma desplegada:** https://100-49-251-85.sslip.io/ (análisis funcional en
  https://100-49-251-85.sslip.io/analisis), publicada junto con los Productos 1 y 3.
