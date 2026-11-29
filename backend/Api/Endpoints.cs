using System.Text.Json;
using CaudalesPlatform.Api.Application;
using CaudalesPlatform.Api.Application.Functional;
using CaudalesPlatform.Api.Domain.Entities;
using CaudalesPlatform.Api.Shared;

namespace CaudalesPlatform.Api.Api;

public static class Endpoints
{
    public static void MapApi(this WebApplication app, string dataRoot)
    {
        var g = app.MapGroup("/api");

        g.MapGet("/overview", (SeriesService s) => s.GetOverviewAsync());

        // Hydrometeorological series
        g.MapGet("/stations", (string? variable, SeriesService s) => s.GetStationsAsync(ParseOptional(variable)));
        g.MapGet("/stations/{code}/series", (string code, string variable, string? resolution,
                DateOnly? from, DateOnly? to, SeriesService s) =>
            s.GetSeriesAsync(code, Parse(variable), resolution ?? "monthly", from, to));
        g.MapGet("/stations/{code}/completeness", (string code, string variable, SeriesService s) =>
            s.GetCompletenessAsync(code, Parse(variable)));
        g.MapGet("/stations/{code}/export", async (string code, string variable, SeriesService s) =>
            Results.File(System.Text.Encoding.UTF8.GetBytes(await s.ExportCsvAsync(code, Parse(variable))),
                "text/csv", $"{code}_{variable}.csv"));

        g.MapGet("/coverage", (string variable, SeriesService s) => s.GetCoverageAsync(Parse(variable)));

        // Quality control
        g.MapGet("/quality/summary", (SeriesService s) => s.GetIssueSummaryAsync());
        g.MapGet("/quality/issues", (string? station, string? variable, string? kind, SeriesService s) =>
            s.GetIssuesAsync(station, ParseOptional(variable), kind));

        // Functional analysis: Fourier smoothing, imputation and regionalization (period 1985-2015)
        var f = g.MapGroup("/functional");
        f.MapGet("/smoothing/{code}", (string code, string variable, int? harmonics, FunctionalService s) =>
            s.GetSmoothingAsync(code, Parse(variable), harmonics ?? 3));
        f.MapGet("/imputation", (string variable, FunctionalService s) => s.GetImputationSummaryAsync(Parse(variable)));
        f.MapGet("/imputation/{code}", (string code, string variable, FunctionalService s) =>
            s.GetImputationAsync(code, Parse(variable)));
        f.MapGet("/imputation/{code}/export", async (string code, string variable, FunctionalService s) =>
            Results.File(System.Text.Encoding.UTF8.GetBytes(await s.ExportImputationCsvAsync(code, Parse(variable))),
                "text/csv", $"{code}_{variable}_imputado.csv"));
        f.MapGet("/discharge-origins", (FunctionalService s) => s.GetDischargeOriginsAsync());
        f.MapGet("/regionalization", (string variable, int? clusters, FunctionalService s) =>
            s.GetRegionalizationAsync(Parse(variable), clusters));

        // Digital repository
        g.MapGet("/documents", (string? category, string? objective, string? search, RepositoryService r) =>
            r.ListAsync(category, objective, search));
        g.MapPost("/documents", async (HttpRequest req, RepositoryService r) =>
        {
            var form = await req.ReadFormAsync();
            string? Opt(string k) => string.IsNullOrWhiteSpace(form[k]) ? null : form[k].ToString();
            var input = new DocumentInput(form["title"].ToString(), form["category"].ToString(),
                Opt("objective"), Opt("description"), Opt("authors"));
            var file = form.Files.GetFile("file");
            var doc = await r.CreateAsync(input,
                file is null ? null : new UploadedFile(file.FileName, file.OpenReadStream()), dataRoot);
            return Results.Created($"/api/documents/{doc.Id}", doc);
        }).DisableAntiforgery();
        g.MapDelete("/documents/{id:int}", async (int id, RepositoryService r) =>
        {
            await r.DeleteAsync(id, dataRoot);
            return Results.NoContent();
        });

        // Knowledge graph
        g.MapGet("/graph", (KnowledgeGraphService k) => k.GetGraphAsync());
        g.MapGet("/graph/nodes/{id}", (string id, KnowledgeGraphService k) => k.GetNeighborhoodAsync(id));
    }

    private static Variable Parse(string value) =>
        ParseOptional(value) ?? throw new ValidationError(InvalidVariable);

    private static Variable? ParseOptional(string? value) =>
        value is null ? null
        : Enum.TryParse<Variable>(value, ignoreCase: true, out var v) ? v
        : throw new ValidationError(InvalidVariable);

    private static readonly string InvalidVariable =
        $"La variable debe ser una de: {string.Join(", ", Enum.GetNames<Variable>().Select(JsonNamingPolicy.CamelCase.ConvertName))}.";
}
