import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { DashboardService, PeriodFilterParams } from './services/dashboard.service';
import {
  CategoryBreakdownItem,
  DashboardResponse,
  MonthlyTrend
} from './models/dashboard.model';
import { GoalsService } from '../goals/services/goals.service';
import { Goal, GoalStatus } from '../goals/models/goal.model';
import { InrCurrencyPipe } from '../../shared/pipes/inr-currency.pipe';
import { PeriodFilterComponent } from '../../shared/components/period-filter/period-filter.component';
import { RoleRightsService } from '../../core/services/role-rights.service';
import { ThemeService } from '../../core/services/theme.service';

export interface SparklineGeometry {
  linePath: string;
  areaPath: string;
  lastX: number;
  lastY: number;
}

export interface MomDelta {
  pct: number | null;
  direction: 'up' | 'down' | 'flat';
  label: string;
}

export interface CashflowChartSlot {
  point: MonthlyTrend;
  index: number;
  xCenter: number;
  hitX: number;
  hitWidth: number;
  barWidth: number;
  incomeX: number;
  incomeY: number;
  incomeH: number;
  expenseX: number;
  expenseY: number;
  expenseH: number;
  netY: number;
  savingsRate: number;
  shortLabel: string;
}

export interface DonutSlice {
  key: string;
  label: string;
  amount: number;
  percentage: number;
  color: string;
  route: string;
  dashArray: string;
  dashOffset: number;
}

export interface ExpenseDonutSlice {
  category: CategoryBreakdownItem;
  dashArray: string;
  dashOffset: number;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, InrCurrencyPipe, PeriodFilterComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  readonly Math = Math;
  private readonly dashboardService = inject(DashboardService);
  private readonly goalsService = inject(GoalsService);
  public readonly roleRightsService = inject(RoleRightsService);
  public readonly themeService = inject(ThemeService);

  readonly selectedMonth = signal<string>(this.getCurrentMonthString());
  readonly periodFilter = signal<PeriodFilterParams>({
    periodType: 'month',
    month: this.getCurrentMonthString()
  });
  readonly trendMonths = signal<6 | 12>(6);
  readonly cashflowChartMode = signal<'combo' | 'area'>('combo');

  readonly dashboardData = signal<DashboardResponse | null>(null);
  readonly activeGoals = signal<Goal[]>([]);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  // Interactive hover signals
  readonly hoveredTrendIndex = signal<number | null>(null);
  readonly hoveredAssetKey = signal<string | null>(null);
  readonly hoveredExpenseCatId = signal<string | null>(null);

  // Cashflow SVG dimensions
  readonly cashChartWidth = 760;
  readonly cashChartHeight = 276;
  readonly cashPlotTop = 22;
  readonly cashPlotBottom = 232;
  readonly cashPlotLeft = 60;
  readonly cashPlotRight = 742;

  // Donut geometry constants
  readonly assetDonutCircumference = 2 * Math.PI * 64; // ~402.12
  readonly expenseDonutCircumference = 2 * Math.PI * 52; // ~326.73
  readonly healthArcCircumference = 2 * Math.PI * 44; // ~276.46

  // =========================================================================
  // COMPUTED ANALYTICS, SPARKLINES & INTERACTIVE CHARTS
  // =========================================================================

  readonly emergencyRunway = computed(() => {
    const d = this.dashboardData();
    if (!d) return 0;
    return this.getEmergencyRunway(d);
  });

  readonly debtToAssetRatio = computed(() => {
    const d = this.dashboardData();
    if (!d) return 0;
    return this.getDebtToAssetRatio(d);
  });

  readonly milestoneData = computed(() => {
    const d = this.dashboardData();
    return this.getMilestoneData(d?.netWorth.totalNetWorth ?? 0);
  });

