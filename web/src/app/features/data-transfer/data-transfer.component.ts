import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { DataTransferService } from './services/data-transfer.service';
import {
  UploadResult,
  PreviewValidationResult,
  ImportResult,
  ImportBatchDetail,
  MappingProfile,
  ExportArchive
} from './models/data-transfer.model';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';

interface ModuleOption {
  id: string;
  name: string;
  description: string;
  icon: string;
}

@Component({
  selector: 'app-data-transfer',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './data-transfer.component.html',
  styleUrl: './data-transfer.component.scss'
})
export class DataTransferComponent implements OnInit {
  private readonly dataTransferService = inject(DataTransferService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  public readonly themeService = inject(ThemeService);

  readonly activeTab = signal<'import' | 'export' | 'history' | 'profiles'>('import');
  readonly importStep = signal<number>(1);

  readonly moduleOptions: ModuleOption[] = [
    { id: 'Transactions', name: 'Transactions (Income/Expense)', description: 'Income, salary, expenses, categories', icon: 'transactions' },
    { id: 'LoanAccounts', name: 'Loan Accounts', description: 'Given and taken personal loans', icon: 'loans' },
    { id: 'LoanTransactions', name: 'Loan Transactions', description: 'Disbursements, repayments, interest', icon: 'loan-txns' },
    { id: 'Epfo', name: 'EPFO Records', description: 'Monthly PF, pension, interest slips', icon: 'epfo' },
    { id: 'Holdings', name: 'Holdings & Assets', description: 'Mutual funds, stocks, FDs, gold, PPF', icon: 'holdings' },
    { id: 'InvestmentTransactions', name: 'Investment Trades', description: 'Buy, sell, dividend trade history', icon: 'invest-txns' },
    { id: 'Categories', name: 'Categories', description: 'Custom expense and income categories', icon: 'categories' }
  ];

  readonly selectedModule = signal<string>('Transactions');
  readonly selectedFile = signal<File | null>(null);
  readonly isDragging = signal<boolean>(false);
  readonly isUploading = signal<boolean>(false);
  readonly uploadError = signal<string | null>(null);
  readonly uploadResult = signal<UploadResult | null>(null);

  columnMapping: { [header: string]: string } = {};
  selectedDateFormat = 'dd-MM-yyyy';
  importMode = 1; // 1 = AddNewOnly
  allOrNothing = false;
  profileName = '';
  mappingError = signal<string | null>(null);
  readonly isValidating = signal<boolean>(false);
  readonly validationResult = signal<PreviewValidationResult | null>(null);

  readonly isCommitting = signal<boolean>(false);
  readonly commitError = signal<string | null>(null);
  readonly importResult = signal<ImportResult | null>(null);

  readonly isDownloadingTemplate = signal<boolean>(false);

  // History and Profiles
  readonly historyList = signal<ImportBatchDetail[]>([]);
  readonly savedProfiles = signal<MappingProfile[]>([]);
  readonly isRollingBack = signal<string | null>(null);

  // Export
  exportModule = 'Transactions';
  exportFormat = 'xlsx';
  exportFrom = '';
  exportTo = '';
  readonly isExporting = signal<boolean>(false);
  readonly exportArchives = signal<ExportArchive[]>([]);
  readonly isLoadingArchives = signal<boolean>(false);
  readonly downloadingBatchFile = signal<string | null>(null);

  ngOnInit(): void {
    this.loadProfiles();
    this.loadExportArchives();
  }

  getModuleName(id: string): string {
    return this.moduleOptions.find(m => m.id === id)?.name || id;
  }

  getModuleRoute(id: string): string {
    switch (id) {
      case 'Transactions': return '/transactions';
      case 'LoanAccounts':
      case 'LoanTransactions': return '/loans';
      case 'Epfo': return '/epfo';
      case 'Holdings':
      case 'InvestmentTransactions': return '/investments';
      case 'Categories': return '/settings';
      default: return '/dashboard';
    }
  }

  goToStep(step: number): void {
    this.importStep.set(step);
  }

  downloadTemplate(module: string): void {
    this.isDownloadingTemplate.set(true);
    this.dataTransferService.downloadTemplate(module).subscribe({
      next: (blob) => {
        this.saveBlob(blob, `template_${module.toLowerCase()}.xlsx`);
        this.isDownloadingTemplate.set(false);
      },
      error: () => this.isDownloadingTemplate.set(false)
    });
  }

  onDragOver(e: DragEvent): void {
    e.preventDefault();
    this.isDragging.set(true);
  }

  onFileDrop(e: DragEvent): void {
    e.preventDefault();
    this.isDragging.set(false);
    if (e.dataTransfer && e.dataTransfer.files.length > 0) {
      this.selectedFile.set(e.dataTransfer.files[0]);
    }
  }

  onFileSelected(e: Event): void {
    const input = e.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.selectedFile.set(input.files[0]);
    }
  }

