<!-- source: /files/documentos/datos/informe-preprocesamiento-meteorologico-1985-2015.md -->
# Informe de Preprocesamiento de Datos Meteorológicos (1985 – 2015)


## 1. ¿Qué se hizo en esta etapa?

Teníamos el archivo general `DATA NACIONAL` entregado por el INAMHI, que contiene mediciones históricas de lluvia (precipitación diaria) y temperatura para 106 estaciones meteorológicas de Ecuador. 

El archivo original viene en texto plano con un formato antiguo y difícil de trabajar. Nuestro objetivo en esta primera etapa fue **limpiar los datos, corregir errores evidentes de captura y recortar un período de tiempo útil y homogéneo (1985 a 2015)** para poder trabajar de la mano con la base de datos de caudales del proyecto.

---

## 2. Errores encontrados en los datos crudos y cómo los solucionamos

Al revisar la base de datos línea por línea encontramos varios problemas que debían corregirse antes de hacer cualquier cálculo:

1. **Estaciones duplicadas:**
   * Las estaciones **`M0001` (Inguincho)** y **`M0007` (Nuevo Rocafuerte)** estaban pegadas dos veces idénticas en el archivo de texto original.
   * *Solución:* Se eliminaron las repeticiones para no duplicar datos ni sesgar los promedios. Nos quedamos con las 106 estaciones únicas.

2. **El error del "Mes 0":**
   * En la estación **`M1103` (Zambi - Loja)**, en el año 2013 aparecía una fila con `Mes: 0` y 31 días con valor `0.0`.
   * Revisando esa estación, vimos que los 12 meses normales (enero a diciembre de 2013) ya estaban completos con sus datos reales. Ese "mes 0" fue un error de tipeo o un registro en blanco generado por el sistema antiguo del INAMHI.
   * *Solución:* Se borró esa fila, ya que no existe el mes 0 y alteraba el año haciéndolo parecer de 13 meses.

3. **Dato atípico por falla de sensor (`999.9 mm`):**
   * En la estación **`M0153` (Muisne)**, el 15 de febrero de 1992 aparecía una lluvia de `999.9 mm` en un solo día.
   * En meteorología, `999.9` no es lluvia real; es el código que usan los equipos cuando el pluviómetro se traba o se desborda. En Ecuador no caen 1,000 litros de agua por metro cuadrado en 24 horas.
   * *Solución:* Se cambió ese valor a vacío (nulo) para no inflar artificialmente la lluvia de ese año.

4. **Días que no existen en el calendario:**
   * La tabla original siempre trae 31 columnas, incluso para meses de 30 días (abril, junio, septiembre, noviembre) o febrero (28 o 29 días).
   * *Solución:* Se dejaron vacíos los días inexistentes del calendario (ej. 31 de abril o 30 de febrero) para no confundirlos con días de sequía.

---

## 3. ¿Por qué elegimos el período 1985 – 2015?

Aunque la cabecera del INAMHI dice "1960 - 2025", al contar cuántas estaciones tenían datos año por año vimos que:

* **1960 a 1984:** Había muy pocas estaciones funcionando (al inicio apenas 5, y luego entre 40 y 60). No cubrían bien el país.
* **1985 a 2015 (31 años):** Es el período con más información. En estos años operaron entre 78 y 96 estaciones continuas en casi todas las provincias.
* **Después de 2015:** Muchas estaciones cerraron o dejaron de enviar boletines manuales. En 2019 solo había 15 estaciones activas, en 2023 solo 1, y en 2024–2025 no hay ninguna medición en el archivo.
* **Coincidencia con Caudales:** La base de datos de ríos del INAMHI que ya tenemos (`caudales_rellenos.xlsx`) está trabajada exactamente del **1 de enero de 1985 al 31 de diciembre de 2015** (11,322 días). Al usar las mismas fechas, podemos comparar directamente la lluvia con el caudal de los ríos sin desfases.
* Cumple además con los **30 años mínimos** que pide la Organización Meteorológica Mundial (OMM) para que los análisis climáticos sean confiables.

---

## 4. Estado de las estaciones en este período

En los 31 años (1985–2015) tenemos **104 estaciones activas de lluvia** y **73 de temperatura**:

* **47 estaciones con calidad alta:** Tienen más del 80% de los días medidos (más de 25 años con datos casi continuos, como Izobamba con 99.9% o Portoviejo con 99.6%).
* **18 estaciones con calidad media:** Tienen entre 50% y 80% de datos (entre 15 y 24 años de registro).
* **39 estaciones con calidad baja:** Estaciones que abrieron tarde (años 90 o 2000) o cerraron antes de 2005.

---

## 5. Archivos contenidos en esta carpeta


1. **`precipitacion_procesada_1985_2015.csv`:** La base de datos de lluvia limpia, año por año y mes por mes (1985 a 2015).
2. **`temperatura_procesada_1985_2015.csv`:** La base de datos de temperatura media limpia (1985 a 2015).
3. **`resumen_procesado_1985_2015.xlsx`:** Archivo en Excel para abrir y filtrar fácilmente por estación o año, con totales anuales y el semáforo de completitud de cada estación.
4. **`INFORME_PREPROCESAMIENTO.md`:** Este mismo documento resumen.
