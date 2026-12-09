using Hisaab.Domain.Enums;

namespace Hisaab.Application.Features.Transactions.DTOs;

public record TransactionKpiSummaryDto(
    decimal TotalIncome,
    decimal TotalExpense,
    decimal NetBalance,
    decimal SavingsRatePercentage,
    int TotalTransactionCount,
    int IncomeTransactionCount,
    int ExpenseTransactionCount,
    decimal AverageIncomePerTransaction,
    decimal AverageExpensePerTransaction,
    decimal DailyAverageIncome,
    decimal DailyAverageExpense,
    decimal HighestIncome,
    decimal HighestExpense,
    decimal IncomeToExpenseRatio,
    int ActiveDaysCount,
    int IncomeDaysCount,
    int ExpenseDaysCount
);

public record TransactionKpiTimePointDto(
    string Key,
    string Label,
    decimal Income,
    decimal Expense,
    decimal Net,
    int IncomeCount,
    int ExpenseCount,
    int TotalCount
);

public record TransactionKpiCategoryDto(
    Guid CategoryId,
    string CategoryName,
    string CategoryIcon,
    string CategoryColor,
    decimal Amount,
    decimal Percentage,
    int TransactionCount,
    decimal AverageAmount
);

public record TransactionKpiResponseDto(
    string PeriodLabel,
    string PeriodType,
    DateTime StartDate,
    DateTime EndDate,
    int TotalDaysInPeriod,
    string Granularity,
    TransactionKpiSummaryDto Summary,
    List<TransactionKpiTimePointDto> TimeSeries,
    List<TransactionKpiCategoryDto> IncomeCategories,
    List<TransactionKpiCategoryDto> ExpenseCategories,
    List<TransactionDto> TopIncomeTransactions,
    List<TransactionDto> TopExpenseTransactions
);
