using System.Globalization;
using System.Text;
using CaudalesPlatform.Api.Domain.Entities;
using CaudalesPlatform.Api.Infrastructure;
using CaudalesPlatform.Api.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace CaudalesPlatform.Api.Application.Functional;

public record Coefficient(int K, double A, double B, double Amplitude, double? PhaseDay);
public record ClimatologyPoint(int Day, double? Mean, int Count);
public record GcvPoint(int Harmonics, double? Gcv);
public record Smoothing(
    string Code, string Name, Variable Variable, int Harmonics, int Observations, double Mean, double R2, double Rmse,
    List<Coefficient> Coefficients, List<ClimatologyPoint> Climatology, double[] Curve, List<GcvPoint> Gcv);

public record NeighborInfo(string Code, string Name, double DistanceKm);
public record Validation(int N, double Rmse, double Mae, double Bias, double? Correlation);
public record MonthlyPoint(string Date, double Value, int ObservedDays, int ImputedDays);
public record Imputation(
    string Code, string Name, Variable Variable, int TotalDays, int Observed, int ImputedNeighbors,
    int ImputedClimatology, List<NeighborInfo> Neighbors, Validation? Validation, List<MonthlyPoint> Monthly);
public record ImputationRow(
    string Code, string Name, double ObservedPct, int ImputedNeighbors, int ImputedClimatology,
    double? Rmse, double? Mae, double? Correlation);
public record DischargeOrigins(string Code, int Total, Dictionary<string, int> Origins);

public record SilhouettePoint(int K, double Silhouette);
public record RegionGroup(int Id, int Size, double[] Centroid);
public record RegionStation(
    string Code, string Name, int Cluster, double? Latitude, double? Longitude, double? Altitude, double Silhouette);
public record Regionalization(
    Variable Variable, int Harmonics, int Clusters, double Silhouette, List<SilhouettePoint> SilhouetteByK,
    List<RegionGroup> Groups, List<RegionStation> Stations);

/// <summary>
/// Fourier smoothing, imputation and functional regionalization computed from the daily observations of
/// the common period. The data is immutable after seeding, so every result is cached without expiry.
/// </summary>
public class FunctionalService(AppDbContext db, IMemoryCache cache)
{
    public static readonly DateOnly Start = new(1985, 1, 1);
    public static readonly DateOnly End = new(2015, 12, 31);
    public static readonly int TotalDays = End.DayNumber - Start.DayNumber + 1;

    private const int Harmonics = 3;
    private const int Candidates = 10, MaxNeighbors = 5, MinRegionDays = 1826;

    // 0-based day-of-year index (Feb 29 folded into Feb 28) of each day of the period.
    private static readonly int[] DoyOfDay = Enumerable.Range(0, TotalDays)
        .Select(i => Doy(Start.AddDays(i).Month, Start.AddDays(i).Day)).ToArray();

    private static int Doy(int month, int day) =>
        new DateOnly(2001, month, month == 2 && day == 29 ? 28 : day).DayOfYear - 1;

    private record Clim(double[] Mean, int[] Count);
    private record StationInfo(string Code, string Name, double? Lat, double? Lon, double? Alt);
    private record Candidate(string Code, double Km, double[] Values, double[] Curve, double Weight);
    private record StationImputation(double[] Values, byte[] Origin, List<NeighborInfo> Neighbors, Validation? Validation);
    private record Sweep(
        List<string> Codes, Dictionary<int, (int[] Labels, double[][] Centroids, double[] Sil)> ByK);

    private Task<T> Cached<T>(string key, Func<Task<T>> make) =>
        cache.GetOrCreateAsync(key, _ => make())!;

    private static void Require(Variable v, params Variable[] allowed)
    {
        if (!allowed.Contains(v))
            throw new ValidationError("La variable debe ser una de: " + string.Join(", ",
                allowed.Select(a => System.Text.Json.JsonNamingPolicy.CamelCase.ConvertName(a.ToString()))) + ".");
    }

    // ---- Smoothing ----

