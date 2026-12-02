# Umbrales de detección SNHT por bootstrap de bloques (95 %), sobre las series mensuales.
# Uso: Rscript bootstrap.R <variable-m> <razon|diferencia>     p. ej. Pcp-m razon, Tmed-m diferencia
#
# Para cada estación se arma la serie de anomalías respecto a sus vecinas, se remuestrea por
# bloques (lo que conserva la autocorrelación corta y rompe cualquier salto) y se toma el
# percentil 95 del estadístico SNHT máximo. Se usan dos esquemas: Moving Block Bootstrap (bloques
# de largo fijo) y Stationary Bootstrap (largo geométrico con la misma media).
# ponytail: la referencia es una media ponderada propia, parecida pero no idéntica a la interna
# de Climatol; si se requiere exactitud, extraer las anomalías del .rda de Climatol.
args <- commandArgs(TRUE); var <- args[1]; ratio <- args[2] == "razon"
setwd("/work"); set.seed(42)
B <- 999; NREF <- 10; WIN <- 120; STEP <- 60
est <- read.table(sprintf("%s_1985-2015.est", var), col.names = c("x", "y", "z", "code", "name"))
d <- matrix(scan(sprintf("%s_1985-2015.dat", var), quiet = TRUE), ncol = nrow(est))
n <- nrow(d); mes <- rep(1:12, length.out = n)

# Normalización por mes calendario: razón a la media (precipitación) o diferencia (temperatura).
z <- d
for (j in seq_len(ncol(d))) {
  m <- ave(d[, j], mes, FUN = function(v) mean(v, na.rm = TRUE))
  z[, j] <- if (ratio) d[, j] / ifelse(m > 0, m, NA) else d[, j] - m
}
# Distancia en km (la altitud pesa como en Climatol: 1 m = 0,001 km).
rad <- pi / 180
dist <- outer(seq_len(nrow(est)), seq_len(nrow(est)), Vectorize(function(a, b) {
  h <- 6371 * acos(pmin(1, sin(est$y[a] * rad) * sin(est$y[b] * rad) +
    cos(est$y[a] * rad) * cos(est$y[b] * rad) * cos((est$x[a] - est$x[b]) * rad)))
  sqrt(h^2 + ((est$z[a] - est$z[b]) * 0.001)^2)
}))
anomalia <- function(j) {
  ref <- rep(NA_real_, n); ord <- order(dist[j, ])[-1]
  for (t in which(!is.na(z[, j]))) {
    k <- head(ord[!is.na(z[t, ord])], NREF)
    if (length(k)) { w <- 1 / (1 + (dist[j, k] / 100)^2); ref[t] <- sum(w * z[t, k]) / sum(w) }
  }
  z[, j] - ref
}
snht <- function(a) {                                    # T máximo de la serie estandarizada
  m <- length(a); if (m < 10 || sd(a) == 0) return(NA_real_)
  s <- (a - mean(a)) / sd(a); k <- 1:(m - 1); c1 <- cumsum(s)[k]
  max(c1^2 / k + (sum(s) - c1)^2 / (m - k))
}
snht_win <- function(a) {                                # máximo sobre ventanas solapadas
  m <- length(a); if (m <= WIN) return(snht(a))
  max(sapply(seq(1, m - WIN + 1, by = STEP), function(i) snht(a[i:(i + WIN - 1)])), na.rm = TRUE)
}
mbb <- function(a, l) { m <- length(a); i <- sample(m - l + 1, ceiling(m / l), TRUE); a[as.vector(outer(0:(l - 1), i, "+"))][1:m] }
sb <- function(a, l) {
  m <- length(a); out <- integer(0)
  while (length(out) < m) { i <- sample(m, 1); len <- rgeom(1, 1 / l) + 1; out <- c(out, ((i - 1 + 0:(len - 1)) %% m) + 1) }
  a[out[1:m]]
}
res <- do.call(rbind, lapply(seq_len(ncol(d)), function(j) {
  a <- anomalia(j); a <- a[!is.na(a)]
  if (length(a) < 60) return(NULL)
  l <- max(2, round(length(a)^(1 / 3)))
  q <- function(gen, stat) quantile(replicate(B, stat(gen(a, l))), 0.95, na.rm = TRUE)
  data.frame(codigo = est$code[j], meses = length(a), bloque = l,
    snht_serie = round(snht(a), 1), mbb_serie = round(q(mbb, snht), 1), sb_serie = round(q(sb, snht), 1),
    snht_ventana = round(snht_win(a), 1), mbb_ventana = round(q(mbb, snht_win), 1), sb_ventana = round(q(sb, snht_win), 1))
}))
write.csv(res, sprintf("%s_umbrales_bootstrap.csv", var), row.names = FALSE)
cat(var, ":", nrow(res), "estaciones con 60 meses o más de anomalías\n")
for (k in c("mbb_serie", "sb_serie", "mbb_ventana", "sb_ventana"))
  cat(sprintf("%-12s mediana %5.1f   rango %5.1f a %5.1f\n", k, median(res[[k]]), min(res[[k]]), max(res[[k]])))
cat("estaciones que superan su propio umbral (serie completa)  MBB:", sum(res$snht_serie > res$mbb_serie), " SB:", sum(res$snht_serie > res$sb_serie), "\n")
