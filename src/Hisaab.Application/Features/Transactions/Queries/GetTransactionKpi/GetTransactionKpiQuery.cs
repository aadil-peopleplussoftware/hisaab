using System.Globalization;
using Hisaab.Application.Common.Interfaces;
using Hisaab.Application.Common.Models;
using Hisaab.Application.Features.Transactions.DTOs;
using Hisaab.Domain.Entities;
using Hisaab.Domain.Enums;
using Hisaab.Domain.ValueObjects;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Hisaab.Application.Features.Transactions.Queries.GetTransactionKpi;

public record GetTransactionKpiQuery(
    string? PeriodType = "month",
    string? Date = null,
    string? Month = null,
    int? Year = null,
    DateTime? StartDate = null,
    DateTime? EndDate = null,
    int? Days = null
) : IRequest<Result<TransactionKpiResponseDto>>;

public class GetTransactionKpiQueryHandler : IRequestHandler<GetTransactionKpiQuery, Result<TransactionKpiResponseDto>>
{
    private readonly IApplicationDbContext _context;
    private readonly IDateTimeService _dateTimeService;

    public GetTransactionKpiQueryHandler(
        IApplicationDbContext context,
        IDateTimeService dateTimeService)
    {
        _context = context;
        _dateTimeService = dateTimeService;
    }

    public async Task<Result<TransactionKpiResponseDto>> Handle(GetTransactionKpiQuery request, CancellationToken cancellationToken)
    {
        var nowIst = _dateTimeService.NowInKolkata.Date;
        var period = (request.PeriodType ?? "month").Trim().ToLowerInvariant();

        DateTime selectedStartUtc;
        DateTime selectedEndUtc;
        string periodLabel;
        string normalizedPeriodType;

        switch (period)
        {
            case "all":
            case "all-time":
            case "lifetime":
            case "overall":
                selectedStartUtc = new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc);
                selectedEndUtc = DateTime.UtcNow.AddYears(10);
                periodLabel = "Overall (All Time)";
                normalizedPeriodType = "all";
                break;

            case "year":
                var targetYear = request.Year ?? nowIst.Year;
                if (!string.IsNullOrWhiteSpace(request.Month) && int.TryParse(request.Month, out var parsedYear) && parsedYear >= 1970)
                {
                    targetYear = parsedYear;
                }
                selectedStartUtc = new DateTime(targetYear, 1, 1, 0, 0, 0, DateTimeKind.Utc);
                selectedEndUtc = selectedStartUtc.AddYears(1);
                periodLabel = $"Year {targetYear}";
                normalizedPeriodType = "year";
                break;

            case "day":
            case "today":
                DateTime targetDay;
                if (period == "today")
                {
                    targetDay = nowIst;
                }
                else if (!string.IsNullOrWhiteSpace(request.Date) && DateTime.TryParse(request.Date, CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsedDay))
                {
                    targetDay = parsedDay.Date;
                }
                else
                {
                    targetDay = nowIst;
                }
                selectedStartUtc = DateTime.SpecifyKind(targetDay, DateTimeKind.Utc);
                selectedEndUtc = selectedStartUtc.AddDays(1);
                periodLabel = targetDay == nowIst
                    ? $"Today ({targetDay:dd MMM yyyy})"
                    : targetDay.ToString("dd MMM yyyy", CultureInfo.InvariantCulture);
                normalizedPeriodType = "day";
                break;

            case "last7":
                selectedEndUtc = DateTime.SpecifyKind(nowIst.AddDays(1), DateTimeKind.Utc);
                selectedStartUtc = DateTime.SpecifyKind(nowIst.AddDays(-6), DateTimeKind.Utc);
                periodLabel = $"Last 7 Days ({selectedStartUtc:dd MMM} – {nowIst:dd MMM yyyy})";
                normalizedPeriodType = "last7";
                break;

            case "last30":
                selectedEndUtc = DateTime.SpecifyKind(nowIst.AddDays(1), DateTimeKind.Utc);
                selectedStartUtc = DateTime.SpecifyKind(nowIst.AddDays(-29), DateTimeKind.Utc);
                periodLabel = $"Last 30 Days ({selectedStartUtc:dd MMM} – {nowIst:dd MMM yyyy})";
                normalizedPeriodType = "last30";
                break;

            case "days":
                var dayCount = Math.Clamp(request.Days ?? 7, 1, 3650);
                selectedEndUtc = DateTime.SpecifyKind(nowIst.AddDays(1), DateTimeKind.Utc);
                selectedStartUtc = DateTime.SpecifyKind(nowIst.AddDays(-(dayCount - 1)), DateTimeKind.Utc);
                periodLabel = dayCount == 1
                    ? $"Today ({nowIst:dd MMM yyyy})"
                    : $"Last {dayCount} Days ({selectedStartUtc:dd MMM} – {nowIst:dd MMM yyyy})";
                normalizedPeriodType = "days";
                break;

            case "custom":
                var customStart = request.StartDate?.Date ?? nowIst.AddDays(-29);
                var customEnd = request.EndDate?.Date ?? nowIst;
                if (customStart > customEnd)
                {
                    (customStart, customEnd) = (customEnd, customStart);
                }
                selectedStartUtc = DateTime.SpecifyKind(customStart, DateTimeKind.Utc);
                selectedEndUtc = DateTime.SpecifyKind(customEnd.AddDays(1), DateTimeKind.Utc);
                periodLabel = $"{customStart:dd MMM yyyy} – {customEnd:dd MMM yyyy}";
                normalizedPeriodType = "custom";
                break;

            case "month":
            default:
                var targetMonthStr = string.IsNullOrWhiteSpace(request.Month)
                    ? nowIst.ToString("yyyy-MM", CultureInfo.InvariantCulture)
                    : request.Month.Trim();

                if (DateTime.TryParseExact(targetMonthStr, "yyyy-MM", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsedMonth))
                {
                    selectedStartUtc = new DateTime(parsedMonth.Year, parsedMonth.Month, 1, 0, 0, 0, DateTimeKind.Utc);
                }
                else
                {
                    selectedStartUtc = new DateTime(nowIst.Year, nowIst.Month, 1, 0, 0, 0, DateTimeKind.Utc);
                }
                selectedEndUtc = selectedStartUtc.AddMonths(1);
                periodLabel = selectedStartUtc.ToString("MMMM yyyy", CultureInfo.InvariantCulture);
                normalizedPeriodType = "month";
                break;
        }