  readonly healthScore = computed(() => {
    const d = this.dashboardData();
    const arcLen = this.healthArcCircumference * 0.72;
    if (!d) {
      return {
        score: 0,
        label: 'Calculating',
        colorClass: 'health-good',
        arcLen,
        strokeDashArray: `${arcLen} ${this.healthArcCircumference}`,
        fillDashArray: `0 ${this.healthArcCircumference}`
      };
    }
    const info = this.getHealthScore(d);
    const filled = (info.score / 100) * arcLen;
    return {
      ...info,
      arcLen,
      strokeDashArray: `${arcLen} ${this.healthArcCircumference}`,
      fillDashArray: `${filled} ${this.healthArcCircumference}`
    };
  });

  readonly dailyBurnRate = computed(() => {
    const d = this.dashboardData();
    if (!d || d.monthlyOverview.totalExpense <= 0) return 0;
    return Math.round(d.monthlyOverview.totalExpense / 30);
  });

  readonly incomeExpenseRatio = computed(() => {
    const d = this.dashboardData();
    if (!d) return 0;
    if (d.monthlyOverview.totalExpense <= 0) {
      return d.monthlyOverview.totalIncome > 0 ? 99 : 0;
    }
    return Math.round((d.monthlyOverview.totalIncome / d.monthlyOverview.totalExpense) * 100) / 100;
  });

  readonly incomeDelta = computed<MomDelta>(() =>
    this.computeMomDelta(this.dashboardData()?.monthlyTrends.map(t => t.income) ?? [], false)
  );

  readonly expenseDelta = computed<MomDelta>(() =>
    this.computeMomDelta(this.dashboardData()?.monthlyTrends.map(t => t.expense) ?? [], true)
  );

  readonly netDelta = computed<MomDelta>(() =>
    this.computeMomDelta(this.dashboardData()?.monthlyTrends.map(t => t.netSavings) ?? [], false)
  );

  readonly incomeSparkline = computed<SparklineGeometry>(() =>
    this.buildSparkline(this.dashboardData()?.monthlyTrends.map(t => t.income) ?? [])
  );

  readonly expenseSparkline = computed<SparklineGeometry>(() =>
    this.buildSparkline(this.dashboardData()?.monthlyTrends.map(t => t.expense) ?? [])
  );

  readonly netSparkline = computed<SparklineGeometry>(() =>
    this.buildSparkline(this.dashboardData()?.monthlyTrends.map(t => t.netSavings) ?? [])
  );

