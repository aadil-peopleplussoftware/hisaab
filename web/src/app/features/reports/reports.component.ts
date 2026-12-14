import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ReportsService } from './services/reports.service';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss'
})
export class ReportsComponent {
  private readonly reportsService = inject(ReportsService);

  // Transaction Report Controls
  txMode: 'single' | 'range' = 'range';
  txFromMonth = this.getCurrentMonth();
  txToMonth = this.getCurrentMonth();

  // Comprehensive Statement Controls
  dashMode: 'single' | 'range' = 'range';
  dashFromMonth = this.getCurrentMonth();
  dashToMonth = this.getCurrentMonth();

  epfYear = 2026;

  readonly loadingKey = signal<string | null>(null);
  readonly statusMessage = signal<string | null>(null);
  readonly isError = signal<boolean>(false);

  setTxMode(mode: 'single' | 'range'): void {
    this.txMode = mode;
    if (mode === 'single') {
      this.txToMonth = this.txFromMonth;
    }
  }

  setDashMode(mode: 'single' | 'range'): void {
    this.dashMode = mode;
    if (mode === 'single') {
      this.dashToMonth = this.dashFromMonth;
    }
  }

  applyTxPreset(preset: string): void {
    const [from, to] = this.calculatePresetRange(preset);
    this.txFromMonth = from;
    this.txToMonth = to;
    this.txMode = from === to ? 'single' : 'range';
  }

  applyDashPreset(preset: string): void {
    const [from, to] = this.calculatePresetRange(preset);
    this.dashFromMonth = from;
    this.dashToMonth = to;
    this.dashMode = from === to ? 'single' : 'range';
  }

  private calculatePresetRange(preset: string): [string, string] {
    const d = new Date();
    const currYear = d.getFullYear();
    const currMonth = d.getMonth() + 1;

    const formatMonth = (y: number, m: number) => `${y}-${m.toString().padStart(2, '0')}`;
    const thisMonthStr = formatMonth(currYear, currMonth);

    switch (preset) {
      case 'this-month':
        return [thisMonthStr, thisMonthStr];

      case 'last-month': {
        const lastMDate = new Date(currYear, currMonth - 2, 1);
        const lmStr = formatMonth(lastMDate.getFullYear(), lastMDate.getMonth() + 1);
        return [lmStr, lmStr];
      }

      case 'last-3m': {
        const start = new Date(currYear, currMonth - 3, 1);
        return [formatMonth(start.getFullYear(), start.getMonth() + 1), thisMonthStr];
      }

      case 'last-6m': {
        const start = new Date(currYear, currMonth - 6, 1);
        return [formatMonth(start.getFullYear(), start.getMonth() + 1), thisMonthStr];
      }

      case 'current-fy': {
        const fyStartYear = currMonth >= 4 ? currYear : currYear - 1;
        return [formatMonth(fyStartYear, 4), thisMonthStr];
      }

      case 'full-year': {
        return [formatMonth(currYear, 1), formatMonth(currYear, 12)];
      }

      default:
        return [thisMonthStr, thisMonthStr];
    }
  }

  getPeriodDisplay(fromStr: string, toStr: string): string {
    if (!fromStr) return '—';
    const to = toStr || fromStr;
    const fDate = this.parseYearMonth(fromStr);
    const tDate = this.parseYearMonth(to);

    if (!fDate || !tDate) return fromStr;

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    if (fDate.year === tDate.year && fDate.month === tDate.month) {
      return `${monthNames[fDate.month - 1]} ${fDate.year}`;
    }

    if (fDate.year === tDate.year) {
      return `${monthNames[fDate.month - 1]} to ${monthNames[tDate.month - 1]} ${fDate.year}`;
    }

    return `${monthNames[fDate.month - 1]} ${fDate.year} to ${monthNames[tDate.month - 1]} ${tDate.year}`;
  }