  uploadAndInspect(): void {
    const file = this.selectedFile();
    if (!file) return;

    this.isUploading.set(true);
    this.uploadError.set(null);

    this.dataTransferService.uploadFile(file, this.selectedModule()).subscribe({
      next: (res) => {
        this.uploadResult.set(res);
        this.columnMapping = { ...res.suggestedColumnMap };
        // Ensure any unmapped headers default to Ignore
        for (const h of res.headers) {
          if (!this.columnMapping[h]) {
            this.columnMapping[h] = 'Ignore';
          }
        }
        this.isUploading.set(false);
        this.importStep.set(3);
      },
      error: (err) => {
        this.uploadError.set(err.error?.message || 'Failed to upload and inspect file.');
        this.isUploading.set(false);
      }
    });
  }

  getSampleValues(header: string): string[] {
    const res = this.uploadResult();
    if (!res) return [];
    return res.sampleRows.map(r => r[header]).slice(0, 3);
  }

  getAvailableFields(module: string): { name: string; displayName: string; isRequired: boolean }[] {
    switch (module) {
      case 'Transactions':
        return [
          { name: 'Type', displayName: 'Type (Income/Expense)', isRequired: true },
          { name: 'Amount', displayName: 'Amount', isRequired: true },
          { name: 'Category', displayName: 'Category', isRequired: true },
          { name: 'Date', displayName: 'Date (dd-MM-yyyy)', isRequired: true },
          { name: 'Note', displayName: 'Note / Narration', isRequired: false },
          { name: 'ExternalId', displayName: 'External Reference ID', isRequired: false }
        ];
      case 'LoanAccounts':
        return [
          { name: 'Name', displayName: 'Loan Name', isRequired: true },
          { name: 'Counterparty', displayName: 'Counterparty (Person)', isRequired: true },
          { name: 'Direction', displayName: 'Direction (Given/Taken)', isRequired: true },
          { name: 'Principal', displayName: 'Principal Amount', isRequired: true },
          { name: 'InterestRate', displayName: 'Interest Rate %', isRequired: false },
          { name: 'InterestType', displayName: 'Interest Type (None/Simple/Compound)', isRequired: false },
          { name: 'StartDate', displayName: 'Start Date', isRequired: true },
          { name: 'DueDate', displayName: 'Due Date', isRequired: false },
          { name: 'Note', displayName: 'Notes', isRequired: false },
          { name: 'ExternalId', displayName: 'External ID', isRequired: false }
        ];
      case 'LoanTransactions':
        return [
          { name: 'LoanAccount', displayName: 'Loan Account Name', isRequired: true },
          { name: 'Kind', displayName: 'Kind (Disburse/Repayment/Interest/Penalty)', isRequired: true },
          { name: 'Amount', displayName: 'Amount', isRequired: true },
          { name: 'Date', displayName: 'Transaction Date', isRequired: true },
          { name: 'Note', displayName: 'Notes', isRequired: false },
          { name: 'ExternalId', displayName: 'External ID', isRequired: false }
        ];
      case 'Epfo':
        return [
          { name: 'Month', displayName: 'Month (yyyy-MM)', isRequired: true },
          { name: 'EmployeeShare', displayName: 'Employee Share (12%)', isRequired: true },
          { name: 'EmployerShare', displayName: 'Employer Share (3.67%)', isRequired: true },
          { name: 'PensionShare', displayName: 'Pension Share (8.33%)', isRequired: true },
          { name: 'Interest', displayName: 'Interest Credited', isRequired: false },
          { name: 'Withdrawal', displayName: 'Withdrawal Amount', isRequired: false },
          { name: 'Note', displayName: 'Notes', isRequired: false },
          { name: 'ExternalId', displayName: 'External ID', isRequired: false }
        ];
      case 'Holdings':
        return [
          { name: 'Name', displayName: 'Holding Name', isRequired: true },
          { name: 'Type', displayName: 'Asset Type (MutualFund/Stock/FD...)', isRequired: true },
          { name: 'InitialInvestedAmount', displayName: 'Invested Cost Amount', isRequired: true },
          { name: 'InitialUnits', displayName: 'Units / Shares', isRequired: false },
          { name: 'CurrentValue', displayName: 'Current Market Value', isRequired: false },
          { name: 'StartDate', displayName: 'Start Date', isRequired: false },
          { name: 'Note', displayName: 'Notes', isRequired: false },
          { name: 'ExternalId', displayName: 'External ID', isRequired: false }
        ];
      case 'InvestmentTransactions':
        return [
          { name: 'HoldingName', displayName: 'Holding Name', isRequired: true },
          { name: 'Kind', displayName: 'Kind (Buy/Sell/Dividend...)', isRequired: true },
          { name: 'Amount', displayName: 'Trade Amount', isRequired: true },
          { name: 'Units', displayName: 'Units Transacted', isRequired: false },
          { name: 'Date', displayName: 'Trade Date', isRequired: true },
          { name: 'UpdatedCurrentValue', displayName: 'New Current Value', isRequired: false },
          { name: 'Note', displayName: 'Notes', isRequired: false },
          { name: 'ExternalId', displayName: 'External ID', isRequired: false }
        ];
      case 'Categories':
        return [
          { name: 'Name', displayName: 'Category Name', isRequired: true },
          { name: 'Type', displayName: 'Type (Income/Expense)', isRequired: true },
          { name: 'Color', displayName: 'Color (Hex)', isRequired: false },
          { name: 'Icon', displayName: 'Icon ID', isRequired: false },
          { name: 'ExternalId', displayName: 'External ID', isRequired: false }
        ];
      default:
        return [];
    }
  }

