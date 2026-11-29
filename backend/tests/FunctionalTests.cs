using System.Globalization;
using CaudalesPlatform.Api.Application.Functional;
using CaudalesPlatform.Api.Domain.Entities;
using CaudalesPlatform.Api.Infrastructure;
using CaudalesPlatform.Api.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace CaudalesPlatform.Tests;

public class FunctionalTests
{
    private static double Two(int d) =>
        10 + 3 * Math.Cos(2 * Math.PI * d / 365) + 1.5 * Math.Sin(2 * Math.PI * 2 * d / 365);

    [Fact]
    public void Fit_recovers_a_two_harmonic_signal_even_with_missing_days()
    {
        var mean = new double[365];
        var count = new int[365];
        for (var i = 0; i < 365; i++)
        {
            mean[i] = Two(i + 1);
            count[i] = i % 7 == 0 ? 0 : 30; // gaps
        }

        var fit = FunctionalMath.Fit(mean, count, 3);

        Assert.Equal(10, fit.Coefficients[0], 6);
        Assert.Equal(3, fit.Coefficients[1], 6);   // a1
        Assert.Equal(1.5, fit.Coefficients[4], 6); // b2
        Assert.Equal(0, fit.Coefficients[5], 6);   // a3
        Assert.True(fit.R2 > 0.999999);
        Assert.True(fit.Rmse < 1e-6);
        Assert.Equal(Two(8), fit.Curve[7], 6); // a gap day is still reconstructed
    }

    [Fact]
    public void KMeans_separates_two_curve_families_deterministically()
    {
        double[] Curve(double phase, double noise) =>
            Enumerable.Range(1, 365).Select(d => Math.Cos(2 * Math.PI * d / 365 + phase) + noise * Math.Sin(d)).ToArray();
        double[][] pts = [Curve(0, 0.01), Curve(0, 0.02), Curve(0, 0.03), Curve(Math.PI, 0.01), Curve(Math.PI, 0.02), Curve(Math.PI, 0.03)];

        var a = FunctionalMath.KMeans(pts, 2, 42);
        var b = FunctionalMath.KMeans(pts, 2, 42);

        Assert.Equal(a.Labels, b.Labels);
        Assert.Single(a.Labels[..3].Distinct());
        Assert.Single(a.Labels[3..].Distinct());
        Assert.NotEqual(a.Labels[0], a.Labels[3]);
        Assert.All(FunctionalMath.Silhouette(pts, a.Labels), s => Assert.True(s > 0.9));
    }

    private static AppDbContext Db()
    {
        var db = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        return db;
    }

    private static FunctionalService Service(AppDbContext db) => new(db, new MemoryCache(new MemoryCacheOptions()));

    private static void AddDays(AppDbContext db, string code, Variable v, DateOnly from, DateOnly to,
        Func<DateOnly, double> f, Func<DateOnly, bool>? skip = null)
    {
        for (var d = from; d <= to; d = d.AddDays(1))
            if (skip is null || !skip(d))
                db.Observations.Add(new Observation { StationCode = code, Variable = v, Date = d, Value = f(d) });
    }

