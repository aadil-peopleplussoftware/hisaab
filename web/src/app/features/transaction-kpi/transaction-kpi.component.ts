import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { TransactionKpiService } from './services/transaction-kpi.service';
import {
  TransactionKpiCategory,
  TransactionKpiFilterParams,
  TransactionKpiPeriodType,
  TransactionKpiResponse,
  TransactionKpiTimePoint
} from './models/transaction-kpi.model';
import { InrCurrencyPipe } from '../../shared/pipes/inr-currency.pipe';
import { ThemeService } from '../../core/services/theme.service';

export interface DonutSegment {
  category: TransactionKpiCategory;
  dashArray: string;
  dashOffset: number;
  color: string;
}

export interface ChartBarSlot {
  point: TransactionKpiTimePoint;
  index: number;
  xCenter: number;
  incomeX: number;
  incomeY: number;
  incomeH: number;
  expenseX: number;
  expenseY: number;
  expenseH: number;
  barWidth: number;
  netY: number;
  showLabel: boolean;
}

export interface CountBarSlot {
  point: TransactionKpiTimePoint;
  index: number;
  xCenter: number;
  incX: number;
  incY: number;
  incH: number;
  expX: number;
  expY: number;
  expH: number;
  barWidth: number;
  showLabel: boolean;
}

@Component({
  selector: 'app-transaction-kpi',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, InrCurrencyPipe],
  templateUrl: './transaction-kpi.component.html',
  styleUrls: ['./transaction-kpi.component.scss']
})
export class TransactionKpiComponent implements OnInit {
  readonly Math = Math;
  private readonly kpiService = inject(TransactionKpiService);
  readonly themeService = inject(ThemeService);

  // Filter State
  readonly activeMode = signal<TransactionKpiPeriodType>('month');
  readonly selectedDate = signal<string>(this.toIsoDate(new Date()));
  readonly selectedMonth = signal<string>(this.toIsoMonth(new Date()));
  readonly selectedYear = signal<number>(new Date().getFullYear());
  readonly customDays = signal<number>(15);
  readonly customStartDate = signal<string>(this.toIsoDate(new Date(Date.now() - 29 * 86400000)));
  readonly customEndDate = signal<string>(this.toIsoDate(new Date()));

  readonly availableYears: number[] = [];

  // Data State
  readonly loading = signal<boolean>(true);
  readonly error = signal<string | null>(null);
  readonly kpiData = signal<TransactionKpiResponse | null>(null);

  // Chart Interaction State
  readonly hoveredCashflowIdx = signal<number | null>(null);
  readonly hoveredCountIdx = signal<number | null>(null);
  readonly hoveredExpenseCatId = signal<string | null>(null);
  readonly hoveredIncomeCatId = signal<string | null>(null);

  // SVG Chart Constants
  readonly cashChartWidth = 820;
  readonly cashChartHeight = 270;
  readonly cashPlotTop = 20;
  readonly cashPlotBottom = 232;
  readonly cashPlotLeft = 56;
  readonly cashPlotRight = 804;

  readonly countChartWidth = 820;
  readonly countChartHeight = 200;
  readonly countPlotTop = 18;
  readonly countPlotBottom = 166;
  readonly countPlotLeft = 44;
  readonly countPlotRight = 804;

  readonly donutCircumference = 2 * Math.PI * 62; // ~389.56

  constructor() {
    const curYear = new Date().getFullYear();
    for (let y = curYear + 1; y >= curYear - 10; y--) {
      this.availableYears.push(y);
    }
  }

  ngOnInit(): void {
    this.loadKpi();
  }

  // ==========================================
  // COMPUTED CHART DATA
  // ==========================================

  readonly maxCashflowValue = computed(() => {
    const pts = this.kpiData()?.timeSeries ?? [];
    let maxVal = 0;
    for (const p of pts) {
      if (p.income > maxVal) maxVal = p.income;
      if (p.expense > maxVal) maxVal = p.expense;
      if (Math.abs(p.net) > maxVal) maxVal = Math.abs(p.net);
    }
    return maxVal > 0 ? maxVal * 1.12 : 1000;
  });