  applyProfile(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const profileId = select.value;
    if (!profileId) return;

    const profile = this.savedProfiles().find(p => p.id === profileId);
    if (profile) {
      this.columnMapping = { ...profile.columnMap };
      if (profile.dateFormat) {
        this.selectedDateFormat = profile.dateFormat;
      }
    }
  }

  saveAndValidate(): void {
    const res = this.uploadResult();
    if (!res) return;

    this.isValidating.set(true);
    this.mappingError.set(null);

    const payload = {
      columnMap: this.columnMapping,
      dateFormat: this.selectedDateFormat,
      mode: this.importMode,
      allOrNothing: this.allOrNothing,
      saveAsProfileName: this.profileName.trim() || undefined
    };

    this.dataTransferService.saveMapping(res.batchId, payload).subscribe({
      next: () => {
        this.dataTransferService.validateBatch(res.batchId).subscribe({
          next: (valResult) => {
            this.validationResult.set(valResult);
            this.isValidating.set(false);
            this.importStep.set(4);
            if (this.profileName.trim()) {
              this.loadProfiles();
            }
          },
          error: (err) => {
            this.mappingError.set(err.error?.message || 'Failed to validate batch preview.');
            this.isValidating.set(false);
          }
        });
      },
      error: (err) => {
        this.mappingError.set(err.error?.message || 'Failed to save column mapping.');
        this.isValidating.set(false);
      }
    });
  }

  getMappedColumnsList(): string[] {
    const list: string[] = [];
    for (const sysField of Object.values(this.columnMapping)) {
      if (sysField && sysField !== 'Ignore' && !list.includes(sysField)) {
        list.push(sysField);
      }
    }
    return list;
  }

  commitImport(): void {
    const res = this.uploadResult();
    if (!res) return;

    this.isCommitting.set(true);
    this.commitError.set(null);

    this.dataTransferService.commitBatch(res.batchId).subscribe({
      next: (result) => {
        this.themeService.playSuccessSound();
        this.importResult.set(result);
        this.isCommitting.set(false);
        this.importStep.set(5);
      },
      error: (err) => {
        this.commitError.set(err.error?.message || 'Failed to commit import batch.');
        this.isCommitting.set(false);
      }
    });
  }

  downloadErrors(batchId: string): void {
    this.dataTransferService.downloadErrorsExcel(batchId).subscribe({
      next: (blob) => this.saveBlob(blob, `import_errors_${batchId.substring(0, 8)}.xlsx`)
    });
  }

