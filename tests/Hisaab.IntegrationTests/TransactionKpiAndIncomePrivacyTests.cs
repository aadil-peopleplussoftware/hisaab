using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Hisaab.Application.Features.Auth.DTOs;
using Hisaab.Application.Features.Categories.DTOs;
using Hisaab.Application.Features.Transactions.DTOs;
using Hisaab.Domain.Enums;
using Xunit;

namespace Hisaab.IntegrationTests;

public class TransactionKpiAndIncomePrivacyTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public TransactionKpiAndIncomePrivacyTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task TransactionKpi_FiltersByDatePeriods_And_PersistsIncomePrivacyFlag()
    {
        var client = _factory.CreateClient();

        // 1. Register test user
        var email = $"kpi_user_{Guid.NewGuid()}@hisaab.com";
        var regResp = await client.PostAsJsonAsync("/api/v1/auth/register", new
        {
            Email = email,
            Password = "P@ssword123!",
            FullName = "KPI Tester"
        });
        regResp.StatusCode.Should().Be(HttpStatusCode.OK);
        var auth = await regResp.Content.ReadFromJsonAsync<AuthResponseDto>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth!.AccessToken);

        // 2. Fetch categories (Income & Expense)
        var catResp = await client.GetAsync("/api/v1/categories");
        catResp.StatusCode.Should().Be(HttpStatusCode.OK);
        var categories = await catResp.Content.ReadFromJsonAsync<List<CategoryDto>>();
        categories.Should().NotBeNullOrEmpty();

        var incomeCat = categories!.FirstOrDefault(c => c.Type == TransactionType.Income) ?? categories.First();
        var expenseCat = categories.FirstOrDefault(c => c.Type == TransactionType.Expense) ?? categories.First();

        // 3. Seed transactions in different dates (2026-06-10, 2026-06-15, and 2025-05-05)
        var txns = new[]
        {
            new { Type = TransactionType.Income, Amount = 80000m, CategoryId = incomeCat.Id, TransactionDate = new DateTime(2026, 6, 10, 0, 0, 0, DateTimeKind.Utc), Note = "June Salary" },
            new { Type = TransactionType.Expense, Amount = 12000m, CategoryId = expenseCat.Id, TransactionDate = new DateTime(2026, 6, 10, 0, 0, 0, DateTimeKind.Utc), Note = "June Rent" },
            new { Type = TransactionType.Expense, Amount = 3000m, CategoryId = expenseCat.Id, TransactionDate = new DateTime(2026, 6, 15, 0, 0, 0, DateTimeKind.Utc), Note = "Groceries" },
            new { Type = TransactionType.Income, Amount = 50000m, CategoryId = incomeCat.Id, TransactionDate = new DateTime(2025, 5, 5, 0, 0, 0, DateTimeKind.Utc), Note = "Last Year Bonus" }
        };

        foreach (var t in txns)
        {
            var r = await client.PostAsJsonAsync("/api/v1/transactions", t);
            r.StatusCode.Should().Be(HttpStatusCode.Created);
        }

        // 4. Query Month KPI (2026-06)
        var monthResp = await client.GetAsync("/api/v1/transactions/kpi?periodType=month&month=2026-06");
        monthResp.StatusCode.Should().Be(HttpStatusCode.OK);
        var monthKpi = await monthResp.Content.ReadFromJsonAsync<TransactionKpiResponseDto>();
        monthKpi.Should().NotBeNull();
        monthKpi!.Summary.TotalIncome.Should().Be(80000m);
        monthKpi.Summary.TotalExpense.Should().Be(15000m);
        monthKpi.Summary.NetBalance.Should().Be(65000m);
        monthKpi.Summary.TotalTransactionCount.Should().Be(3);
        monthKpi.Summary.IncomeTransactionCount.Should().Be(1);
        monthKpi.Summary.ExpenseTransactionCount.Should().Be(2);
        monthKpi.Granularity.Should().Be("day");
        monthKpi.TimeSeries.Should().HaveCount(30);

        // 5. Query Day KPI (2026-06-10)
        var dayResp = await client.GetAsync("/api/v1/transactions/kpi?periodType=day&date=2026-06-10");
        dayResp.StatusCode.Should().Be(HttpStatusCode.OK);
        var dayKpi = await dayResp.Content.ReadFromJsonAsync<TransactionKpiResponseDto>();
        dayKpi!.Summary.TotalIncome.Should().Be(80000m);
        dayKpi.Summary.TotalExpense.Should().Be(12000m);
        dayKpi.Summary.TotalTransactionCount.Should().Be(2);

        // 6. Query Year KPI (2025)
        var yearResp = await client.GetAsync("/api/v1/transactions/kpi?periodType=year&year=2025");
        yearResp.StatusCode.Should().Be(HttpStatusCode.OK);
        var yearKpi = await yearResp.Content.ReadFromJsonAsync<TransactionKpiResponseDto>();
        yearKpi!.Summary.TotalIncome.Should().Be(50000m);
        yearKpi.Summary.TotalExpense.Should().Be(0m);
        yearKpi.Summary.TotalTransactionCount.Should().Be(1);
        yearKpi.Granularity.Should().Be("month");

        // 7. Query Overall (All Time) KPI
        var allResp = await client.GetAsync("/api/v1/transactions/kpi?periodType=all");
        allResp.StatusCode.Should().Be(HttpStatusCode.OK);
        var allKpi = await allResp.Content.ReadFromJsonAsync<TransactionKpiResponseDto>();
        allKpi!.Summary.TotalIncome.Should().Be(130000m);
        allKpi.Summary.TotalExpense.Should().Be(15000m);
        allKpi.Summary.TotalTransactionCount.Should().Be(4);

        // 8. Income Privacy Flag GET -> PUT true -> GET preferences -> PUT false
        var initPriv = await client.GetFromJsonAsync<JsonElement>("/api/v1/settings/income-privacy");
        initPriv.GetProperty("hideIncomeAmounts").GetBoolean().Should().BeFalse();

        var putOn = await client.PutAsJsonAsync("/api/v1/settings/income-privacy", new { HideIncomeAmounts = true });
        putOn.StatusCode.Should().Be(HttpStatusCode.OK);
        var onJson = await putOn.Content.ReadFromJsonAsync<JsonElement>();
        onJson.GetProperty("hideIncomeAmounts").GetBoolean().Should().BeTrue();

        var profile = await client.GetFromJsonAsync<UserProfileDto>("/api/v1/settings/preferences");
        profile!.HideIncomeAmounts.Should().BeTrue();

        var putOff = await client.PutAsJsonAsync("/api/v1/settings/income-privacy", new { HideIncomeAmounts = false });
        putOff.StatusCode.Should().Be(HttpStatusCode.OK);
        var offJson = await putOff.Content.ReadFromJsonAsync<JsonElement>();
        offJson.GetProperty("hideIncomeAmounts").GetBoolean().Should().BeFalse();
    }
}