    [Fact]
    public async Task Imputation_fills_a_block_from_a_neighbor_that_is_two_degrees_warmer()
    {
        var db = Db();
        db.Stations.AddRange(
            new Station { Code = "A", Name = "Estacion A", Latitude = 0, Longitude = -78 },
            new Station { Code = "B", Name = "Estacion B", Latitude = 0, Longitude = -77.9 });
        // Seasonal cycle plus a yearly anomaly that only the neighbor can explain.
        double A(DateOnly d) => 12 + 4 * Math.Cos(2 * Math.PI * d.DayOfYear / 365) + Math.Sin(d.Year);
        AddDays(db, "A", Variable.Temperature, FunctionalService.Start, FunctionalService.End, A);
        var hole = (From: new DateOnly(1990, 3, 1), To: new DateOnly(1990, 4, 30));
        AddDays(db, "B", Variable.Temperature, FunctionalService.Start, FunctionalService.End, d => A(d) + 2,
            d => d >= hole.From && d <= hole.To);
        await db.SaveChangesAsync();
        var s = Service(db);

        var result = await s.GetImputationAsync("B", Variable.Temperature);
        var csv = (await s.ExportImputationCsvAsync("B", Variable.Temperature)).Split('\n', StringSplitOptions.RemoveEmptyEntries).Skip(1);

        Assert.Equal(61, result.ImputedNeighbors);
        Assert.Equal(0, result.ImputedClimatology);
        Assert.Equal("A", Assert.Single(result.Neighbors).Code);
        Assert.Equal(FunctionalService.TotalDays, csv.Count());
        var filled = csv.Select(l => l.Split(',')).Where(c => c[3] == "vecinos").ToList();
        Assert.Equal(61, filled.Count);
        foreach (var c in filled)
        {
            var date = DateOnly.Parse(c[1]);
            Assert.InRange(double.Parse(c[2], CultureInfo.InvariantCulture) - (A(date) + 2), -0.2, 0.2);
        }
        Assert.NotNull(result.Validation);
        Assert.True(result.Validation!.Rmse < 0.2);
    }

    [Fact]
    public async Task Regionalization_returns_the_requested_k_and_every_eligible_station_gets_a_cluster()
    {
        var db = Db();
        string[] eligible = ["T1", "T2", "T3", "T4", "T5", "T6"];
        for (var i = 0; i < 6; i++)
        {
            db.Stations.Add(new Station { Code = eligible[i], Name = $"Est {i}", Latitude = i, Longitude = -78 });
            var phase = i < 3 ? 0 : Math.PI;
            var amp = 5 + i;
            AddDays(db, eligible[i], Variable.Temperature, new DateOnly(2000, 1, 1), new DateOnly(2004, 12, 31),
                d => 15 + amp * Math.Cos(2 * Math.PI * d.DayOfYear / 365 + phase));
        }
        db.Stations.Add(new Station { Code = "SHORT", Name = "Corta" }); // too few days to qualify
        AddDays(db, "SHORT", Variable.Temperature, new DateOnly(2000, 1, 1), new DateOnly(2000, 3, 1), _ => 10);
        await db.SaveChangesAsync();
        var s = Service(db);

        var r = await s.GetRegionalizationAsync(Variable.Temperature, 2);

        Assert.Equal(2, r.Clusters);
        Assert.Equal(eligible, r.Stations.Select(x => x.Code));
        Assert.All(r.Stations, x => Assert.InRange(x.Cluster, 1, 2));
        Assert.Equal(r.Stations[0].Cluster, r.Stations[2].Cluster);
        Assert.NotEqual(r.Stations[0].Cluster, r.Stations[3].Cluster);
        Assert.Equal([3, 3], r.Groups.Select(g => g.Size));
        Assert.All(r.Groups, g => Assert.Equal(365, g.Centroid.Length));
        Assert.Equal(2, (await s.GetRegionalizationAsync(Variable.Temperature, null)).Clusters);
        await Assert.ThrowsAsync<ValidationError>(() => s.GetRegionalizationAsync(Variable.Temperature, 9));
    }

    [Fact]
    public async Task Smoothing_reports_coefficients_and_404_without_data()
    {
        var db = Db();
        db.Stations.Add(new Station { Code = "A", Name = "Estacion A" });
        AddDays(db, "A", Variable.Temperature, FunctionalService.Start, new DateOnly(1989, 12, 31), d => Two(d.DayOfYear));
        await db.SaveChangesAsync();
        var s = Service(db);

        var r = await s.GetSmoothingAsync("A", Variable.Temperature, 3);

        Assert.Equal(4, r.Coefficients.Count);
        Assert.Equal(365, r.Curve.Length);
        Assert.Equal(8, r.Gcv.Count);
        Assert.True(r.R2 > 0.99);
        await Assert.ThrowsAsync<NotFoundError>(() => s.GetSmoothingAsync("A", Variable.Precipitation, 3));
    }
}
