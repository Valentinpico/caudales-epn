using System.Globalization;
using CaudalesPlatform.Api.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using NpgsqlTypes;

namespace CaudalesPlatform.Api.Infrastructure;

/// <summary>
/// First-run load: parses the raw INAMHI files and the streamflow workbook, bulk-inserts
/// the daily observations with PostgreSQL binary COPY (~5M rows) and registers the seed
/// documents. Each source loads only while its variables are empty, so restarts are cheap.
/// </summary>
public static class DataSeeder
{
    private static readonly (string File, Variable Variable)[] RawFiles =
    [
        ("INAMHI_precipitacion_CRUDA.csv", Variable.Precipitation),
        ("INAMHI_temperatura_CRUDA.csv", Variable.Temperature),
    ];

    public static async Task SeedAsync(AppDbContext db, string rawDir, string dataRoot, ILogger log)
    {
        if (!await db.Observations.AnyAsync(o => o.Variable == Variable.Precipitation || o.Variable == Variable.Temperature))
            await LoadSeriesAsync(db, rawDir, log);
        await LoadDischargeAsync(db, Path.Combine(rawDir, DischargeWorkbook.FileName), log);
        await ApplyStationMetadataAsync(db, Path.Combine(dataRoot, "estaciones.csv"), log);
        await SeedDocumentsAsync(db);
    }

    private static async Task LoadSeriesAsync(AppDbContext db, string rawDir, ILogger log)
    {
        var stations = new Dictionary<string, Station>();
        foreach (var (file, variable) in RawFiles)
        {
            var path = Path.Combine(rawDir, file);
            if (!File.Exists(path))
            {
                log.LogWarning("Raw file not found: {Path}", path);
                continue;
            }

            using var reader = new StreamReader(path);
            var r = InamhiCsvParser.Parse(reader, variable);
            foreach (var s in r.Stations.Where(s => !stations.ContainsKey(s.Code)))
            {
                stations[s.Code] = s;
                db.Stations.Add(s);
            }
            await db.SaveChangesAsync();

            await CopyObservationsAsync(db, r.Observations);
            db.QualityIssues.AddRange(r.Issues);
            await db.SaveChangesAsync();
            log.LogInformation("{File}: {Obs} observations, {Issues} quality issues",
                file, r.Observations.Count, r.Issues.Count);
        }
    }

    // ponytail: loads a sheet only while its variable is empty; a new workbook version needs
    // `DELETE FROM observations WHERE "Variable" LIKE 'Discharge%'` before restarting.
    private static async Task LoadDischargeAsync(AppDbContext db, string path, ILogger log)
    {
        if (!File.Exists(path))
        {
            log.LogWarning("Discharge workbook not found: {Path}", path);
            return;
        }

        foreach (var (sheet, variable) in DischargeWorkbook.Sheets)
        {
            if (await db.Observations.AnyAsync(o => o.Variable == variable)) continue;

            var known = await db.Stations.Select(s => s.Code).ToHashSetAsync();
            var codes = DischargeWorkbook.StationCodes(DischargeWorkbook.ReadSheet(path, sheet));
            db.Stations.AddRange(codes.Where(c => !known.Contains(c))
                .Select(c => new Station { Code = c, Name = "Estación hidrológica" }));
            await db.SaveChangesAsync();

            var count = await CopyObservationsAsync(db,
                DischargeWorkbook.Parse(DischargeWorkbook.ReadSheet(path, sheet), variable));
            log.LogInformation("{Sheet}: {Obs} observations", sheet, count);
        }
    }

    private static async Task<int> CopyObservationsAsync(AppDbContext db, IEnumerable<Observation> rows)
    {
        var conn = (NpgsqlConnection)db.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open) await conn.OpenAsync();

        await using var w = await conn.BeginBinaryImportAsync(
            "COPY observations (\"StationCode\", \"Variable\", \"Date\", \"Value\", \"Suspect\", \"SourceLine\", \"Origin\") FROM STDIN (FORMAT BINARY)");
        var count = 0;
        foreach (var o in rows)
        {
            count++;
            await w.StartRowAsync();
            await w.WriteAsync(o.StationCode, NpgsqlDbType.Text);
            await w.WriteAsync(o.Variable.ToString(), NpgsqlDbType.Text);
            await w.WriteAsync(o.Date, NpgsqlDbType.Date);
            await w.WriteAsync(o.Value, NpgsqlDbType.Double);
            await w.WriteAsync(o.Suspect, NpgsqlDbType.Boolean);
            await w.WriteAsync(o.SourceLine, NpgsqlDbType.Integer);
            await w.WriteAsync(o.Origin, NpgsqlDbType.Text);
        }
        await w.CompleteAsync();
        return count;
    }

    /// <summary>Optional data/estaciones.csv: codigo,latitud,longitud,altitud,provincia.</summary>
    private static async Task ApplyStationMetadataAsync(AppDbContext db, string path, ILogger log)
    {
        if (!File.Exists(path)) return;

        double? Num(string s) =>
            double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out var v) ? v : null;

        var updated = 0;
        foreach (var line in (await File.ReadAllLinesAsync(path)).Skip(1))
        {
            var c = line.Split(',');
            if (c.Length < 5) continue;
            var station = await db.Stations.FindAsync(c[0].Trim());
            if (station is null) continue;
            (station.Latitude, station.Longitude, station.Altitude, station.Province) =
                (Num(c[1]), Num(c[2]), Num(c[3]), string.IsNullOrWhiteSpace(c[4]) ? null : c[4].Trim());
            updated++;
        }
        await db.SaveChangesAsync();
        log.LogInformation("Station metadata applied to {Count} stations", updated);
    }

    // Seed documents are inserted by FilePath, so new ones also reach databases that already have data.
    private static async Task SeedDocumentsAsync(AppDbContext db)
    {
        Document[] seed =
        [
            new()
            {
                Title = "Postulación del proyecto de investigación",
                Category = "propuesta",
                Description = "Propuesta aprobada: objetivos, metodología, cronograma, equipo y presupuesto.",
                Authors = "A. Uquillas, M. Flores, X. Zapata, R. Mollineda, S. Torres",
                FilePath = "documentos/propuesta/postulacion-proyecto-caudales.pdf",
            },
            new()
            {
                Title = "Base de datos INAMHI — descripción de archivos crudos",
                Category = "datos",
                Objective = "OE1",
                Description = "Estructura de los archivos de precipitación y temperatura extraídos de la data nacional del INAMHI.",
                FilePath = "documentos/datos/README-base-datos-inamhi.md",
            },
            new()
            {
                Title = "Informe de preprocesamiento de datos meteorológicos (1985–2015)",
                Category = "datos",
                Objective = "OE1",
                Description = "Selección de estaciones, control de calidad y construcción de las series diarias de precipitación y temperatura del periodo común 1985–2015.",
                FilePath = "documentos/datos/informe-preprocesamiento-meteorologico-1985-2015.md",
            },
            new()
            {
                Title = "Base de datos de caudales diarios (1985–2015)",
                Category = "datos",
                Objective = "OE3",
                Description = "Descripción de las series de caudal diario por etapa de procesamiento y de las banderas de origen del caudal final.",
                FilePath = "documentos/datos/README-base-datos-caudales-1985-2015.md",
            },
        ];
        var known = (await db.Documents.Select(d => d.FilePath).ToListAsync()).ToHashSet();
        db.Documents.AddRange(seed.Where(d => !known.Contains(d.FilePath)));
        await db.SaveChangesAsync();
    }
}
