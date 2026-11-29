namespace CaudalesPlatform.Api.Application.Functional;

/// <summary>
/// Fourier fit of a yearly profile. Coefficients are laid out as [a0, a1, b1, a2, b2, ...];
/// Curve has one value per day of year (1..365).
/// </summary>
public record FourierFit(double[] Coefficients, double[] Curve, double R2, double Rmse, double Gcv);

public record KMeansResult(int[] Labels, double[][] Centroids, double Inertia);

/// <summary>Pure numeric routines behind the functional analysis (no I/O).</summary>
public static class FunctionalMath
{
    public const int DaysInYear = 365;

    /// <summary>
    /// Weighted least squares fit of y(d) = a0 + sum_k a_k cos(2 pi k d / 365) + b_k sin(2 pi k d / 365)
    /// over the days with count &gt; 0, weighted by count. GCV = n * SSE / (n - p)^2 with the unweighted SSE
    /// over the day means, n = days with data and p = 2K + 1.
    /// </summary>
    public static FourierFit Fit(double[] dayMean, int[] dayCount, int harmonics)
    {
        var p = 2 * harmonics + 1;
        var ata = new double[p, p];
        var atb = new double[p];
        var phi = new double[p];
        for (var i = 0; i < DaysInYear; i++)
        {
            if (dayCount[i] <= 0) continue;
            Basis(i + 1, harmonics, phi);
            double w = dayCount[i];
            for (var r = 0; r < p; r++)
            {
                atb[r] += w * phi[r] * dayMean[i];
                for (var c = 0; c < p; c++) ata[r, c] += w * phi[r] * phi[c];
            }
        }
        // Tiny ridge so that fewer observed days than parameters does not make the system singular.
        for (var r = 0; r < p; r++) ata[r, r] += 1e-10;
        var coef = Solve(ata, atb);

        var curve = new double[DaysInYear];
        for (var i = 0; i < DaysInYear; i++) curve[i] = Eval(coef, harmonics, i + 1);

        double sumW = 0, sumWy = 0;
        for (var i = 0; i < DaysInYear; i++) { sumW += dayCount[i]; sumWy += dayCount[i] * (dayCount[i] > 0 ? dayMean[i] : 0); }
        var ybar = sumW > 0 ? sumWy / sumW : 0;
        double sseW = 0, sst = 0, sse = 0;
        var n = 0;
        for (var i = 0; i < DaysInYear; i++)
        {
            if (dayCount[i] <= 0) continue;
            n++;
            var e = dayMean[i] - curve[i];
            sseW += dayCount[i] * e * e;
            sse += e * e;
            sst += dayCount[i] * (dayMean[i] - ybar) * (dayMean[i] - ybar);
        }
        var r2 = sst > 0 ? 1 - sseW / sst : 1;
        var rmse = sumW > 0 ? Math.Sqrt(sseW / sumW) : 0;
        var gcv = n > p ? n * sse / ((double)(n - p) * (n - p)) : double.NaN;
        return new FourierFit(coef, curve, r2, rmse, gcv);
    }

    public static double Eval(double[] coef, int harmonics, int day)
    {
        var w = 2 * Math.PI * day / DaysInYear;
        var y = coef[0];
        for (var k = 1; k <= harmonics; k++)
            y += coef[2 * k - 1] * Math.Cos(k * w) + coef[2 * k] * Math.Sin(k * w);
        return y;
    }

    private static void Basis(int day, int harmonics, double[] phi)
    {
        var w = 2 * Math.PI * day / DaysInYear;
        phi[0] = 1;
        for (var k = 1; k <= harmonics; k++)
        {
            phi[2 * k - 1] = Math.Cos(k * w);
            phi[2 * k] = Math.Sin(k * w);
        }
    }

    /// <summary>Gaussian elimination with partial pivoting. Overwrites its inputs.</summary>
    private static double[] Solve(double[,] a, double[] b)
    {
        var n = b.Length;
        for (var col = 0; col < n; col++)
        {
            var pivot = col;
            for (var r = col + 1; r < n; r++)
                if (Math.Abs(a[r, col]) > Math.Abs(a[pivot, col])) pivot = r;
            if (pivot != col)
            {
                for (var c = 0; c < n; c++) (a[col, c], a[pivot, c]) = (a[pivot, c], a[col, c]);
                (b[col], b[pivot]) = (b[pivot], b[col]);
            }
            for (var r = col + 1; r < n; r++)
            {
                var f = a[r, col] / a[col, col];
                if (f == 0) continue;
                for (var c = col; c < n; c++) a[r, c] -= f * a[col, c];
                b[r] -= f * b[col];
            }
        }
        var x = new double[n];
        for (var r = n - 1; r >= 0; r--)
        {
            var s = b[r];
            for (var c = r + 1; c < n; c++) s -= a[r, c] * x[c];
            x[r] = s / a[r, r];
        }
        return x;
    }

