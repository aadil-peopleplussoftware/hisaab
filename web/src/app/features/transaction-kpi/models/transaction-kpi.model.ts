import { Transaction } from '../../transactions/models/transaction.model';

export type TransactionKpiPeriodType = 'day' | 'last7' | 'last30' | 'days' | 'month' | 'year' | 'custom' | 'all';

export interface TransactionKpiFilterParams {
  periodType: TransactionKpiPeriodType;
  date?: string;
  month?: string;
  year?: number;
  startDate?: string;
  endDate?: string;
  days?: number;
}

export interface TransactionKpiSummary {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  savingsRatePercentage: number;
  totalTransactionCount: number;
  incomeTransactionCount: number;
  expenseTransactionCount: number;
  averageIncomePerTransaction: number;
  averageExpensePerTransaction: number;
  dailyAverageIncome: number;
  dailyAverageExpense: number;
  highestIncome: number;
  highestExpense: number;
  incomeToExpenseRatio: number;
  activeDaysCount: number;
  incomeDaysCount: number;
  expenseDaysCount: number;
}

export interface TransactionKpiTimePoint {
  key: string;
  label: string;
  income: number;
  expense: number;
  net: number;
  incomeCount: number;
  expenseCount: number;
  totalCount: number;
}

export interface TransactionKpiCategory {
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  amount: number;
  percentage: number;
  transactionCount: number;
  averageAmount: number;
}

export interface TransactionKpiResponse {
  periodLabel: string;
  periodType: string;
  startDate: string;
  endDate: string;
  totalDaysInPeriod: number;
  granularity: 'day' | 'month' | 'year';
  summary: TransactionKpiSummary;
  timeSeries: TransactionKpiTimePoint[];
  incomeCategories: TransactionKpiCategory[];
  expenseCategories: TransactionKpiCategory[];
  topIncomeTransactions: Transaction[];
  topExpenseTransactions: Transaction[];
}