  readonly cashflowGridLines = computed(() => {
    const maxVal = this.maxCashflowValue();
    const plotH = this.cashPlotBottom - this.cashPlotTop;
    return [0, 0.33, 0.66, 1].map(frac => ({
      y: this.cashPlotBottom - frac * plotH,
      value: Math.round(maxVal * frac)
    }));
  });

  readonly cashflowBars = computed<ChartBarSlot[]>(() => {
    const pts = this.kpiData()?.timeSeries ?? [];
    if (pts.length === 0) return [];

    const maxVal = this.maxCashflowValue();
    const plotW = this.cashPlotRight - this.cashPlotLeft;
    const plotH = this.cashPlotBottom - this.cashPlotTop;
    const slotW = plotW / pts.length;
    const barW = Math.min(28, Math.max(4, slotW * 0.34));
    const gap = Math.min(5, Math.max(1, barW * 0.2));
    const labelStep = pts.length <= 14 ? 1 : Math.ceil(pts.length / 10);

    return pts.map((p, idx) => {
      const xCenter = this.cashPlotLeft + slotW * (idx + 0.5);
      const incH = p.income > 0 ? Math.max(3, (p.income / maxVal) * plotH) : 0;
      const expH = p.expense > 0 ? Math.max(3, (p.expense / maxVal) * plotH) : 0;
      const clampedNet = Math.max(0, p.net);
      const netY = this.cashPlotBottom - (clampedNet / maxVal) * plotH;

      return {
        point: p,
        index: idx,
        xCenter,
        incomeX: xCenter - barW - gap / 2,
        incomeY: this.cashPlotBottom - incH,
        incomeH: incH,
        expenseX: xCenter + gap / 2,
        expenseY: this.cashPlotBottom - expH,
        expenseH: expH,
        barWidth: barW,
        netY,
        showLabel: idx % labelStep === 0 || idx === pts.length - 1
      };
    });
  });

  readonly netTrendPolyline = computed(() => {
    const bars = this.cashflowBars();
    if (bars.length < 2) return '';
    return bars.map(b => `${b.xCenter.toFixed(1)},${b.netY.toFixed(1)}`).join(' ');
  });

  readonly hoveredCashflowPoint = computed<TransactionKpiTimePoint | null>(() => {
    const idx = this.hoveredCashflowIdx();
    const pts = this.kpiData()?.timeSeries ?? [];
    if (idx === null || idx < 0 || idx >= pts.length) return null;
    return pts[idx];
  });

  // Transaction Count Chart Computeds
  readonly maxCountValue = computed(() => {
    const pts = this.kpiData()?.timeSeries ?? [];
    let maxVal = 0;
    for (const p of pts) {
      if (p.incomeCount > maxVal) maxVal = p.incomeCount;
      if (p.expenseCount > maxVal) maxVal = p.expenseCount;
    }
    return maxVal > 0 ? Math.ceil(maxVal * 1.15) : 5;
  });

  readonly countGridLines = computed(() => {
    const maxVal = this.maxCountValue();
    const plotH = this.countPlotBottom - this.countPlotTop;
    return [0, 0.5, 1].map(frac => ({
      y: this.countPlotBottom - frac * plotH,
      value: Math.round(maxVal * frac)
    }));
  });