    public Task<Smoothing> GetSmoothingAsync(string code, Variable variable, int harmonics)
    {
        Require(variable, Variable.Precipitation, Variable.Temperature, Variable.DischargeFinal);
        if (harmonics is < 1 or > 8) throw new ValidationError("El número de armónicos debe estar entre 1 y 8.");
        return Cached($"smooth:{code}:{variable}:{harmonics}", async () =>
        {
            var clim = await Climatologies(variable);
            if (!clim.TryGetValue(code, out var c))
                throw new NotFoundError($"La estación '{code}' no tiene datos de esta variable entre 1985 y 2015.");
            var fit = FunctionalMath.Fit(c.Mean, c.Count, harmonics);
            var info = (await Stations()).GetValueOrDefault(code);

            var coefs = new List<Coefficient> { new(0, R(fit.Coefficients[0], 4), 0, 0, null) };
            for (var k = 1; k <= harmonics; k++)
            {
                double a = fit.Coefficients[2 * k - 1], b = fit.Coefficients[2 * k];
                var amp = Math.Sqrt(a * a + b * b);
                // A cos(w k d - phi) peaks at d = phi * 365 / (2 pi k), taken in (0, 365 / k].
                double? phase = null;
                if (amp > 1e-12)
                {
                    var period = 365.0 / k;
                    var d = Math.Atan2(b, a) * 365 / (2 * Math.PI * k);
                    d -= Math.Floor(d / period) * period;
                    phase = R(d == 0 ? period : d, 1);
                }
                coefs.Add(new(k, R(a, 4), R(b, 4), R(amp, 4), phase));
            }

            var gcv = Enumerable.Range(1, 8).Select(k =>
            {
                var g = FunctionalMath.Fit(c.Mean, c.Count, k).Gcv;
                return new GcvPoint(k, double.IsFinite(g) ? R(g, 6) : null);
            }).ToList();

            return new Smoothing(code, info?.Name ?? code, variable, harmonics, c.Count.Sum(),
                R(fit.Curve.Average(), 4), R(fit.R2, 4), R(fit.Rmse, 4), coefs,
                Enumerable.Range(0, 365).Select(i => new ClimatologyPoint(
                    i + 1, c.Count[i] > 0 ? R(c.Mean[i], 4) : null, c.Count[i])).ToList(),
                fit.Curve.Select(v => R(v, 4)).ToArray(), gcv);
        });
    }

    // ---- Imputation ----

    public Task<Imputation> GetImputationAsync(string code, Variable variable)
    {
        RequireImputable(variable);
        return Cached($"impute:{code}:{variable}", async () =>
        {
            var imp = await ImputeAsync(code, variable);
            var info = (await Stations())[code];
            var origin = imp.Origin;
            var monthly = new List<MonthlyPoint>();
            for (var i = 0; i < TotalDays;)
            {
                var first = Start.AddDays(i);
                double sum = 0;
                int days = 0, imputed = 0;
                for (; i < TotalDays && Start.AddDays(i).Month == first.Month; i++)
                {
                    sum += imp.Values[i];
                    days++;
                    if (origin[i] != 0) imputed++;
                }
                var v = variable == Variable.Precipitation ? sum : sum / days;
                monthly.Add(new($"{first.Year:0000}-{first.Month:00}-01", R(v, 2), days - imputed, imputed));
            }
            return new Imputation(code, info.Name, variable, TotalDays,
                origin.Count(o => o == 0), origin.Count(o => o == 1), origin.Count(o => o == 2),
                imp.Neighbors, imp.Validation, monthly);
        });
    }

    public async Task<string> ExportImputationCsvAsync(string code, Variable variable)
    {
        RequireImputable(variable);
        var imp = await ImputeAsync(code, variable);
        var sb = new StringBuilder("codigo,fecha,valor,origen\n");
        string[] names = ["observado", "vecinos", "climatologia"];
        for (var i = 0; i < TotalDays; i++)
            sb.Append(code).Append(',').Append(Start.AddDays(i).ToString("yyyy-MM-dd")).Append(',')
              .Append(imp.Values[i].ToString(CultureInfo.InvariantCulture)).Append(',')
              .Append(names[imp.Origin[i]]).Append('\n');
        return sb.ToString();
    }