  readonly cashflowChart = computed(() => {
    const trends = this.dashboardData()?.monthlyTrends ?? [];
    const plotW = this.cashPlotRight - this.cashPlotLeft;
    const plotH = this.cashPlotBottom - this.cashPlotTop;

    if (trends.length === 0) {
      return {
        yZero: this.cashPlotBottom,
        gridLines: [] as { y: number; value: number; isZero: boolean }[],
        slots: [] as CashflowChartSlot[],
        netCurvePath: '',
        netAreaPath: '',
        incomeCurvePath: '',
        incomeAreaPath: '',
        expenseCurvePath: '',
        expenseAreaPath: '',
        bestMonth: null as MonthlyTrend | null,
        avgMonthlySavings: 0,
        totalPeriodNet: 0
      };
    }

    let maxPos = 0;
    let minNeg = 0;
    for (const t of trends) {
      if (t.income > maxPos) maxPos = t.income;
      if (t.expense > maxPos) maxPos = t.expense;
      if (t.netSavings > maxPos) maxPos = t.netSavings;
      if (t.netSavings < minNeg) minNeg = t.netSavings;
    }

    const paddedMax = maxPos > 0 ? maxPos * 1.14 : 1000;
    const paddedMin = minNeg < 0 ? minNeg * 1.18 : 0;
    const totalSpan = Math.max(1, paddedMax - paddedMin);

    const toY = (val: number): number =>
      this.cashPlotBottom - ((val - paddedMin) / totalSpan) * plotH;

    const yZero = toY(0);

    // 4 clean horizontal gridlines + zero baseline if needed
    const steps = minNeg < 0 ? [paddedMin, 0, paddedMax * 0.5, paddedMax] : [0, paddedMax * 0.33, paddedMax * 0.66, paddedMax];
    const gridLines = steps.map(value => ({
      y: toY(value),
      value: Math.round(value),
      isZero: Math.abs(value) < 0.01
    }));

    const slotWidth = plotW / trends.length;
    const barWidth = Math.max(8, Math.min(20, slotWidth * 0.28));
    const barGap = Math.max(3, Math.min(6, barWidth * 0.3));

    const slots: CashflowChartSlot[] = trends.map((point, index) => {
      const xCenter = this.cashPlotLeft + slotWidth * (index + 0.5);
      const incomeY = toY(Math.max(0, point.income));
      const expenseY = toY(Math.max(0, point.expense));
      const incomeH = point.income > 0 ? Math.max(3, yZero - incomeY) : 0;
      const expenseH = point.expense > 0 ? Math.max(3, yZero - expenseY) : 0;
      const netY = toY(point.netSavings);
      const savingsRate =
        point.income > 0 ? Math.round(((point.income - point.expense) / point.income) * 1000) / 10 : 0;

      return {
        point,
        index,
        xCenter,
        hitX: this.cashPlotLeft + slotWidth * index,
        hitWidth: slotWidth,
        barWidth,
        incomeX: xCenter - barWidth - barGap / 2,
        incomeY: yZero - incomeH,
        incomeH,
        expenseX: xCenter + barGap / 2,
        expenseY: yZero - expenseH,
        expenseH,
        netY,
        savingsRate,
        shortLabel: this.formatShortMonthLabel(point.monthLabel, trends.length > 7)
      };
    });

    const netPoints = slots.map(s => ({ x: s.xCenter, y: s.netY }));
    const incPoints = slots.map(s => ({ x: s.xCenter, y: s.incomeY }));
    const expPoints = slots.map(s => ({ x: s.xCenter, y: s.expenseY }));

    const netCurvePath = this.buildSmoothSvgPath(netPoints);
    const incomeCurvePath = this.buildSmoothSvgPath(incPoints);
    const expenseCurvePath = this.buildSmoothSvgPath(expPoints);

    const netAreaPath = this.closeSvgArea(netCurvePath, netPoints, yZero);
    const incomeAreaPath = this.closeSvgArea(incomeCurvePath, incPoints, yZero);
    const expenseAreaPath = this.closeSvgArea(expenseCurvePath, expPoints, yZero);

    let bestMonth: MonthlyTrend | null = null;
    let totalPeriodNet = 0;
    for (const t of trends) {
      totalPeriodNet += t.netSavings;
      if (!bestMonth || t.netSavings > bestMonth.netSavings) {
        bestMonth = t;
      }
    }

    return {
      yZero,
      gridLines,
      slots,
      netCurvePath,
      netAreaPath,
      incomeCurvePath,
      incomeAreaPath,
      expenseCurvePath,
      expenseAreaPath,
      bestMonth,
      avgMonthlySavings: Math.round(totalPeriodNet / trends.length),
      totalPeriodNet
    };
  });

  readonly hoveredTrendSlot = computed<CashflowChartSlot | null>(() => {
    const idx = this.hoveredTrendIndex();
    if (idx === null) return null;
    return this.cashflowChart().slots[idx] ?? null;
  });