        // Strictly query ONLY Transactions within the selected date window
        var transactions = await _context.Transactions
            .AsNoTracking()
            .Include(t => t.Category)
            .Where(t => t.TransactionDate >= selectedStartUtc && t.TransactionDate < selectedEndUtc)
            .OrderByDescending(t => t.TransactionDate)
            .ThenByDescending(t => t.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var incomeTxns = transactions.Where(t => t.Type == TransactionType.Income).ToList();
        var expenseTxns = transactions.Where(t => t.Type == TransactionType.Expense).ToList();

        var totalIncome = incomeTxns.Sum(t => t.Amount);
        var totalExpense = expenseTxns.Sum(t => t.Amount);
        var netBalance = totalIncome - totalExpense;
        var savingsRate = totalIncome > 0 ? Math.Round((netBalance / totalIncome) * 100m, 2) : 0m;

        var totalCount = transactions.Count;
        var incomeCount = incomeTxns.Count;
        var expenseCount = expenseTxns.Count;

        var avgIncomePerTxn = incomeCount > 0 ? Math.Round(totalIncome / incomeCount, 2) : 0m;
        var avgExpensePerTxn = expenseCount > 0 ? Math.Round(totalExpense / expenseCount, 2) : 0m;

        var highestIncome = incomeCount > 0 ? incomeTxns.Max(t => t.Amount) : 0m;
        var highestExpense = expenseCount > 0 ? expenseTxns.Max(t => t.Amount) : 0m;
        var incomeToExpenseRatio = totalExpense > 0
            ? Math.Round(totalIncome / totalExpense, 2)
            : (totalIncome > 0 ? 999.99m : 0m);

        var effectiveStartDate = normalizedPeriodType == "all"
            ? (transactions.Count > 0 ? transactions.Min(t => t.TransactionDate).Date : nowIst)
            : selectedStartUtc.Date;
        var effectiveEndDate = normalizedPeriodType == "all"
            ? (transactions.Count > 0 ? transactions.Max(t => t.TransactionDate).Date : nowIst)
            : selectedEndUtc.AddDays(-1).Date;

        var totalDaysInPeriod = Math.Max(1, (int)(effectiveEndDate - effectiveStartDate).TotalDays + 1);

        var dailyAvgIncome = Math.Round(totalIncome / totalDaysInPeriod, 2);
        var dailyAvgExpense = Math.Round(totalExpense / totalDaysInPeriod, 2);

        var activeDaysCount = transactions.Select(t => t.TransactionDate.Date).Distinct().Count();
        var incomeDaysCount = incomeTxns.Select(t => t.TransactionDate.Date).Distinct().Count();
        var expenseDaysCount = expenseTxns.Select(t => t.TransactionDate.Date).Distinct().Count();

        var summary = new TransactionKpiSummaryDto(
            totalIncome,
            totalExpense,
            netBalance,
            savingsRate,
            totalCount,
            incomeCount,
            expenseCount,
            avgIncomePerTxn,
            avgExpensePerTxn,
            dailyAvgIncome,
            dailyAvgExpense,
            highestIncome,
            highestExpense,
            incomeToExpenseRatio,
            activeDaysCount,
            incomeDaysCount,
            expenseDaysCount
        );

        var (granularity, timeSeries) = BuildTimeSeries(
            normalizedPeriodType,
            effectiveStartDate,
            effectiveEndDate,
            totalDaysInPeriod,
            transactions
        );

        var incomeCategories = BuildCategoryBreakdown(incomeTxns, totalIncome, "#10b981");
        var expenseCategories = BuildCategoryBreakdown(expenseTxns, totalExpense, "#ef4444");

        var topIncome = incomeTxns
            .OrderByDescending(t => t.Amount)
            .ThenByDescending(t => t.TransactionDate)
            .Take(5)
            .Select(MapTransactionDto)
            .ToList();

        var topExpense = expenseTxns
            .OrderByDescending(t => t.Amount)
            .ThenByDescending(t => t.TransactionDate)
            .Take(5)
            .Select(MapTransactionDto)
            .ToList();

        var response = new TransactionKpiResponseDto(
            periodLabel,
            normalizedPeriodType,
            effectiveStartDate,
            effectiveEndDate,
            totalDaysInPeriod,
            granularity,
            summary,
            timeSeries,
            incomeCategories,
            expenseCategories,
            topIncome,
            topExpense
        );

        return Result<TransactionKpiResponseDto>.Success(response);
    }