    public Task<List<ImputationRow>> GetImputationSummaryAsync(Variable variable)
    {
        RequireImputable(variable);
        return Cached($"impute-all:{variable}", async () =>
        {
            var stations = await Stations();
            var rows = new List<ImputationRow>();
            foreach (var code in (await Daily(variable)).Keys.Order(StringComparer.Ordinal))
            {
                var imp = await ImputeAsync(code, variable);
                var v = imp.Validation;
                rows.Add(new(code, stations[code].Name, R(100.0 * imp.Origin.Count(o => o == 0) / TotalDays, 1),
                    imp.Origin.Count(o => o == 1), imp.Origin.Count(o => o == 2),
                    v is null ? null : R(v.Rmse, 3), v is null ? null : R(v.Mae, 3), v?.Correlation));
            }
            return rows;
        });
    }

    private static void RequireImputable(Variable v) => Require(v, Variable.Precipitation, Variable.Temperature);

    private Task<StationImputation> ImputeAsync(string code, Variable variable) =>
        Cached($"impute-core:{code}:{variable}", async () =>
        {
            var daily = await Daily(variable);
            if (!daily.TryGetValue(code, out var values))
                throw new NotFoundError($"La estación '{code}' no tiene datos de esta variable entre 1985 y 2015.");
            var fits = await Fits(variable);
            var stations = await Stations();
            var additive = variable == Variable.Temperature;
            var cands = NeighborCandidates(code, daily, fits, stations);
            var fs = fits[code].Curve;

            double? Predict(int i, double[] curve)
            {
                var doy = DoyOfDay[i];
                double sw = 0, acc = 0;
                var used = 0;
                foreach (var c in cands)
                {
                    var y = c.Values[i];
                    if (double.IsNaN(y)) continue;
                    sw += c.Weight;
                    acc += c.Weight * (additive ? y - c.Curve[doy] : y / Math.Max(c.Curve[doy], 0.1));
                    if (++used == MaxNeighbors) break;
                }
                if (used == 0) return null;
                var est = additive ? curve[doy] + acc / sw : curve[doy] * acc / sw;
                return additive ? est : Math.Max(0, est);
            }

            var done = new double[TotalDays];
            var origin = new byte[TotalDays];
            for (var i = 0; i < TotalDays; i++)
            {
                if (!double.IsNaN(values[i])) { done[i] = values[i]; continue; }
                if (Predict(i, fs) is { } p) { done[i] = R(p, 1); origin[i] = 1; }
                else
                {
                    done[i] = R(additive ? fs[DoyOfDay[i]] : Math.Max(0, fs[DoyOfDay[i]]), 1);
                    origin[i] = 2;
                }
            }

            return new StationImputation(done, origin,
                cands.Select(c => new NeighborInfo(c.Code, stations[c.Code].Name, R(c.Km, 1))).ToList(),
                cands.Count == 0 ? null : HoldOut(values, Predict));
        });

    /// <summary>Hides ~10 % of the observed days, refits the station without them and predicts them from the neighbors.</summary>
    private static Validation? HoldOut(double[] values, Func<int, double[], double?> predict)
    {
        var mean = new double[365];
        var count = new int[365];
        var hidden = new List<int>();
        for (var i = 0; i < TotalDays; i++)
        {
            if (double.IsNaN(values[i])) continue;
            if ((Start.DayNumber + i) % 10 == 3) { hidden.Add(i); continue; }
            mean[DoyOfDay[i]] += values[i];
            count[DoyOfDay[i]]++;
        }
        for (var d = 0; d < 365; d++) if (count[d] > 0) mean[d] /= count[d];
        var curve = FunctionalMath.Fit(mean, count, Harmonics).Curve;

        var pred = new List<double>();
        var obs = new List<double>();
        foreach (var i in hidden)
            if (predict(i, curve) is { } p) { pred.Add(p); obs.Add(values[i]); }
        var n = pred.Count;
        if (n < 30) return null;

        var err = pred.Zip(obs, (p, o) => p - o).ToList();
        double mp = pred.Average(), mo = obs.Average();
        double cov = 0, vp = 0, vo = 0;
        for (var j = 0; j < n; j++)
        {
            cov += (pred[j] - mp) * (obs[j] - mo);
            vp += (pred[j] - mp) * (pred[j] - mp);
            vo += (obs[j] - mo) * (obs[j] - mo);
        }
        var corr = vp > 0 && vo > 0 ? cov / Math.Sqrt(vp * vo) : (double?)null;
        return new Validation(n, R(Math.Sqrt(err.Average(e => e * e)), 3), R(err.Average(Math.Abs), 3),
            R(err.Average(), 3), corr is null ? null : R(corr.Value, 4));
    }

