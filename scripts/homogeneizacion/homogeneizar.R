# Homogeneización y relleno con Climatol.
# Uso: Rscript homogeneizar.R <Pcp|Tmed> <mensual|diario> [umbral_ventana umbral_serie]
#   mensual: agrega a meses y detecta quiebres con SNHT (umbrales por defecto 25 y 25).
#   diario:  aplica los quiebres mensuales a la serie diaria, la ajusta y la rellena.
library(climatol)
args <- commandArgs(TRUE); var <- args[1]; etapa <- args[2]
inht <- if (length(args) >= 4) as.numeric(args[3:4]) else 25
setwd("/work")
pcp <- var == "Pcp"
std <- if (pcp) 2 else 1                                 # razones a la media o diferencias
anual <- if (pcp) "total" else "mean"
# niqd y dz.max: no se elimina ningún valor. Con los valores por defecto Climatol borra 197
# meses de lluvia, casi todos de años de El Niño (1987, 1992, 1997-98), que son reales. Los
# valores que se apartan más de 5 desviaciones de lo estimado con las vecinas solo se listan.
if (etapa == "mensual") {
  dd2m(var, 1985, 2015, valm = if (pcp) 1 else 2)        # totales o medias mensuales
  homogen(paste0(var, "-m"), 1985, 2015, std = std, inht = inht, niqd = c(99, 99), dz.max = c(5, 99), annual = anual)
} else {
  homogen(var, 1985, 2015, std = std, metad = TRUE, niqd = c(99, 99), dz.max = c(5, 99), annual = anual)
  dahstat(var, 1985, 2015, stat = "series")              # series diarias homogeneizadas (csv)
}