  readonly countBars = computed<CountBarSlot[]>(() => {
    const pts = this.kpiData()?.timeSeries ?? [];
    if (pts.length === 0) return [];

    const maxVal = this.maxCountValue();
    const plotW = this.countPlotRight - this.countPlotLeft;
    const plotH = this.countPlotBottom - this.countPlotTop;
    const slotW = plotW / pts.length;
    const barW = Math.min(26, Math.max(4, slotW * 0.34));
    const gap = Math.min(5, Math.max(1, barW * 0.2));
    const labelStep = pts.length <= 14 ? 1 : Math.ceil(pts.length / 10);

    return pts.map((p, idx) => {
      const xCenter = this.countPlotLeft + slotW * (idx + 0.5);
      const incH = p.incomeCount > 0 ? Math.max(3, (p.incomeCount / maxVal) * plotH) : 0;
      const expH = p.expenseCount > 0 ? Math.max(3, (p.expenseCount / maxVal) * plotH) : 0;

      return {
        point: p,
        index: idx,
        xCenter,
        incX: xCenter - barW - gap / 2,
        incY: this.countPlotBottom - incH,
        incH,
        expX: xCenter + gap / 2,
        expY: this.countPlotBottom - expH,
        expH,
        barWidth: barW,
        showLabel: idx % labelStep === 0 || idx === pts.length - 1
      };
    });
  });

  readonly hoveredCountPoint = computed<TransactionKpiTimePoint | null>(() => {
    const idx = this.hoveredCountIdx();
    const pts = this.kpiData()?.timeSeries ?? [];
    if (idx === null || idx < 0 || idx >= pts.length) return null;
    return pts[idx];
  });

  // Donut Segments
  readonly expenseDonutSegments = computed(() =>
    this.buildDonutSegments(this.kpiData()?.expenseCategories ?? [], '#ef4444')
  );

  readonly incomeDonutSegments = computed(() =>
    this.buildDonutSegments(this.kpiData()?.incomeCategories ?? [], '#10b981')
  );

  readonly hoveredExpenseCategory = computed(() => {
    const id = this.hoveredExpenseCatId();
    if (!id) return null;
    return this.kpiData()?.expenseCategories.find(c => c.categoryId === id) ?? null;
  });

  readonly hoveredIncomeCategory = computed(() => {
    const id = this.hoveredIncomeCatId();
    if (!id) return null;
    return this.kpiData()?.incomeCategories.find(c => c.categoryId === id) ?? null;
  });

  readonly incomeCountPercentage = computed(() => {
    const s = this.kpiData()?.summary;
    if (!s || s.totalTransactionCount === 0) return 0;
    return Math.round((s.incomeTransactionCount / s.totalTransactionCount) * 100);
  });

  readonly expenseCountPercentage = computed(() => {
    const s = this.kpiData()?.summary;
    if (!s || s.totalTransactionCount === 0) return 0;
    return 100 - this.incomeCountPercentage();
  });

  // ==========================================
  // FILTER HANDLERS
  // ==========================================

  setMode(mode: TransactionKpiPeriodType): void {
    this.activeMode.set(mode);
    this.loadKpi();
  }

  prevDay(): void {
    const d = new Date(this.selectedDate() + 'T00:00:00');
    d.setDate(d.getDate() - 1);
    this.selectedDate.set(this.toIsoDate(d));
    this.loadKpi();
  }

  nextDay(): void {
    const d = new Date(this.selectedDate() + 'T00:00:00');
    d.setDate(d.getDate() + 1);
    this.selectedDate.set(this.toIsoDate(d));
    this.loadKpi();
  }

  setToday(): void {
    this.selectedDate.set(this.toIsoDate(new Date()));
    this.activeMode.set('day');
    this.loadKpi();
  }

  onDateChange(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    if (val) {
      this.selectedDate.set(val);
      this.loadKpi();
    }
  }

  prevMonth(): void {
    const [yStr, mStr] = this.selectedMonth().split('-');
    let y = parseInt(yStr, 10);
    let m = parseInt(mStr, 10) - 1;
    if (m < 1) {
      m = 12;
      y--;
    }
    this.selectedMonth.set(`${y}-${m.toString().padStart(2, '0')}`);
    this.loadKpi();
  }