    private static (string Granularity, List<TransactionKpiTimePointDto> Points) BuildTimeSeries(
        string periodType,
        DateTime startDate,
        DateTime endDate,
        int totalDaysInPeriod,
        List<Transaction> transactions)
    {
        if (periodType == "day")
        {
            var inc = transactions.Where(t => t.Type == TransactionType.Income).ToList();
            var exp = transactions.Where(t => t.Type == TransactionType.Expense).ToList();
            var incSum = inc.Sum(t => t.Amount);
            var expSum = exp.Sum(t => t.Amount);

            return ("day", new List<TransactionKpiTimePointDto>
            {
                new(
                    startDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    startDate.ToString("dd MMM yyyy", CultureInfo.InvariantCulture),
                    incSum,
                    expSum,
                    incSum - expSum,
                    inc.Count,
                    exp.Count,
                    transactions.Count
                )
            });
        }

        // Daily granularity for month, last7, last30, days, or custom ranges up to 92 days
        if (periodType != "year" && periodType != "all" && totalDaysInPeriod <= 92)
        {
            var byDay = transactions
                .GroupBy(t => t.TransactionDate.Date)
                .ToDictionary(g => g.Key, g => g.ToList());

            var points = new List<TransactionKpiTimePointDto>(totalDaysInPeriod);
            for (var d = startDate; d <= endDate; d = d.AddDays(1))
            {
                byDay.TryGetValue(d, out var dayTxns);
                var incCount = dayTxns?.Count(t => t.Type == TransactionType.Income) ?? 0;
                var expCount = dayTxns?.Count(t => t.Type == TransactionType.Expense) ?? 0;
                var incSum = dayTxns?.Where(t => t.Type == TransactionType.Income).Sum(t => t.Amount) ?? 0m;
                var expSum = dayTxns?.Where(t => t.Type == TransactionType.Expense).Sum(t => t.Amount) ?? 0m;

                points.Add(new TransactionKpiTimePointDto(
                    d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    totalDaysInPeriod <= 14
                        ? d.ToString("dd MMM", CultureInfo.InvariantCulture)
                        : d.ToString("dd", CultureInfo.InvariantCulture),
                    incSum,
                    expSum,
                    incSum - expSum,
                    incCount,
                    expCount,
                    incCount + expCount
                ));
            }
            return ("day", points);
        }

        // Check month span for year / all / long custom ranges
        var startMonth = new DateTime(startDate.Year, startDate.Month, 1);
        var endMonth = new DateTime(endDate.Year, endDate.Month, 1);
        var monthSpan = ((endMonth.Year - startMonth.Year) * 12) + (endMonth.Month - startMonth.Month) + 1;

        if (periodType == "year" || monthSpan <= 24)
        {
            var byMonth = transactions
                .GroupBy(t => new DateTime(t.TransactionDate.Year, t.TransactionDate.Month, 1))
                .ToDictionary(g => g.Key, g => g.ToList());

            var points = new List<TransactionKpiTimePointDto>(Math.Max(1, monthSpan));
            for (var m = startMonth; m <= endMonth; m = m.AddMonths(1))
            {
                byMonth.TryGetValue(m, out var monthTxns);
                var incCount = monthTxns?.Count(t => t.Type == TransactionType.Income) ?? 0;
                var expCount = monthTxns?.Count(t => t.Type == TransactionType.Expense) ?? 0;
                var incSum = monthTxns?.Where(t => t.Type == TransactionType.Income).Sum(t => t.Amount) ?? 0m;
                var expSum = monthTxns?.Where(t => t.Type == TransactionType.Expense).Sum(t => t.Amount) ?? 0m;

                points.Add(new TransactionKpiTimePointDto(
                    m.ToString("yyyy-MM", CultureInfo.InvariantCulture),
                    monthSpan <= 12
                        ? m.ToString("MMM", CultureInfo.InvariantCulture)
                        : m.ToString("MMM yy", CultureInfo.InvariantCulture),
                    incSum,
                    expSum,
                    incSum - expSum,
                    incCount,
                    expCount,
                    incCount + expCount
                ));
            }
            return ("month", points);
        }

        // Yearly granularity for multi-year All Time (> 24 months)
        var byYear = transactions
            .GroupBy(t => t.TransactionDate.Year)
            .ToDictionary(g => g.Key, g => g.ToList());

        var yearPoints = new List<TransactionKpiTimePointDto>();
        for (var y = startDate.Year; y <= endDate.Year; y++)
        {
            byYear.TryGetValue(y, out var yearTxns);
            var incCount = yearTxns?.Count(t => t.Type == TransactionType.Income) ?? 0;
            var expCount = yearTxns?.Count(t => t.Type == TransactionType.Expense) ?? 0;
            var incSum = yearTxns?.Where(t => t.Type == TransactionType.Income).Sum(t => t.Amount) ?? 0m;
            var expSum = yearTxns?.Where(t => t.Type == TransactionType.Expense).Sum(t => t.Amount) ?? 0m;

            yearPoints.Add(new TransactionKpiTimePointDto(
                y.ToString(CultureInfo.InvariantCulture),
                y.ToString(CultureInfo.InvariantCulture),
                incSum,
                expSum,
                incSum - expSum,
                incCount,
                expCount,
                incCount + expCount
            ));
        }

        return ("year", yearPoints);
    }

