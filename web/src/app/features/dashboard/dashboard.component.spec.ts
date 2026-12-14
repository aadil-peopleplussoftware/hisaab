import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { DashboardComponent } from './dashboard.component';
import { DashboardResponse } from './models/dashboard.model';
import { RoleRightsService } from '../../core/services/role-rights.service';

const MOCK_DASHBOARD: DashboardResponse = {
  selectedMonth: 'December 2026',
  monthlyOverview: {
    month: '2026-12',
    totalIncome: 150000,
    formattedTotalIncome: '₹1,50,000.00',
    totalExpense: 45000,
    formattedTotalExpense: '₹45,000.00',
    netSavings: 105000,
    formattedNetSavings: '₹1,05,000.00',
    savingsRatePercentage: 70,
    transactionCount: 18
  },
  netWorth: {
    totalNetWorth: 2800000,
    formattedTotalNetWorth: '₹28,00,000.00',
    liquidCash: 300000,
    formattedLiquidCash: '₹3,00,000.00',
    investmentsValue: 1800000,
    formattedInvestmentsValue: '₹18,00,000.00',
    epfBalance: 600000,
    formattedEpfBalance: '₹6,00,000.00',
    loansReceivable: 150000,
    formattedLoansReceivable: '₹1,50,000.00',
    loansPayable: 50000,
    formattedLoansPayable: '₹50,000.00',
    totalAssets: 2850000,
    formattedTotalAssets: '₹28,50,000.00',
    totalLiabilities: 50000,
    formattedTotalLiabilities: '₹50,000.00'
  },
  monthlyTrends: [
    { month: '2026-10', monthLabel: 'Oct 2026', income: 120000, expense: 60000, netSavings: 60000 },
    { month: '2026-11', monthLabel: 'Nov 2026', income: 130000, expense: 50000, netSavings: 80000 },
    { month: '2026-12', monthLabel: 'Dec 2026', income: 150000, expense: 45000, netSavings: 105000 }
  ],
  topExpenseCategories: [
    {
      categoryId: 'cat-rent',
      categoryName: 'Rent & Housing',
      categoryIcon: 'home',
      categoryColor: '#ef4444',
      amount: 25000,
      formattedAmount: '₹25,000.00',
      percentage: 55.6
    },
    {
      categoryId: 'cat-food',
      categoryName: 'Groceries',
      categoryIcon: 'cart',
      categoryColor: '#f59e0b',
      amount: 20000,
      formattedAmount: '₹20,000.00',
      percentage: 44.4
    }
  ],
  topIncomeCategories: [
    {
      categoryId: 'cat-sal',
      categoryName: 'Salary',
      categoryIcon: 'wallet',
      categoryColor: '#10b981',
      amount: 150000,
      formattedAmount: '₹1,50,000.00',
      percentage: 100
    }
  ],
  upcomingLoanDues: [],
  recentTransactions: []
};

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  let httpMock: HttpTestingController;
  let roleRights: RoleRightsService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    roleRights = TestBed.inject(RoleRightsService);
    roleRights.isLoaded.set(true);
    roleRights.myRights.set({
      transactions: { module: 'Transactions', displayName: 'Transactions', description: '', canView: true, canCreate: true, canEdit: true, canDelete: true, canExport: true },
      investments: { module: 'Investments', displayName: 'Investments', description: '', canView: true, canCreate: true, canEdit: true, canDelete: true, canExport: true },
      epfo: { module: 'Epfo', displayName: 'Epfo', description: '', canView: true, canCreate: true, canEdit: true, canDelete: true, canExport: true },
      loans: { module: 'Loans', displayName: 'Loans', description: '', canView: true, canCreate: true, canEdit: true, canDelete: true, canExport: true },
      goals: { module: 'Goals', displayName: 'Goals', description: '', canView: true, canCreate: true, canEdit: true, canDelete: true, canExport: true },
      reports: { module: 'Reports', displayName: 'Reports', description: '', canView: true, canCreate: true, canEdit: true, canDelete: true, canExport: true }
    });

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    const initReq = httpMock.expectOne(r => r.url === '/api/v1/dashboard' && r.params.get('trendMonths') === '6');
    initReq.flush(MOCK_DASHBOARD);
    const goalsReq = httpMock.expectOne(r => r.url === '/api/v1/goals');
    goalsReq.flush({ goals: [] });
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should compute health score, runway, debt leverage, and sparklines from dashboard payload', () => {
    expect(component.healthScore().score).toBeGreaterThanOrEqual(80);
    expect(component.healthScore().label).toBe('Prime Health');
    expect(component.emergencyRunway()).toBeCloseTo(6.7, 1);
    expect(component.debtToAssetRatio()).toBeCloseTo(1.8, 1);
    expect(component.dailyBurnRate()).toBe(1500);
    expect(component.incomeDelta().pct).toBeCloseTo(15.4, 1);
    expect(component.incomeSparkline().linePath).toContain('M ');
  });

  it('should build SVG cashflow slots, best month, and donut slices', () => {
    const chart = component.cashflowChart();
    expect(chart.slots.length).toBe(3);
    expect(chart.bestMonth?.month).toBe('2026-12');
    expect(chart.totalPeriodNet).toBe(245000);
    expect(chart.netCurvePath).toContain('C ');

    expect(component.assetSlices().length).toBe(4);
    expect(component.expenseDonutSlices().length).toBe(2);
  });

  it('should reload 12-month trend and toggle area chart mode cleanly', () => {
    component.setCashflowChartMode('area');
    expect(component.cashflowChartMode()).toBe('area');

    component.setTrendMonths(12);
    const req12 = httpMock.expectOne(r => r.url === '/api/v1/dashboard' && r.params.get('trendMonths') === '12');
    req12.flush(MOCK_DASHBOARD);
    const goals12 = httpMock.expectOne(r => r.url === '/api/v1/goals');
    goals12.flush({ goals: [] });
    fixture.detectChanges();

    expect(component.trendMonths()).toBe(12);
  });

  it('should hide chart Y-axis values when income blur mode is enabled', () => {
    component.themeService.incomeBlurMode.set(true);
    fixture.detectChanges();

    const yAxisText = fixture.nativeElement.querySelector('.svg-axis-label.y-axis')?.textContent?.trim();
    expect(yAxisText).toBe('•••');

    component.themeService.incomeBlurMode.set(false);
  });
});