    private static List<Candidate> NeighborCandidates(
        string code, Dictionary<string, double[]> daily, Dictionary<string, FourierFit> fits,
        Dictionary<string, StationInfo> stations)
    {
        if (!stations.TryGetValue(code, out var s) || s.Lat is not { } lat || s.Lon is not { } lon) return [];
        return daily.Keys
            .Where(c => c != code && stations.TryGetValue(c, out var o) && o.Lat is not null && o.Lon is not null)
            .Select(c => (Code: c, Km: FunctionalMath.HaversineKm(lat, lon, stations[c].Lat!.Value, stations[c].Lon!.Value)))
            .OrderBy(x => x.Km).ThenBy(x => x.Code, StringComparer.Ordinal)
            .Take(Candidates)
            .Select(x => new Candidate(x.Code, x.Km, daily[x.Code], fits[x.Code].Curve, 1 / Math.Pow(Math.Max(x.Km, 1), 2)))
            .ToList();
    }

    // ---- Discharge origins ----

    public Task<List<DischargeOrigins>> GetDischargeOriginsAsync() =>
        Cached("discharge-origins", async () =>
            (await db.Observations.AsNoTracking().Where(o => o.Variable == Variable.DischargeFinal)
                .GroupBy(o => new { o.StationCode, o.Origin })
                .Select(g => new { g.Key.StationCode, g.Key.Origin, Count = g.Count() }).ToListAsync())
            .GroupBy(x => x.StationCode).OrderBy(g => g.Key, StringComparer.Ordinal)
            .Select(g => new DischargeOrigins(g.Key, g.Sum(x => x.Count),
                g.ToDictionary(x => x.Origin ?? "sin dato", x => x.Count)))
            .ToList());

    // ---- Regionalization ----

    public Task<Regionalization> GetRegionalizationAsync(Variable variable, int? clusters)
    {
        Require(variable, Variable.Precipitation, Variable.Temperature, Variable.DischargeFinal);
        if (clusters is < 2 or > 8) throw new ValidationError("El número de grupos debe estar entre 2 y 8.");
        return Cached($"region:{variable}:{clusters}", async () =>
        {
            var sweep = await RegionSweep(variable);
            var n = sweep.Codes.Count;
            if (clusters > n - 1)
                throw new ValidationError($"Con {n} estaciones se pueden formar como máximo {n - 1} grupos.");
            var byK = sweep.ByK.OrderBy(x => x.Key).ToList();
            var k = clusters ?? byK.OrderByDescending(x => x.Value.Sil.Average()).ThenBy(x => x.Key).First().Key;
            var (labels, centroids, sil) = sweep.ByK[k];
            var stations = await Stations();

            return new Regionalization(variable, Harmonics, k, R(sil.Average(), 4),
                byK.Select(x => new SilhouettePoint(x.Key, R(x.Value.Sil.Average(), 4))).ToList(),
                Enumerable.Range(0, k).Select(g => new RegionGroup(
                    g + 1, labels.Count(l => l == g), centroids[g].Select(v => R(v, 4)).ToArray())).ToList(),
                sweep.Codes.Select((code, i) =>
                {
                    var s = stations[code];
                    return new RegionStation(code, s.Name, labels[i] + 1, s.Lat, s.Lon, s.Alt, R(sil[i], 4));
                }).OrderBy(s => s.Code, StringComparer.Ordinal).ToList());
        });
    }