  nextMonth(): void {
    const [yStr, mStr] = this.selectedMonth().split('-');
    let y = parseInt(yStr, 10);
    let m = parseInt(mStr, 10) + 1;
    if (m > 12) {
      m = 1;
      y++;
    }
    this.selectedMonth.set(`${y}-${m.toString().padStart(2, '0')}`);
    this.loadKpi();
  }

  onMonthChange(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    if (val) {
      this.selectedMonth.set(val);
      this.loadKpi();
    }
  }

  prevYear(): void {
    this.selectedYear.update(y => y - 1);
    this.loadKpi();
  }

  nextYear(): void {
    this.selectedYear.update(y => y + 1);
    this.loadKpi();
  }

  onYearSelect(val: any): void {
    const y = parseInt(val, 10);
    if (!isNaN(y)) {
      this.selectedYear.set(y);
      this.loadKpi();
    }
  }

  applyCustomDays(daysVal: number): void {
    const clamped = Math.max(1, Math.min(3650, Math.round(Number(daysVal) || 7)));
    this.customDays.set(clamped);
    this.activeMode.set('days');
    this.loadKpi();
  }

  applyCustomRange(): void {
    if (!this.customStartDate() || !this.customEndDate()) return;
    this.activeMode.set('custom');
    this.loadKpi();
  }

  formatMonthLabel(monthIso: string): string {
    const [y, m] = monthIso.split('-').map(Number);
    if (!y || !m) return monthIso;
    return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  }

  formatDayLabel(dateIso: string): string {
    const today = this.toIsoDate(new Date());
    const d = new Date(dateIso + 'T00:00:00');
    const lbl = d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
    return dateIso === today ? `Today (${lbl})` : lbl;
  }

  formatCompactAxis(value: number): string {
    if (value >= 10000000) return `${(value / 10000000).toFixed(1)}Cr`;
    if (value >= 100000) return `${(value / 100000).toFixed(1)}L`;
    if (value >= 1000) return `${(value / 1000).toFixed(0)}k`;
    return value.toString();
  }

  loadKpi(): void {
    this.loading.set(true);
    this.error.set(null);

    const mode = this.activeMode();
    const params: TransactionKpiFilterParams = { periodType: mode };

    if (mode === 'day') params.date = this.selectedDate();
    if (mode === 'month') params.month = this.selectedMonth();
    if (mode === 'year') params.year = this.selectedYear();
    if (mode === 'days') params.days = this.customDays();
    if (mode === 'custom') {
      params.startDate = this.customStartDate();
      params.endDate = this.customEndDate();
    }

    this.kpiService.getTransactionKpi(params).subscribe({
      next: (res) => {
        this.kpiData.set(res);
        this.hoveredCashflowIdx.set(null);
        this.hoveredCountIdx.set(null);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.detail || err?.message || 'Failed to load Transaction KPI analytics.');
        this.loading.set(false);
      }
    });
  }

  private buildDonutSegments(categories: TransactionKpiCategory[], fallbackColor: string): DonutSegment[] {
    if (categories.length === 0) return [];
    const totalPct = categories.reduce((acc, c) => acc + c.percentage, 0) || 100;
    const c = this.donutCircumference;
    let cumulative = 0;

    return categories.slice(0, 8).map((cat, idx) => {
      const fraction = cat.percentage / totalPct;
      const segLen = Math.max(0, fraction * c);
      const offset = -cumulative;
      cumulative += segLen;

      const palette = [
        cat.categoryColor || fallbackColor,
        '#3b82f6',
        '#10b981',
        '#f59e0b',
        '#8b5cf6',
        '#ec4899',
        '#06b6d4',
        '#64748b'
      ];

      return {
        category: cat,
        dashArray: `${segLen.toFixed(2)} ${(c - segLen).toFixed(2)}`,
        dashOffset: offset,
        color: cat.categoryColor || palette[idx % palette.length]
      };
    });
  }

  private toIsoDate(d: Date): string {
    const y = d.getFullYear();
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  private toIsoMonth(d: Date): string {
    const y = d.getFullYear();
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    return `${y}-${m}`;
  }
}