    /// <summary>k-means with k-means++ seeding, 10 restarts (lowest inertia wins). Deterministic for a given seed.</summary>
    public static KMeansResult KMeans(double[][] points, int k, int seed)
    {
        var rng = new Random(seed);
        KMeansResult? best = null;
        for (var restart = 0; restart < 10; restart++)
        {
            var run = Lloyd(points, SeedCenters(points, k, rng));
            if (best is null || run.Inertia < best.Inertia) best = run;
        }
        return best!;
    }

    private static double[][] SeedCenters(double[][] pts, int k, Random rng)
    {
        var centers = new List<double[]> { (double[])pts[rng.Next(pts.Length)].Clone() };
        var d2 = new double[pts.Length];
        while (centers.Count < k)
        {
            double total = 0;
            for (var i = 0; i < pts.Length; i++)
            {
                d2[i] = centers.Min(c => SqDist(pts[i], c));
                total += d2[i];
            }
            var pick = pts.Length - 1;
            if (total > 0)
            {
                var target = rng.NextDouble() * total;
                double acc = 0;
                for (var i = 0; i < pts.Length; i++)
                {
                    acc += d2[i];
                    if (acc >= target && d2[i] > 0) { pick = i; break; }
                }
            }
            else pick = rng.Next(pts.Length);
            centers.Add((double[])pts[pick].Clone());
        }
        return [.. centers];
    }

    private static KMeansResult Lloyd(double[][] pts, double[][] centers)
    {
        var k = centers.Length;
        var dim = pts[0].Length;
        var labels = new int[pts.Length];
        Array.Fill(labels, -1);
        for (var iter = 0; iter < 100; iter++)
        {
            var changed = false;
            for (var i = 0; i < pts.Length; i++)
            {
                var bestC = 0;
                var bestD = double.MaxValue;
                for (var c = 0; c < k; c++)
                {
                    var d = SqDist(pts[i], centers[c]);
                    if (d < bestD) { bestD = d; bestC = c; }
                }
                if (labels[i] != bestC) { labels[i] = bestC; changed = true; }
            }
            if (!changed) break;

            var sums = new double[k][];
            for (var c = 0; c < k; c++) sums[c] = new double[dim];
            var sizes = new int[k];
            for (var i = 0; i < pts.Length; i++)
            {
                sizes[labels[i]]++;
                for (var j = 0; j < dim; j++) sums[labels[i]][j] += pts[i][j];
            }
            for (var c = 0; c < k; c++)
            {
                if (sizes[c] == 0)
                {
                    // Empty cluster: take the point that is farthest from its own centroid.
                    var far = Enumerable.Range(0, pts.Length).MaxBy(i => SqDist(pts[i], centers[labels[i]]));
                    centers[c] = (double[])pts[far].Clone();
                    labels[far] = c;
                    continue;
                }
                for (var j = 0; j < dim; j++) centers[c][j] = sums[c][j] / sizes[c];
            }
        }
        double inertia = 0;
        for (var i = 0; i < pts.Length; i++) inertia += SqDist(pts[i], centers[labels[i]]);
        return new KMeansResult(labels, centers, inertia);
    }

    /// <summary>Silhouette of each point (Euclidean). Singleton clusters get 0.</summary>
    public static double[] Silhouette(double[][] points, int[] labels)
    {
        var n = points.Length;
        var k = labels.Max() + 1;
        var dist = new double[n, n];
        for (var i = 0; i < n; i++)
            for (var j = i + 1; j < n; j++) dist[i, j] = dist[j, i] = Math.Sqrt(SqDist(points[i], points[j]));
        var sizes = new int[k];
        foreach (var l in labels) sizes[l]++;

        var s = new double[n];
        for (var i = 0; i < n; i++)
        {
            if (sizes[labels[i]] < 2) continue;
            var sum = new double[k];
            for (var j = 0; j < n; j++) if (j != i) sum[labels[j]] += dist[i, j];
            var a = sum[labels[i]] / (sizes[labels[i]] - 1);
            var b = double.MaxValue;
            for (var c = 0; c < k; c++)
                if (c != labels[i] && sizes[c] > 0) b = Math.Min(b, sum[c] / sizes[c]);
            var m = Math.Max(a, b);
            s[i] = b == double.MaxValue || m == 0 ? 0 : (b - a) / m;
        }
        return s;
    }

    public static double HaversineKm(double lat1, double lon1, double lat2, double lon2)
    {
        const double R = 6371.0088;
        static double Rad(double d) => d * Math.PI / 180;
        var dLat = Rad(lat2 - lat1);
        var dLon = Rad(lon2 - lon1);
        var h = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
                + Math.Cos(Rad(lat1)) * Math.Cos(Rad(lat2)) * Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
        return 2 * R * Math.Asin(Math.Min(1, Math.Sqrt(h)));
    }

    private static double SqDist(double[] a, double[] b)
    {
        double s = 0;
        for (var i = 0; i < a.Length; i++) { var d = a[i] - b[i]; s += d * d; }
        return s;
    }
}
