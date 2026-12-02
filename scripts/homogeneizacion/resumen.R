# Resumen por estación de la homogeneización diaria (lee el .rda y los indicadores de Climatol).
# Uso: Rscript resumen.R <Pcp|Tmed>
var <- commandArgs(TRUE)[1]; pcp <- var == "Pcp"
setwd("/work")
f <- function(suf) sprintf("%s_1985-2015%s", var, suf)
load(f(".rda"))
fl <- read.csv(f("_flags.csv"), check.names = FALSE)[, -1]
se <- read.csv(f("_series.csv"), check.names = FALSE)[, -1]
brk <- read.csv(sprintf("%s-m_1985-2015_brk.csv", var))  # quiebres detectados a escala mensual
e <- est.c[match(names(se), est.c$Code), ]
o <- dat[, match(names(se), est.c$Code[1:nei])]
anual <- function(m) if (pcp) colMeans(m, na.rm = TRUE) * 365.25 else colMeans(m, na.rm = TRUE)
r <- data.frame(
  codigo = e$Code, nombre = e$Name,
  pct_original = round(100 * colMeans(!is.na(o)), 1),
  dias_observados = colSums(fl == 0), dias_rellenados = colSums(fl == 1), dias_corregidos = colSums(fl == 2),
  quiebres = as.integer(table(factor(brk$Code, levels = e$Code))),
  media_observada = round(anual(o), 1), media_homogeneizada = round(anual(se), 1),
  rmse = e$rmse)
if (pcp) {
  r$dias_lluvia_obs_pct <- round(100 * colMeans(o >= 1, na.rm = TRUE), 1)
  r$dias_lluvia_hom_pct <- round(100 * colMeans(se >= 1), 1)
}
write.csv(r, sprintf("%s_resumen_estaciones.csv", var), row.names = FALSE)
m <- as.matrix(se); g <- as.matrix(fl)
cat("estaciones:", nrow(r), " dias:", nrow(se), " quiebres:", nrow(brk), "en", length(unique(brk$Code)), "estaciones\n")
cat("observados:", sum(g == 0), " rellenados:", sum(g == 1), " corregidos:", sum(g == 2), "\n")
cat("rmse mediana:", median(r$rmse), " rango:", range(r$rmse), "\n")
for (lim in c(80, 50)) { k <- r$pct_original >= lim; cat("estaciones con >=", lim, "% de datos:", sum(k), " rmse mediana:", median(r$rmse[k]), "\n") }
k <- r$pct_original < 50; cat("estaciones con < 50 % de datos:", sum(k), " rmse mediana:", median(r$rmse[k]), "\n")
if (pcp) {
  cat("dias con lluvia >= 1 mm  observados:", round(100 * mean(m[g == 0] >= 1), 1), "%  rellenados:", round(100 * mean(m[g == 1] >= 1), 1), "%\n")
  cat("dias secos (0 mm)        observados:", round(100 * mean(m[g == 0] == 0), 1), "%  rellenados:", round(100 * mean(m[g == 1] == 0), 1), "%\n")
  cat("percentil 99 (mm)        observados:", quantile(m[g == 0], .99), "  rellenados:", quantile(m[g == 1], .99), "\n")
} else {
  cat("rango observado:", range(dat, na.rm = TRUE), "  rango homogeneizado:", range(m), "\n")
  cat("cambio de la media por estacion (homogeneizada - observada):", round(quantile(r$media_homogeneizada - r$media_observada, c(0, .05, .5, .95, 1)), 2), "\n")
}
print(r[r$quiebres > 0, c("codigo", "nombre", "pct_original", "quiebres", "dias_corregidos", "media_observada", "media_homogeneizada")], row.names = FALSE)