  readonly assetSlices = computed<DonutSlice[]>(() => {
    const d = this.dashboardData();
    if (!d) return [];
    const nw = d.netWorth;

    const rawItems = [
      {
        key: 'cash',
        label: 'Liquid Cash',
        amount: Math.max(0, nw.liquidCash),
        color: 'var(--color-income)',
        route: '/transactions',
        visible: this.roleRightsService.canView('Transactions')
      },
      {
        key: 'investments',
        label: 'Investments',
        amount: Math.max(0, nw.investmentsValue),
        color: 'var(--color-investment)',
        route: '/investments',
        visible: this.roleRightsService.canView('Investments')
      },
      {
        key: 'epf',
        label: 'EPF Retirement',
        amount: Math.max(0, nw.epfBalance),
        color: 'var(--color-epf)',
        route: '/epfo',
        visible: this.roleRightsService.canView('Epfo')
      },
      {
        key: 'receivable',
        label: 'Loans Receivable',
        amount: Math.max(0, nw.loansReceivable),
        color: 'var(--color-loan)',
        route: '/loans',
        visible: this.roleRightsService.canView('Loans')
      }
    ].filter(item => item.visible);

    const totalPositiveAssets = rawItems.reduce((sum, item) => sum + item.amount, 0);
    if (totalPositiveAssets <= 0) {
      return rawItems.map(item => ({
        key: item.key,
        label: item.label,
        amount: item.amount,
        percentage: 0,
        color: item.color,
        route: item.route,
        dashArray: `0 ${this.assetDonutCircumference}`,
        dashOffset: 0
      }));
    }

    const activeCount = rawItems.filter(i => i.amount > 0).length;
    const gap = activeCount > 1 ? 3 : 0;
    let cumulative = 0;

    return rawItems.map(item => {
      const pct = Math.round((item.amount / totalPositiveAssets) * 1000) / 10;
      const arc = (item.amount / totalPositiveAssets) * this.assetDonutCircumference;
      const visibleArc = arc > gap ? arc - gap : arc;
      const slice: DonutSlice = {
        key: item.key,
        label: item.label,
        amount: item.amount,
        percentage: pct,
        color: item.color,
        route: item.route,
        dashArray: `${visibleArc} ${this.assetDonutCircumference}`,
        dashOffset: -cumulative
      };
      cumulative += arc;
      return slice;
    });
  });

  readonly hoveredAssetSlice = computed<DonutSlice | null>(() => {
    const key = this.hoveredAssetKey();
    if (!key) return null;
    return this.assetSlices().find(s => s.key === key) ?? null;
  });

  readonly expenseDonutSlices = computed<ExpenseDonutSlice[]>(() => {
    const cats = this.dashboardData()?.topExpenseCategories ?? [];
    const total = cats.reduce((sum, c) => sum + Math.max(0, c.amount), 0);
    if (total <= 0) return [];

    const activeCount = cats.filter(c => c.amount > 0).length;
    const gap = activeCount > 1 ? 2.5 : 0;
    let cumulative = 0;

    return cats.map(category => {
      const arc = (Math.max(0, category.amount) / total) * this.expenseDonutCircumference;
      const visibleArc = arc > gap ? arc - gap : arc;
      const item: ExpenseDonutSlice = {
        category,
        dashArray: `${visibleArc} ${this.expenseDonutCircumference}`,
        dashOffset: -cumulative
      };
      cumulative += arc;
      return item;
    });
  });

  readonly hoveredExpenseCategory = computed<CategoryBreakdownItem | null>(() => {
    const id = this.hoveredExpenseCatId();
    if (!id) return null;
    return this.dashboardData()?.topExpenseCategories.find(c => c.categoryId === id) ?? null;
  });

  ngOnInit(): void {
    this.loadDashboard();
  }