    private static List<TransactionKpiCategoryDto> BuildCategoryBreakdown(
        List<Transaction> txns,
        decimal totalAmount,
        string defaultColor)
    {
        return txns
            .GroupBy(t => new
            {
                Id = t.CategoryId,
                Name = t.Category != null ? t.Category.Name : "Uncategorized",
                Icon = t.Category != null ? t.Category.Icon : "tag",
                Color = t.Category != null && !string.IsNullOrWhiteSpace(t.Category.Color) ? t.Category.Color : defaultColor
            })
            .Select(g =>
            {
                var amt = g.Sum(x => x.Amount);
                var count = g.Count();
                var pct = totalAmount > 0 ? Math.Round((amt / totalAmount) * 100m, 1) : 0m;
                var avg = count > 0 ? Math.Round(amt / count, 2) : 0m;
                return new TransactionKpiCategoryDto(
                    g.Key.Id,
                    g.Key.Name,
                    g.Key.Icon,
                    g.Key.Color,
                    amt,
                    pct,
                    count,
                    avg
                );
            })
            .OrderByDescending(c => c.Amount)
            .ThenByDescending(c => c.TransactionCount)
            .ToList();
    }

    private static TransactionDto MapTransactionDto(Transaction t) => new(
        t.Id,
        t.Type,
        t.Amount,
        new Money(t.Amount, "INR").ToIndianFormat(),
        t.CategoryId,
        t.Category?.Name ?? "Uncategorized",
        t.Category?.Icon ?? "tag",
        t.Category?.Color ?? "#4f46e5",
        t.TransactionDate,
        t.Note,
        t.AttachmentId,
        t.AttachmentUrl,
        t.AttachmentFileName,
        t.AttachmentFileType,
        t.AttachmentFileSize
    );
}