  resetWizard(): void {
    this.selectedFile.set(null);
    this.uploadResult.set(null);
    this.validationResult.set(null);
    this.importResult.set(null);
    this.columnMapping = {};
    this.profileName = '';
    this.importStep.set(1);
  }

  // History & Rollback
  loadHistory(): void {
    this.dataTransferService.getHistory().subscribe({
      next: (list) => this.historyList.set(list)
    });
  }

  async rollbackBatch(batch: ImportBatchDetail): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Rollback Import Batch',
      message: `Are you sure you want to rollback batch "${batch.fileName}"? This will delete all ${batch.successRows} imported records.`,
      confirmLabel: 'Rollback Batch',
      variant: 'danger'
    });
    if (!confirmed) return;

    this.isRollingBack.set(batch.id);
    this.dataTransferService.rollbackBatch(batch.id).subscribe({
      next: () => {
        this.themeService.playDeleteSound();
        this.isRollingBack.set(null);
        this.toast.success(`Batch "${batch.fileName}" rolled back.`);
        this.loadHistory();
      },
      error: (err) => {
        this.toast.error(err.error?.message || 'Failed to rollback batch.');
        this.isRollingBack.set(null);
      }
    });
  }

  // Profiles
  loadProfiles(): void {
    this.dataTransferService.getMappingProfiles().subscribe({
      next: (profs) => this.savedProfiles.set(profs)
    });
  }

  getProfileMappingsList(p: MappingProfile): { userHeader: string; sysField: string }[] {
    return Object.entries(p.columnMap).map(([userHeader, sysField]) => ({ userHeader, sysField }));
  }

  async deleteProfile(id: string): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Delete Mapping Profile',
      message: 'Are you sure you want to delete this saved mapping profile?',
      confirmLabel: 'Delete',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.dataTransferService.deleteMappingProfile(id).subscribe({
      next: () => {
        this.themeService.playDeleteSound();
        this.toast.success('Mapping profile deleted.');
        this.loadProfiles();
      }
    });
  }

  // Export
  triggerExport(): void {
    this.isExporting.set(true);

    if (this.exportModule === 'ALL') {
      this.dataTransferService.exportAll().subscribe({
        next: (blob) => {
          this.themeService.playSuccessSound();
          this.saveBlob(blob, `hisaab_full_backup_${new Date().toISOString().slice(0, 10)}.xlsx`);
          this.isExporting.set(false);
          this.loadExportArchives();
        },
        error: () => this.isExporting.set(false)
      });
    } else {
      this.dataTransferService.exportModule(
        this.exportModule,
        this.exportFormat,
        this.exportFrom || undefined,
        this.exportTo || undefined
      ).subscribe({
        next: (blob) => {
          this.themeService.playSuccessSound();
          const ext = this.exportFormat === 'csv' ? 'csv' : 'xlsx';
          this.saveBlob(blob, `hisaab_${this.exportModule.toLowerCase()}_${new Date().toISOString().slice(0, 10)}.${ext}`);
          this.isExporting.set(false);
          this.loadExportArchives();
        },
        error: () => this.isExporting.set(false)
      });
    }
  }

  loadExportArchives(): void {
    this.isLoadingArchives.set(true);
    this.dataTransferService.getExportArchives().subscribe({
      next: (archives) => {
        this.exportArchives.set(archives);
        this.isLoadingArchives.set(false);
      },
      error: () => this.isLoadingArchives.set(false)
    });
  }

  downloadExportArchive(arch: ExportArchive): void {
    this.dataTransferService.downloadExportArchive(arch.id).subscribe({
      next: (blob) => {
        this.saveBlob(blob, arch.fileName);
      },
      error: () => this.toast.error('Failed to download archive file.')
    });
  }

  downloadOriginalFile(batch: ImportBatchDetail): void {
    this.downloadingBatchFile.set(batch.id);
    this.dataTransferService.downloadOriginalImportFile(batch.id).subscribe({
      next: (blob) => {
        this.saveBlob(blob, batch.fileName || `import_file_${batch.id.substring(0, 8)}.dat`);
        this.downloadingBatchFile.set(null);
      },
      error: (err) => {
        this.toast.error(err.error?.message || 'Original file is not available or has expired.');
        this.downloadingBatchFile.set(null);
      }
    });
  }

  private saveBlob(blob: Blob, fileName: string): void {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }
}

