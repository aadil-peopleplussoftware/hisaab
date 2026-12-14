import { Component, inject, OnInit, signal, computed, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { EpfoService } from './services/epfo.service';
import {
  CommitEpfoPassbookImportRequest,
  CreateEpfRequest,
  EpfEntry,
  EpfoPassbookParsePreview,
  EpfResponse,
  EpfYearlySummary,
  UpdateEpfRequest
} from './models/epf.model';
import { InrCurrencyPipe } from '../../shared/pipes/inr-currency.pipe';
import { DeletionPermissionsService } from '../../core/services/deletion-permissions.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';

@Component({
  selector: 'app-epfo',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, InrCurrencyPipe],
  templateUrl: './epfo.component.html',
  styleUrl: './epfo.component.scss'
})
export class EpfoComponent implements OnInit {
  private readonly epfoService = inject(EpfoService);
  private readonly deletionPermissionsService = inject(DeletionPermissionsService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  public readonly themeService = inject(ThemeService);

  readonly entries = signal<EpfEntry[]>([]);
  readonly summary = signal<EpfYearlySummary | null>(null);
  readonly availableYears = signal<number[]>([new Date().getFullYear()]);
  readonly selectedYear = signal<number>(new Date().getFullYear());
  readonly allTimeEpfBalance = signal<number>(0);
  readonly allTimePensionBalance = signal<number>(0);
  readonly allTimeEmployeeBalance = signal<number>(0);
  readonly allTimeEmployerBalance = signal<number>(0);

  // Active view mode for EPF Contribution Summary ('cumulative' = All-Time Total, 'yearly' = Selected FY)
  readonly viewMode = signal<'cumulative' | 'yearly'>('cumulative');

  readonly displayedTotalBalance = computed(() => {
    if (this.viewMode() === 'yearly') {
      return this.summary()?.closingBalance || 0;
    }
    return this.allTimeEpfBalance();
  });

  readonly displayedEmployeeShare = computed(() => {
    if (this.viewMode() === 'yearly') {
      const s = this.summary();
      return (s?.closingEmployeeBalance && s.closingEmployeeBalance > 0)
        ? s.closingEmployeeBalance
        : (s?.totalEmployeeShare || 0);
    }
    return this.allTimeEmployeeBalance();
  });

  readonly displayedEmployerShare = computed(() => {
    if (this.viewMode() === 'yearly') {
      const s = this.summary();
      return (s?.closingEmployerBalance && s.closingEmployerBalance > 0)
        ? s.closingEmployerBalance
        : (s?.totalEmployerShare || 0);
    }
    return this.allTimeEmployerBalance();
  });

  readonly employeeShareRatio = computed(() => {
    const total = this.displayedTotalBalance();
    const ee = this.displayedEmployeeShare();
    if (total <= 0 || ee <= 0) return 0;
    return Math.min(1, Math.max(0, ee / total));
  });

  readonly employerShareRatio = computed(() => {
    const total = this.displayedTotalBalance();
    const er = this.displayedEmployerShare();
    if (total <= 0 || er <= 0) return 0;
    return Math.min(1, Math.max(0, er / total));
  });

  readonly donutCircumference = 534.07;

  readonly employeeDashArray = computed(() => {
    const ratio = this.employeeShareRatio();
    const len = ratio * this.donutCircumference;
    return `${len.toFixed(2)} ${this.donutCircumference}`;
  });

  readonly employerDashArray = computed(() => {
    const ratio = this.employerShareRatio();
    const len = ratio * this.donutCircumference;
    return `${len.toFixed(2)} ${this.donutCircumference}`;
  });

  readonly employerDashOffset = computed(() => {
    const ratio = this.employeeShareRatio();
    const offset = -(ratio * this.donutCircumference);
    return offset.toFixed(2);
  });

  readonly dividerCoords = computed(() => {
    const ratio = this.employeeShareRatio();
    if (ratio <= 0.01 || ratio >= 0.99) {
      return null;
    }
    const angleDeg = -90 + (ratio * 360);
    const angleRad = (angleDeg * Math.PI) / 180;
    const rIn = 65;
    const rOut = 105;
    const cx = 130;
    const cy = 130;
    return {
      x1: (cx + rIn * Math.cos(angleRad)).toFixed(2),
      y1: (cy + rIn * Math.sin(angleRad)).toFixed(2),
      x2: (cx + rOut * Math.cos(angleRad)).toFixed(2),
      y2: (cy + rOut * Math.sin(angleRad)).toFixed(2)
    };
  });

  // Helper methods for PDF preview modal
  getPreviewTotal(p: EpfoPassbookParsePreview): number {
    return (p.closingEmployeeBalance || 0) + (p.closingEmployerBalance || 0);
  }

  getPreviewEeRatio(p: EpfoPassbookParsePreview): number {
    const total = this.getPreviewTotal(p);
    if (total <= 0) return 0;
    return Math.min(1, Math.max(0, (p.closingEmployeeBalance || 0) / total));
  }

  getPreviewErRatio(p: EpfoPassbookParsePreview): number {
    const total = this.getPreviewTotal(p);
    if (total <= 0) return 0;
    return Math.min(1, Math.max(0, (p.closingEmployerBalance || 0) / total));
  }

  getPreviewEeDashArray(p: EpfoPassbookParsePreview): string {
    const len = this.getPreviewEeRatio(p) * this.donutCircumference;
    return `${len.toFixed(2)} ${this.donutCircumference}`;
  }

  getPreviewErDashArray(p: EpfoPassbookParsePreview): string {
    const len = this.getPreviewErRatio(p) * this.donutCircumference;
    return `${len.toFixed(2)} ${this.donutCircumference}`;
  }

  getPreviewErDashOffset(p: EpfoPassbookParsePreview): string {
    const offset = -(this.getPreviewEeRatio(p) * this.donutCircumference);
    return offset.toFixed(2);
  }

  getPreviewDividerCoords(p: EpfoPassbookParsePreview) {
    const ratio = this.getPreviewEeRatio(p);
    if (ratio <= 0.01 || ratio >= 0.99) return null;
    const angleDeg = -90 + (ratio * 360);
    const angleRad = (angleDeg * Math.PI) / 180;
    const rIn = 65;
    const rOut = 105;
    const cx = 130;
    const cy = 130;
    return {
      x1: (cx + rIn * Math.cos(angleRad)).toFixed(2),
      y1: (cy + rIn * Math.sin(angleRad)).toFixed(2),
      x2: (cx + rOut * Math.cos(angleRad)).toFixed(2),
      y2: (cy + rOut * Math.sin(angleRad)).toFixed(2)
    };
  }

  readonly loading = signal<boolean>(true);
  readonly submitting = signal<boolean>(false);
  readonly showModal = signal<boolean>(false);
  readonly editingId = signal<string | null>(null);
  readonly today = new Date();

  // Import Passbook PDF Signals
  readonly showImportModal = signal<boolean>(false);
  readonly pdfParsing = signal<boolean>(false);
  readonly pdfImporting = signal<boolean>(false);
  readonly parsedPreview = signal<EpfoPassbookParsePreview | null>(null);
  readonly parseError = signal<string | null>(null);
  readonly isDraggingOver = signal<boolean>(false);
  readonly replaceExisting = signal<boolean>(true);

  // Export Signals
  readonly showExportDropdown = signal<boolean>(false);

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.showExportDropdown()) {
      this.showExportDropdown.set(false);
    }
  }

  toggleExportDropdown(): void {
    setTimeout(() => {
      this.showExportDropdown.update(v => !v);
    }, 0);
  }

  downloadPdf(): void {
    this.showExportDropdown.set(false);
    this.epfoService.downloadExportPdf(this.selectedYear()).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const yrLabel = this.selectedYear() === 0 ? 'Overall' : this.selectedYear();
        a.download = `Hisaab_EPFO_Passbook_${yrLabel}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: () => this.toast.error('Failed to download PDF statement.')
    });
  }

  downloadExcel(): void {
    this.showExportDropdown.set(false);
    this.epfoService.downloadExportExcel(this.selectedYear()).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const yrLabel = this.selectedYear() === 0 ? 'Overall' : this.selectedYear();
        a.download = `Hisaab_EPFO_${yrLabel}.xlsx`;
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: () => this.toast.error('Failed to download Excel spreadsheet.')
    });
  }

  openImportModal(): void {
    this.showImportModal.set(true);
    this.resetImportFile();
  }

  closeImportModal(): void {
    this.showImportModal.set(false);
    this.resetImportFile();
  }

  resetImportFile(): void {
    this.parsedPreview.set(null);
    this.parseError.set(null);
    this.pdfParsing.set(false);
    this.pdfImporting.set(false);
    this.isDraggingOver.set(false);
    this.replaceExisting.set(true);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver.set(false);
  }

  onFileDropped(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver.set(false);
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      this.handleSelectedFile(event.dataTransfer.files[0]);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.handleSelectedFile(input.files[0]);
      input.value = ''; // reset so same file can be selected again
    }
  }

  private handleSelectedFile(file: File): void {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      this.parseError.set('Please select a valid official EPFO PDF file (.pdf).');
      return;
    }

    this.parseError.set(null);
    this.pdfParsing.set(true);

    this.epfoService.uploadPassbookPdf(file).subscribe({
      next: (preview) => {
        this.pdfParsing.set(false);
        this.parsedPreview.set(preview);
        this.themeService.playSuccessSound();
      },
      error: (err) => {
        this.pdfParsing.set(false);
        this.parseError.set(err?.error?.message || 'Could not parse the EPFO Passbook PDF. Please ensure it is an official passbook downloaded from unifiedportal-mem.epfindia.gov.in');
      }
    });
  }

  commitImport(): void {
    const preview = this.parsedPreview();
    if (!preview || preview.monthlyEntries.length === 0) return;

    this.pdfImporting.set(true);
    this.epfoService.commitPassbookImport({
      entries: preview.monthlyEntries,
      replaceExistingYear: this.replaceExisting()
    }).subscribe({
      next: (res) => {
        this.pdfImporting.set(false);
        this.themeService.playSuccessSound();
        this.entries.set(res.entries);
        this.summary.set(res.summary);
        this.availableYears.set(res.availableYears);
        this.allTimeEpfBalance.set(res.allTimeEpfBalance);
        this.allTimePensionBalance.set(res.allTimePensionBalance);
        this.allTimeEmployeeBalance.set(res.allTimeEmployeeBalance ?? 0);
        this.allTimeEmployerBalance.set(res.allTimeEmployerBalance ?? 0);

        // Auto select the imported year
        const importedYear = preview.monthlyEntries[0]?.month
          ? new Date(preview.monthlyEntries[0].month).getFullYear()
          : res.summary.year;

        this.selectedYear.set(importedYear);
        this.closeImportModal();
        this.toast.success(`Successfully imported ${preview.monthlyEntries.length} EPFO monthly records for ${preview.financialYear}!`);
      },
      error: (err) => {
        this.pdfImporting.set(false);
        this.toast.error(err?.error?.message || 'Failed to save imported EPFO records.');
      }
    });
  }

  readonly epfForm = this.fb.group({
    month: ['', [Validators.required]],
    employeeShare: [1800 as number | null, [Validators.required, Validators.min(0)]],
    employerShare: [550 as number | null, [Validators.required, Validators.min(0)]],
    pensionShare: [1250 as number | null, [Validators.required, Validators.min(0)]],
    interest: [0, [Validators.min(0)]],
    withdrawal: [0, [Validators.min(0)]],
    note: ['']
  });

  ngOnInit(): void {
    this.loadData();
  }

  loadData(year?: number): void {
    this.loading.set(true);
    const yr = year !== undefined ? year : this.selectedYear();

    this.epfoService.getEpfEntries(yr).subscribe({
      next: (res) => {
        this.entries.set(res.entries);
        this.summary.set(res.summary);
        this.availableYears.set(res.availableYears);
        this.selectedYear.set(res.summary.year);
        this.allTimeEpfBalance.set(res.allTimeEpfBalance);
        this.allTimePensionBalance.set(res.allTimePensionBalance);
        this.allTimeEmployeeBalance.set(res.allTimeEmployeeBalance ?? 0);
        this.allTimeEmployerBalance.set(res.allTimeEmployerBalance ?? 0);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  selectYear(yr: number): void {
    this.selectedYear.set(yr);
    this.loadData(yr);
  }

  onYearChange(event: Event): void {
    const yr = Number((event.target as HTMLSelectElement).value);
    this.selectYear(yr);
  }

  printStatement(): void {
    window.print();
  }

  openCreateModal(): void {
    this.editingId.set(null);
    const currentMonthStr = new Date().toISOString().substring(0, 7); // "YYYY-MM"
    this.epfForm.reset({
      month: currentMonthStr,
      employeeShare: 1800,
      employerShare: 550,
      pensionShare: 1250,
      interest: 0,
      withdrawal: 0,
      note: ''
    });
    this.showModal.set(true);
  }

  openEditModal(entry: EpfEntry): void {
    this.editingId.set(entry.id);
    const monthStr = entry.month.substring(0, 7); // "YYYY-MM"
    this.epfForm.patchValue({
      month: monthStr,
      employeeShare: entry.employeeShare,
      employerShare: entry.employerShare,
      pensionShare: entry.pensionShare,
      interest: entry.interest,
      withdrawal: entry.withdrawal,
      note: entry.note || ''
    });
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
    this.editingId.set(null);
  }

  submitEntry(): void {
    if (this.epfForm.invalid) {
      this.epfForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const formVal = this.epfForm.value;

    // Convert "YYYY-MM" to "YYYY-MM-01"
    const normalizedMonth = `${formVal.month}-01`;

    const payload: CreateEpfRequest = {
      month: normalizedMonth,
      employeeShare: Number(formVal.employeeShare || 0),
      employerShare: Number(formVal.employerShare || 0),
      pensionShare: Number(formVal.pensionShare || 0),
      interest: Number(formVal.interest || 0),
      withdrawal: Number(formVal.withdrawal || 0),
      note: formVal.note?.trim() || null
    };

    const editId = this.editingId();
    const action$ = editId
      ? this.epfoService.updateEpfEntry(editId, payload)
      : this.epfoService.createEpfEntry(payload);

    action$.subscribe({
      next: (res) => {
        this.themeService.playSuccessSound();
        this.entries.set(res.entries);
        this.summary.set(res.summary);
        this.availableYears.set(res.availableYears);
        this.allTimeEpfBalance.set(res.allTimeEpfBalance);
        this.allTimePensionBalance.set(res.allTimePensionBalance);
        this.allTimeEmployeeBalance.set(res.allTimeEmployeeBalance ?? 0);
        this.allTimeEmployerBalance.set(res.allTimeEmployerBalance ?? 0);
        this.submitting.set(false);
        this.closeModal();
      },
      error: (err) => {
        this.submitting.set(false);
        this.toast.error(err?.error?.detail || err?.error?.title || 'Failed to save EPF entry.');
      }
    });
  }

  async confirmDelete(entry: EpfEntry): Promise<void> {
    if (!this.deletionPermissionsService.canDelete('epfo')) {
      this.toast.warning('Deletion is disabled for EPFO in Settings. Enable it in Settings > Deletion Controls to delete this entry.');
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Delete EPF Entry',
      message: `Are you sure you want to delete the EPF entry for ${entry.monthLabel}? It will be moved to the Recycle Bin.`,
      confirmLabel: 'Move to Recycle Bin',
      variant: 'danger'
    });
    if (confirmed) {
      this.epfoService.deleteEpfEntry(entry.id).subscribe({
        next: () => {
          this.themeService.playDeleteSound();
          this.toast.success('EPF entry moved to Recycle Bin.');
          this.loadData();
        }
      });
    }
  }
}