  getDurationText(fromStr: string, toStr: string): string {
    const fDate = this.parseYearMonth(fromStr);
    const tDate = this.parseYearMonth(toStr || fromStr);
    if (!fDate || !tDate) return '1 Month';

    let months = ((tDate.year - fDate.year) * 12) + (tDate.month - fDate.month) + 1;
    if (months <= 0) months = 1;

    return months === 1 ? '1 Month' : `${months} Months`;
  }

  private parseYearMonth(ym: string): { year: number; month: number } | null {
    if (!ym) return null;
    const parts = ym.split('-');
    if (parts.length < 2) return null;
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    if (isNaN(year) || isNaN(month)) return null;
    return { year, month };
  }

  downloadTransactionsPdf(): void {
    const from = this.txFromMonth;
    const to = this.txToMonth || this.txFromMonth;
    const fileTag = from === to ? from : `${from}_to_${to}`;

    this.executeDownload('tx-pdf', () =>
      this.reportsService.getPdfReport('transactions', { fromMonth: from, toMonth: to }),
      `Hisaab_Transactions_${fileTag}.pdf`
    );
  }

  downloadTransactionsExcel(): void {
    const from = this.txFromMonth;
    const to = this.txToMonth || this.txFromMonth;
    const fileTag = from === to ? from : `${from}_to_${to}`;

    this.executeDownload('tx-xlsx', () =>
      this.reportsService.getExcelReport('transactions', { fromMonth: from, toMonth: to }),
      `Hisaab_Transactions_${fileTag}.xlsx`
    );
  }

  downloadDashboardPdf(): void {
    const from = this.dashFromMonth;
    const to = this.dashToMonth || this.dashFromMonth;
    const fileTag = from === to ? from : `${from}_to_${to}`;

    this.executeDownload('dash-pdf', () =>
      this.reportsService.getPdfReport('dashboard', { fromMonth: from, toMonth: to }),
      `Hisaab_Statement_${fileTag}.pdf`
    );
  }

  downloadLoansPdf(): void {
    this.executeDownload('loans-pdf', () =>
      this.reportsService.getPdfReport('loans'),
      'Hisaab_Loans_Summary.pdf'
    );
  }

  downloadLoansExcel(): void {
    this.executeDownload('loans-xlsx', () =>
      this.reportsService.getExcelReport('loans'),
      'Hisaab_Loans_Summary.xlsx'
    );
  }

  downloadEpfoPdf(): void {
    this.executeDownload('epf-pdf', () =>
      this.reportsService.getPdfReport('epf', { year: this.epfYear }),
      `Hisaab_EPFO_Passbook_${this.epfYear}.pdf`
    );
  }

  downloadEpfoExcel(): void {
    this.executeDownload('epf-xlsx', () =>
      this.reportsService.getExcelReport('epf', { year: this.epfYear }),
      `Hisaab_EPFO_Statement_${this.epfYear}.xlsx`
    );
  }

  downloadInvestmentsPdf(): void {
    this.executeDownload('inv-pdf', () =>
      this.reportsService.getPdfReport('investments'),
      'Hisaab_Investments_Portfolio.pdf'
    );
  }

  downloadInvestmentsExcel(): void {
    this.executeDownload('inv-xlsx', () =>
      this.reportsService.getExcelReport('investments'),
      'Hisaab_Investments_Portfolio.xlsx'
    );
  }

  private executeDownload(key: string, fetchFn: () => any, fileName: string): void {
    this.loadingKey.set(key);
    this.statusMessage.set(null);
    this.isError.set(false);

    fetchFn().subscribe({
      next: (blob: Blob) => {
        this.reportsService.downloadBlob(blob, fileName);
        this.loadingKey.set(null);
        this.statusMessage.set(`Successfully downloaded ${fileName}`);
        this.isError.set(false);
      },
      error: (err: any) => {
        this.loadingKey.set(null);
        this.isError.set(true);
        this.statusMessage.set('Failed to generate statement. Please try again.');
      }
    });
  }

  private getCurrentMonth(): string {
    const d = new Date();
    return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}`;
  }
}