  loadDashboard(): void {
    this.loading.set(true);
    this.error.set(null);

    const goalsObs = this.roleRightsService.canView('Goals')
      ? this.goalsService.getGoals({ status: GoalStatus.InProgress }).pipe(catchError(() => of(null)))
      : of(null);

    forkJoin({
      dashboard: this.dashboardService.getDashboard(this.periodFilter(), this.trendMonths()),
      goals: goalsObs
    }).subscribe({
      next: ({ dashboard, goals }) => {
        this.dashboardData.set(dashboard);
        this.activeGoals.set((goals?.goals ?? []).slice(0, 4));
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.detail || err?.message || 'Failed to load dashboard data.');
        this.loading.set(false);
      }
    });
  }

  setTrendMonths(months: 6 | 12): void {
    if (this.trendMonths() === months) return;
    this.trendMonths.set(months);
    this.hoveredTrendIndex.set(null);
    this.loadDashboard();
  }

  setCashflowChartMode(mode: 'combo' | 'area'): void {
    this.cashflowChartMode.set(mode);
  }

  onPeriodFilterChange(filter: PeriodFilterParams): void {
    this.periodFilter.set(filter);
    if (filter.month) {
      this.selectedMonth.set(filter.month);
    }
    this.loadDashboard();
  }

  changeMonth(delta: number): void {
    const [year, month] = this.selectedMonth().split('-').map(Number);
    const date = new Date(year, month - 1 + delta, 1);
    const yStr = date.getFullYear().toString();
    const mStr = (date.getMonth() + 1).toString().padStart(2, '0');
    const newMonth = `${yStr}-${mStr}`;
    this.selectedMonth.set(newMonth);
    this.periodFilter.set({ periodType: 'month', month: newMonth });
    this.loadDashboard();
  }

  onMonthPickerChange(newMonth: string): void {
    if (newMonth && newMonth !== this.selectedMonth()) {
      this.selectedMonth.set(newMonth);
      this.periodFilter.set({ periodType: 'month', month: newMonth });
      this.loadDashboard();
    }
  }

  resetToCurrentMonth(): void {
    const cur = this.getCurrentMonthString();
    if (this.selectedMonth() !== cur) {
      this.selectedMonth.set(cur);
      this.periodFilter.set({ periodType: 'month', month: cur });
      this.loadDashboard();
    }
  }

  formatMonthDisplay(monthStr: string): string {
    if (!monthStr) return '';
    const [year, month] = monthStr.split('-').map(Number);
    const date = new Date(year, month - 1, 1);
    return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }

  formatCompactCurrency(amountInr: number): string {
    const { value, symbol, code } = this.themeService.convertInr(amountInr);
    const sign = value < 0 ? '-' : '';
    const abs = Math.abs(value);

    if (abs === 0) return `${symbol}0`;

    if (code === 'INR') {
      if (abs >= 10000000) return `${sign}${symbol}${(abs / 10000000).toFixed(2)}Cr`;
      if (abs >= 100000) return `${sign}${symbol}${(abs / 100000).toFixed(1)}L`;
      if (abs >= 1000) return `${sign}${symbol}${(abs / 1000).toFixed(1)}K`;
      return `${sign}${symbol}${Math.round(abs)}`;
    }

    if (abs >= 1000000) return `${sign}${symbol}${(abs / 1000000).toFixed(1)}M`;
    if (abs >= 1000) return `${sign}${symbol}${(abs / 1000).toFixed(1)}K`;
    return `${sign}${symbol}${Math.round(abs)}`;
  }

  getBarHeight(amount: number): number {
    const data = this.dashboardData();
    if (!data || !data.monthlyTrends || data.monthlyTrends.length === 0) return 4;
    const maxVal = Math.max(
      ...data.monthlyTrends.map(t => Math.max(t.income, t.expense)),
      1
    );
    if (maxVal <= 0 || amount <= 0) return 4;
    const pct = Math.round((amount / maxVal) * 100);
    return Math.max(pct, 4);
  }

  getEmergencyRunway(d: DashboardResponse): number {
    const monthlyExpense = d.monthlyOverview.totalExpense;
    if (monthlyExpense <= 0) return 12;
    const liquidCash = d.netWorth.liquidCash;
    return liquidCash <= 0 ? 0 : Math.round((liquidCash / monthlyExpense) * 10) / 10;
  }

  getDebtToAssetRatio(d: DashboardResponse): number {
    const assets = d.netWorth.totalAssets;
    if (assets <= 0) return 0;
    return Math.round((d.netWorth.totalLiabilities / assets) * 1000) / 10;
  }

  getMilestoneData(netWorth: number): { target: number; label: string; progress: number; remaining: number } {
    let target = 1000000;
    if (netWorth >= 10000000) {
      target = 20000000;
    } else if (netWorth >= 5000000) {
      target = 10000000;
    } else if (netWorth >= 2500000) {
      target = 5000000;
    } else if (netWorth >= 1000000) {
      target = 2500000;
    }
    const label = this.formatCompactCurrency(target);
    const current = Math.max(0, netWorth);
    const progress = Math.min(100, Math.round((current / target) * 1000) / 10);
    const remaining = Math.max(0, target - current);
    return { target, label, progress, remaining };
  }

  getHealthScore(d: DashboardResponse): { score: number; label: string; colorClass: string } {
    const savingsRate = Math.min(100, Math.max(0, d.monthlyOverview.savingsRatePercentage));
    const savingsPts = (savingsRate / 50) * 40;

    const runway = this.getEmergencyRunway(d);
    const runwayPts = Math.min(35, (runway / 6) * 35);

    const debtRatio = this.getDebtToAssetRatio(d);
    const debtPts = Math.max(0, 25 - (debtRatio / 40) * 25);

    const total = Math.round(Math.min(100, Math.max(10, savingsPts + runwayPts + debtPts)));
    let label = 'Healthy Pace';
    let colorClass = 'health-good';
    if (total >= 80) {
      label = 'Prime Health';
      colorClass = 'health-prime';
    } else if (total < 50) {
      label = 'Needs Focus';
      colorClass = 'health-warning';
    }
    return { score: total, label, colorClass };
  }

  // =========================================================================
  // PRIVATE CHART GEOMETRY HELPERS
  // =========================================================================

  private computeMomDelta(series: number[], lowerIsBetter: boolean): MomDelta {
    if (series.length < 2) {
      return { pct: null, direction: 'flat', label: 'No prior baseline' };
    }
    const current = series[series.length - 1];
    const previous = series[series.length - 2];

    if (previous === 0) {
      if (current === 0) return { pct: 0, direction: 'flat', label: '0.0% MoM' };
      return {
        pct: null,
        direction: current > 0 ? 'up' : 'down',
        label: current > 0 ? 'New activity' : 'Reduced'
      };
    }

    const rawPct = ((current - previous) / Math.abs(previous)) * 100;
    const rounded = Math.round(rawPct * 10) / 10;
    const direction = rounded > 0.2 ? 'up' : rounded < -0.2 ? 'down' : 'flat';
    const prefix = rounded > 0 ? '+' : '';
    const semanticHint = lowerIsBetter
      ? (rounded < 0 ? 'lower spend' : 'higher spend')
      : 'vs prev mo';
    return {
      pct: rounded,
      direction,
      label: `${prefix}${rounded}% ${semanticHint}`
    };
  }

  private buildSparkline(values: number[]): SparklineGeometry {
    const w = 96;
    const h = 32;
    const padY = 4;

    if (values.length === 0) {
      return { linePath: `M 0 ${h / 2} L ${w} ${h / 2}`, areaPath: '', lastX: w, lastY: h / 2 };
    }

    const series = values.length === 1 ? [values[0], values[0]] : values;
    const min = Math.min(...series);
    const max = Math.max(...series);
    const span = max - min;

    const coords = series.map((val, idx) => {
      const x = (idx / (series.length - 1)) * w;
      const y = span === 0 ? h / 2 : h - padY - ((val - min) / span) * (h - padY * 2);
      return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
    });

    const linePath = this.buildSmoothSvgPath(coords);
    const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${h} L ${coords[0].x} ${h} Z`;
    const last = coords[coords.length - 1];
    return { linePath, areaPath, lastX: last.x, lastY: last.y };
  }

  private buildSmoothSvgPath(points: { x: number; y: number }[]): string {
    if (points.length === 0) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = ((p0.x + p1.x) / 2).toFixed(1);
      d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
  }

  private closeSvgArea(curvePath: string, points: { x: number; y: number }[], baselineY: number): string {
    if (!curvePath || points.length < 2) return '';
    const last = points[points.length - 1];
    const first = points[0];
    return `${curvePath} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
  }

  private formatShortMonthLabel(label: string, compact: boolean): string {
    if (!label) return '';
    const parts = label.trim().split(/\s+/);
    if (parts.length >= 2 && compact) {
      return `${parts[0].slice(0, 3)} '${parts[1].slice(-2)}`;
    }
    return label;
  }

  private getCurrentMonthString(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = (now.getMonth() + 1).toString().padStart(2, '0');
    return `${y}-${m}`;
  }
}