    /// <summary>k-means of the normalized curves for every k in 2..8; cluster ids are ordered by descending size.</summary>
    private Task<Sweep> RegionSweep(Variable variable) =>
        Cached($"region-sweep:{variable}", async () =>
        {
            var clim = await Climatologies(variable);
            var fits = await Fits(variable);
            var codes = clim.Where(x => x.Value.Count.Sum() >= MinRegionDays && x.Value.Count.All(c => c > 0))
                .Select(x => x.Key).Order(StringComparer.Ordinal).ToList();

            var normalized = new List<string>();
            var points = new List<double[]>();
            foreach (var code in codes)
            {
                var curve = fits[code].Curve;
                var mean = curve.Average();
                if (variable != Variable.Temperature && mean <= 1e-9) continue;
                normalized.Add(code);
                points.Add(variable == Variable.Temperature
                    ? curve.Select(v => v - mean).ToArray() : curve.Select(v => v / mean).ToArray());
            }
            if (points.Count < 3)
                throw new NotFoundError("No hay estaciones con registros suficientes para regionalizar esta variable.");

            var byK = new Dictionary<int, (int[], double[][], double[])>();
            for (var k = 2; k <= Math.Min(8, points.Count - 1); k++)
            {
                var km = FunctionalMath.KMeans([.. points], k, 42);
                var order = Enumerable.Range(0, k)
                    .OrderByDescending(c => km.Labels.Count(l => l == c))
                    .ThenBy(c => Array.IndexOf(km.Labels, c)).ToArray();
                var rank = new int[k];
                for (var r = 0; r < k; r++) rank[order[r]] = r;
                var labels = km.Labels.Select(l => rank[l]).ToArray();
                byK[k] = (labels, order.Select(c => km.Centroids[c]).ToArray(),
                    FunctionalMath.Silhouette([.. points], labels));
            }
            return new Sweep(normalized, byK);
        });

    // ---- Data loading ----

    private Task<Dictionary<string, StationInfo>> Stations() =>
        Cached("stations", async () =>
            (await db.Stations.AsNoTracking()
                .Select(s => new StationInfo(s.Code, s.Name, s.Latitude, s.Longitude, s.Altitude)).ToListAsync())
            .ToDictionary(s => s.Code));

    /// <summary>Per station, mean and count of the non-suspect observations on each day of year.</summary>
    private Task<Dictionary<string, Clim>> Climatologies(Variable variable) =>
        Cached($"clim:{variable}", async () =>
        {
            var groups = await db.Observations.AsNoTracking()
                .Where(o => o.Variable == variable && !o.Suspect && o.Date >= Start && o.Date <= End)
                .GroupBy(o => new { o.StationCode, o.Date.Month, o.Date.Day })
                .Select(g => new { g.Key.StationCode, g.Key.Month, g.Key.Day, Avg = g.Average(o => o.Value), N = g.Count() })
                .ToListAsync();

            var result = new Dictionary<string, Clim>();
            foreach (var g in groups)
            {
                if (!result.TryGetValue(g.StationCode, out var c))
                    result[g.StationCode] = c = new Clim(new double[365], new int[365]);
                var d = Doy(g.Month, g.Day);
                c.Mean[d] += g.Avg * g.N; // running sum; Feb 29 folds into Feb 28
                c.Count[d] += g.N;
            }
            foreach (var c in result.Values)
                for (var d = 0; d < 365; d++) if (c.Count[d] > 0) c.Mean[d] /= c.Count[d];
            return result;
        });

    private Task<Dictionary<string, FourierFit>> Fits(Variable variable) =>
        Cached($"fits:{variable}", async () =>
            (await Climatologies(variable)).ToDictionary(x => x.Key,
                x => FunctionalMath.Fit(x.Value.Mean, x.Value.Count, Harmonics)));

    /// <summary>Daily values of the period per station (NaN = missing).</summary>
    private Task<Dictionary<string, double[]>> Daily(Variable variable) =>
        Cached($"daily:{variable}", async () =>
        {
            var rows = await db.Observations.AsNoTracking()
                .Where(o => o.Variable == variable && !o.Suspect && o.Date >= Start && o.Date <= End)
                .Select(o => new { o.StationCode, o.Date, o.Value }).ToListAsync();
            var result = new Dictionary<string, double[]>();
            foreach (var r in rows)
            {
                if (!result.TryGetValue(r.StationCode, out var arr))
                {
                    arr = new double[TotalDays];
                    Array.Fill(arr, double.NaN);
                    result[r.StationCode] = arr;
                }
                arr[r.Date.DayNumber - Start.DayNumber] = r.Value;
            }
            return result;
        });

    private static double R(double v, int digits) => Math.Round(v, digits);
}
