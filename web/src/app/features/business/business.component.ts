import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { InrCurrencyPipe } from '../../shared/pipes/inr-currency.pipe';
import { ThemeService } from '../../core/services/theme.service';
import { DeletionPermissionsService } from '../../core/services/deletion-permissions.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { BusinessService } from './services/business.service';
import {
  Business,
  BusinessPaymentStatus,
  BusinessPnLSummary,
  BusinessTransaction,
  BusinessTransactionType,
  BusinessType,
  CreateBusinessRequest,
  CreateBusinessTransactionRequest,
  UpdateBusinessRequest,
  UpdateBusinessTransactionRequest
} from './models/business.model';

@Component({
  selector: 'app-business',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, InrCurrencyPipe],
  templateUrl: './business.component.html',
  styleUrl: './business.component.scss'
})
export class BusinessComponent implements OnInit {
  private readonly businessService = inject(BusinessService);
  private readonly deletionPermissionsService = inject(DeletionPermissionsService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly themeService = inject(ThemeService);

  readonly brandColors = ['#2563eb', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#64748b'];

  readonly incomeCategories = [
    'Client Retainer',
    'Project Fee / Milestone',
    'Product / SaaS Subscription',
    'Consulting / Advisory',
    'Product Sales',
    'Affiliate & Partnerships',
    'Royalty',
    'Other Revenue'
  ];

  readonly expenseCategories = [
    'Payroll & Salaries',
    'Contractor & Freelancer Fees',
    'Software & SaaS Subscriptions',
    'Cloud Hosting & Infrastructure',
    'Marketing & Advertising (Meta/Google)',
    'Office Rent & Coworking',
    'Hardware & Devices',
    'Legal & Accounting Services',
    'Travel & Client Entertainment',
    'Taxes, Duties & Levies',
    'Utilities & Internet',
    'Bank Fees & Payment Gateway Charges',
    'Other Operating Expense'
  ];

  loading = signal<boolean>(true);
  businesses = signal<Business[]>([]);
  consolidatedSummary = signal<BusinessPnLSummary | null>(null);
  selectedBusinessId = signal<string | null>(null);
  selectedBusinessPnL = signal<BusinessPnLSummary | null>(null);
  transactions = signal<BusinessTransaction[]>([]);

  // Filters
  filterType: BusinessTransactionType | '' = '';
  filterStatus: BusinessPaymentStatus | '' = '';
  searchQuery: string = '';

  // Modals
  showBusinessModal = signal<boolean>(false);
  editingBusiness = signal<Business | null>(null);
  businessForm = {
    name: '',
    legalName: '',
    type: BusinessType.Services,
    currency: 'INR',
    taxId: '',
    description: '',
    color: '#2563eb'
  };

  showTxnModal = signal<boolean>(false);
  editingTxn = signal<BusinessTransaction | null>(null);
  txnForm = {
    businessId: '',
    type: BusinessTransactionType.Expense,
    category: 'Software & SaaS Subscriptions',
    amount: 0,
    taxRatePercent: 18,
    taxAmount: 0,
    transactionDate: new Date().toISOString().substring(0, 10),
    counterparty: '',
    invoiceNumber: '',
    dueDate: '',
    paymentStatus: BusinessPaymentStatus.Paid,
    paymentMethod: 'Bank Transfer (NEFT/IMPS)',
    description: ''
  };

  readonly activeSummary = computed<BusinessPnLSummary | null>(() => {
    if (this.selectedBusinessId()) {
      return this.selectedBusinessPnL();
    }
    return this.consolidatedSummary();
  });

  readonly currentCategories = computed<string[]>(() => {
    return this.txnForm.type === BusinessTransactionType.Income
      ? this.incomeCategories
      : this.expenseCategories;
  });

  readonly filteredTransactions = computed<BusinessTransaction[]>(() => {
    const list = this.transactions();
    const selBiz = this.selectedBusinessId();
    const q = this.searchQuery.trim().toLowerCase();

    return list.filter(t => {
      if (selBiz && t.businessId !== selBiz) return false;
      if (this.filterType && t.type !== Number(this.filterType)) return false;
      if (this.filterStatus && t.paymentStatus !== Number(this.filterStatus)) return false;
      if (q) {
        const matchCounterparty = t.counterparty.toLowerCase().includes(q);
        const matchInv = t.invoiceNumber ? t.invoiceNumber.toLowerCase().includes(q) : false;
        const matchCat = t.category.toLowerCase().includes(q);
        const matchDesc = t.description ? t.description.toLowerCase().includes(q) : false;
        if (!matchCounterparty && !matchInv && !matchCat && !matchDesc) return false;
      }
      return true;
    });
  });

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.businessService.getBusinesses(true).subscribe({
      next: (res) => {
        this.businesses.set(res.businesses);
        this.consolidatedSummary.set(res.consolidatedSummary);
        this.loadTransactions();
      },
      error: (err) => {
        console.error('Failed to load businesses:', err);
        this.loading.set(false);
      }
    });
  }

  loadTransactions(): void {
    this.businessService.getTransactions().subscribe({
      next: (txns) => {
        this.transactions.set(txns);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Failed to load transactions:', err);
        this.loading.set(false);
      }
    });
  }

  selectBusiness(id: string | null): void {
    this.selectedBusinessId.set(id);
    if (id) {
      this.businessService.getBusinessPnL(id).subscribe({
        next: (pnl) => this.selectedBusinessPnL.set(pnl),
        error: (err) => console.error('Failed to get business PnL:', err)
      });
    } else {
      this.selectedBusinessPnL.set(null);
    }
  }

  onFilterChange(): void {
    // Computed signal handles local table filtering reactively
  }

  // --- Business Modal ---
  openNewBusinessModal(): void {
    this.editingBusiness.set(null);
    this.businessForm = {
      name: '',
      legalName: '',
      type: BusinessType.Services,
      currency: 'INR',
      taxId: '',
      description: '',
      color: '#2563eb'
    };
    this.showBusinessModal.set(true);
  }

  openEditBusinessModal(b: Business): void {
    this.editingBusiness.set(b);
    this.businessForm = {
      name: b.name,
      legalName: b.legalName || '',
      type: b.type,
      currency: b.currency,
      taxId: b.taxId || '',
      description: b.description || '',
      color: b.color || '#2563eb'
    };
    this.showBusinessModal.set(true);
  }

  closeBusinessModal(): void {
    this.showBusinessModal.set(false);
    this.editingBusiness.set(null);
  }

  saveBusiness(): void {
    if (!this.businessForm.name.trim()) return;

    if (this.editingBusiness()) {
      const payload: UpdateBusinessRequest = {
        name: this.businessForm.name,
        legalName: this.businessForm.legalName || null,
        type: Number(this.businessForm.type),
        currency: this.businessForm.currency,
        taxId: this.businessForm.taxId || null,
        description: this.businessForm.description || null,
        isActive: true,
        color: this.businessForm.color
      };

      this.businessService.updateBusiness(this.editingBusiness()!.id, payload).subscribe({
        next: () => {
          this.themeService.playSuccessSound();
          this.closeBusinessModal();
          this.loadData();
        },
        error: (err) => console.error('Failed to update business:', err)
      });
    } else {
      const payload: CreateBusinessRequest = {
        name: this.businessForm.name,
        legalName: this.businessForm.legalName || null,
        type: Number(this.businessForm.type),
        currency: this.businessForm.currency,
        taxId: this.businessForm.taxId || null,
        description: this.businessForm.description || null,
        color: this.businessForm.color
      };

      this.businessService.createBusiness(payload).subscribe({
        next: () => {
          this.themeService.playSuccessSound();
          this.closeBusinessModal();
          this.loadData();
        },
        error: (err) => console.error('Failed to create business:', err)
      });
    }
  }

  async deleteBusiness(id: string): Promise<void> {
    if (!this.deletionPermissionsService.canDelete('business')) {
      this.toast.warning('Deletion is disabled for Business in Settings. Enable it in Settings > Deletion Controls to delete this venture.');
      return;
    }

    const ok = await this.confirmDialog.confirm({
      title: 'Delete Business Venture',
      message: 'Are you sure you want to delete this business? All transactions under it will be moved to the Recycle Bin.',
      confirmLabel: 'Move to Recycle Bin'
    });
    if (!ok) {
      return;
    }

    this.businessService.deleteBusiness(id).subscribe({
      next: () => {
        this.themeService.playDeleteSound();
        this.closeBusinessModal();
        if (this.selectedBusinessId() === id) {
          this.selectedBusinessId.set(null);
        }
        this.loadData();
      },
      error: (err) => console.error('Failed to delete business:', err)
    });
  }

  // --- Transaction Modal ---
  openNewTxnModal(): void {
    this.editingTxn.set(null);
    const defaultBiz = this.selectedBusinessId() || (this.businesses()[0]?.id ?? '');
    this.txnForm = {
      businessId: defaultBiz,
      type: BusinessTransactionType.Expense,
      category: this.expenseCategories[0],
      amount: 0,
      taxRatePercent: 18,
      taxAmount: 0,
      transactionDate: new Date().toISOString().substring(0, 10),
      counterparty: '',
      invoiceNumber: '',
      dueDate: '',
      paymentStatus: BusinessPaymentStatus.Paid,
      paymentMethod: 'Bank Transfer (NEFT/IMPS)',
      description: ''
    };
    this.showTxnModal.set(true);
  }

  openEditTxnModal(t: BusinessTransaction): void {
    this.editingTxn.set(t);
    this.txnForm = {
      businessId: t.businessId,
      type: t.type,
      category: t.category,
      amount: t.amount,
      taxRatePercent: t.taxRatePercent,
      taxAmount: t.taxAmount,
      transactionDate: t.transactionDate.substring(0, 10),
      counterparty: t.counterparty,
      invoiceNumber: t.invoiceNumber || '',
      dueDate: t.dueDate ? t.dueDate.substring(0, 10) : '',
      paymentStatus: t.paymentStatus,
      paymentMethod: t.paymentMethod || 'Bank Transfer (NEFT/IMPS)',
      description: t.description || ''
    };
    this.showTxnModal.set(true);
  }

  closeTxnModal(): void {
    this.showTxnModal.set(false);
    this.editingTxn.set(null);
  }

  setTxnType(type: BusinessTransactionType): void {
    this.txnForm.type = type;
    this.txnForm.category = type === BusinessTransactionType.Income
      ? this.incomeCategories[0]
      : this.expenseCategories[0];
  }

  onTxnAmountOrTaxChange(): void {
    if (this.txnForm.amount > 0 && this.txnForm.taxRatePercent >= 0) {
      this.txnForm.taxAmount = Math.round(this.txnForm.amount * (this.txnForm.taxRatePercent / 100) * 100) / 100;
    } else {
      this.txnForm.taxAmount = 0;
    }
  }

  calculateTotalPreview(): number {
    return Number(this.txnForm.amount || 0) + Number(this.txnForm.taxAmount || 0);
  }

  saveTransaction(): void {
    if (!this.txnForm.businessId || !this.txnForm.counterparty.trim() || this.txnForm.amount <= 0) {
      return;
    }

    if (this.editingTxn()) {
      const payload: UpdateBusinessTransactionRequest = {
        businessId: this.txnForm.businessId,
        type: Number(this.txnForm.type),
        category: this.txnForm.category,
        amount: Number(this.txnForm.amount),
        taxRatePercent: Number(this.txnForm.taxRatePercent),
        taxAmount: Number(this.txnForm.taxAmount),
        transactionDate: new Date(this.txnForm.transactionDate).toISOString(),
        counterparty: this.txnForm.counterparty,
        invoiceNumber: this.txnForm.invoiceNumber || null,
        dueDate: this.txnForm.dueDate ? new Date(this.txnForm.dueDate).toISOString() : null,
        paymentStatus: Number(this.txnForm.paymentStatus),
        paymentMethod: this.txnForm.paymentMethod || null,
        description: this.txnForm.description || null
      };

      this.businessService.updateTransaction(this.editingTxn()!.id, payload).subscribe({
        next: () => {
          this.themeService.playSuccessSound();
          this.closeTxnModal();
          this.loadData();
        },
        error: (err) => console.error('Failed to update transaction:', err)
      });
    } else {
      const payload: CreateBusinessTransactionRequest = {
        businessId: this.txnForm.businessId,
        type: Number(this.txnForm.type),
        category: this.txnForm.category,
        amount: Number(this.txnForm.amount),
        taxRatePercent: Number(this.txnForm.taxRatePercent),
        taxAmount: Number(this.txnForm.taxAmount),
        transactionDate: new Date(this.txnForm.transactionDate).toISOString(),
        counterparty: this.txnForm.counterparty,
        invoiceNumber: this.txnForm.invoiceNumber || null,
        dueDate: this.txnForm.dueDate ? new Date(this.txnForm.dueDate).toISOString() : null,
        paymentStatus: Number(this.txnForm.paymentStatus),
        paymentMethod: this.txnForm.paymentMethod || null,
        description: this.txnForm.description || null
      };

      this.businessService.createTransaction(payload).subscribe({
        next: () => {
          this.themeService.playSuccessSound();
          this.closeTxnModal();
          this.loadData();
        },
        error: (err) => console.error('Failed to create transaction:', err)
      });
    }
  }

  async deleteTransaction(id: string): Promise<void> {
    if (!this.deletionPermissionsService.canDelete('business')) {
      this.toast.warning('Deletion is disabled for Business in Settings. Enable it in Settings > Deletion Controls to delete this entry.');
      return;
    }

    const ok = await this.confirmDialog.confirm({
      title: 'Delete Business Entry',
      message: 'Are you sure you want to delete this entry? It will be moved to the Recycle Bin.',
      confirmLabel: 'Move to Recycle Bin'
    });
    if (!ok) return;

    this.businessService.deleteTransaction(id).subscribe({
      next: () => {
        this.themeService.playDeleteSound();
        this.loadData();
      },
      error: (err) => console.error('Failed to delete transaction:', err)
    });
  }

  markAsPaid(t: BusinessTransaction): void {
    this.businessService.updateStatus(t.id, BusinessPaymentStatus.Paid).subscribe({
      next: () => {
        this.themeService.playSuccessSound();
        this.loadData();
      },
      error: (err) => console.error('Failed to mark as paid:', err)
    });
  }

  exportTransactionsCsv(): void {
    const data = this.filteredTransactions();
    if (data.length === 0) return;

    const headers = [
      'Date',
      'Invoice #',
      'Venture',
      'Type',
      'Category',
      'Counterparty',
      'Base Amount',
      'Tax Rate %',
      'Tax Amount',
      'Total Amount',
      'Status',
      'Payment Method',
      'Notes'
    ];

    const rows = data.map(t => [
      `"${t.transactionDate.substring(0, 10)}"`,
      `"${t.invoiceNumber || ''}"`,
      `"${t.businessName}"`,
      `"${t.typeName}"`,
      `"${t.category}"`,
      `"${t.counterparty.replace(/"/g, '""')}"`,
      t.amount,
      t.taxRatePercent,
      t.taxAmount,
      t.totalAmount,
      `"${t.paymentStatusName}"`,
      `"${t.paymentMethod || ''}"`,
      `"${(t.description || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `business_ledger_${new Date().toISOString().substring(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // --- Visual Helpers ---
  maxMonthlyAmount(summary: BusinessPnLSummary): number {
    let max = 1;
    for (const m of summary.monthlyTrend) {
      if (m.revenue > max) max = m.revenue;
      if (m.expense > max) max = m.expense;
    }
    return max;
  }

  getBarHeight(value: number, max: number): number {
    if (max <= 0 || value <= 0) return 4;
    return Math.max(4, Math.min(100, (value / max) * 100));
  }

  formatK(val: number): string {
    const abs = Math.abs(val);
    if (abs >= 10000000) return (val / 10000000).toFixed(1) + 'Cr';
    if (abs >= 100000) return (val / 100000).toFixed(1) + 'L';
    if (abs >= 1000) return (val / 1000).toFixed(1) + 'k';
    return val.toFixed(0);
  }

  expenseBreakdowns(summary: BusinessPnLSummary) {
    return summary.categoryBreakdown.filter(c => c.type === BusinessTransactionType.Expense);
  }
}

