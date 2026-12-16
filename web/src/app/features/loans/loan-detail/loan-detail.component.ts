import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { LoansService } from '../services/loans.service';
import {
  CreateLoanTransactionRequest,
  LoanAccount,
  LoanAccountDetail,
  LoanDirection,
  LoanInterestType,
  LoanPriority,
  LoanStatus,
  LoanTransaction,
  LoanTransactionKind,
  UpdateLoanRequest
} from '../models/loan.model';
import { InrCurrencyPipe } from '../../../shared/pipes/inr-currency.pipe';
import { DeletionPermissionsService } from '../../../core/services/deletion-permissions.service';
import { ThemeService } from '../../../core/services/theme.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';

@Component({
  selector: 'app-loan-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, InrCurrencyPipe],
  templateUrl: './loan-detail.component.html',
  styleUrl: './loan-detail.component.scss'
})
export class LoanDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly loansService = inject(LoansService);
  private readonly deletionPermissionsService = inject(DeletionPermissionsService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly fb = inject(FormBuilder);
  public readonly themeService = inject(ThemeService);

  readonly detail = signal<LoanAccountDetail | null>(null);
  readonly loading = signal<boolean>(true);
  readonly submitting = signal<boolean>(false);
  readonly showAddTxnModal = signal<boolean>(false);
  readonly showEditModal = signal<boolean>(false);
  readonly ledgerFilter = signal<'all' | LoanTransactionKind>('all');
  readonly modalKind = signal<LoanTransactionKind>(LoanTransactionKind.Repayment);
  readonly modalAmount = signal<number>(0);
  readonly today = new Date();

  readonly breakdown = computed(() => {
    const d = this.detail();
    if (!d) return null;
    const acc = d.account;
    const originalPrincipal = acc.principal || 0;
    const totalDisbursed = acc.totalDisbursed || 0;
    const additionalDisbursed = Math.max(0, totalDisbursed - originalPrincipal);
    const basePrincipal = Math.max(totalDisbursed, originalPrincipal);
    const interestCharged = acc.totalInterest || 0;
    const penaltyExtra = acc.totalPenalty || 0;
    const accruedInterest = acc.accruedInterest || 0;
    const totalBilled = basePrincipal + interestCharged + penaltyExtra;
    const totalRepaid = acc.totalRepaid || 0;
    const repaidPercent = totalBilled > 0 ? Math.min(100, Math.round((totalRepaid / totalBilled) * 1000) / 10) : 0;

    const principalPct = totalBilled > 0 ? Math.round((basePrincipal / totalBilled) * 1000) / 10 : 100;
    const interestPct = totalBilled > 0 ? Math.round((interestCharged / totalBilled) * 1000) / 10 : 0;
    const penaltyPct = totalBilled > 0 ? Math.round((penaltyExtra / totalBilled) * 1000) / 10 : 0;

    const hasDisburseRow = (d.transactions || []).some(t => t.kind === LoanTransactionKind.Disburse);
    const usesOpeningFallback = !hasDisburseRow && originalPrincipal > 0;

    return {
      originalPrincipal,
      totalDisbursed,
      additionalDisbursed,
      basePrincipal,
      interestCharged,
      penaltyExtra,
      totalCharges: interestCharged + penaltyExtra,
      accruedInterest,
      totalBilled,
      totalRepaid,
      repaidPercent,
      principalPct,
      interestPct,
      penaltyPct,
      usesOpeningFallback
    };
  });

  readonly ledgerKindStats = computed(() => {
    const txns = this.detail()?.transactions ?? [];
    const sumKind = (kind: LoanTransactionKind) =>
      txns.filter(t => t.kind === kind).reduce((s, t) => s + t.amount, 0);
    const countKind = (kind: LoanTransactionKind) =>
      txns.filter(t => t.kind === kind).length;

    return {
      allCount: txns.length,
      repayCount: countKind(LoanTransactionKind.Repayment),
      repayTotal: sumKind(LoanTransactionKind.Repayment),
      disburseCount: countKind(LoanTransactionKind.Disburse),
      disburseTotal: sumKind(LoanTransactionKind.Disburse),
      interestCount: countKind(LoanTransactionKind.Interest),
      interestTotal: sumKind(LoanTransactionKind.Interest),
      penaltyCount: countKind(LoanTransactionKind.Penalty),
      penaltyTotal: sumKind(LoanTransactionKind.Penalty)
    };
  });

  readonly filteredTransactions = computed(() => {
    const txns = this.detail()?.transactions ?? [];
    const f = this.ledgerFilter();
    if (f === 'all') return txns;
    return txns.filter(t => t.kind === f);
  });

  readonly projectedBalancePreview = computed(() => {
    const currentBal = this.detail()?.account.outstandingBalance ?? 0;
    const amt = Number(this.modalAmount()) || 0;
    const kind = Number(this.modalKind()) as LoanTransactionKind;
    if (amt <= 0) return currentBal;
    return kind === LoanTransactionKind.Repayment ? currentBal - amt : currentBal + amt;
  });

  readonly txnForm = this.fb.group({
    kind: [LoanTransactionKind.Repayment, [Validators.required]],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    transactionDate: [new Date().toISOString().substring(0, 10), [Validators.required]],
    note: ['']
  });

  readonly editForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    counterparty: ['', [Validators.required, Validators.maxLength(150)]],
    interestRate: [0, [Validators.min(0), Validators.max(100)]],
    interestType: [LoanInterestType.None, [Validators.required]],
    priority: [LoanPriority.Medium, [Validators.required]],
    dueDate: [''],
    note: ['']
  });

  ngOnInit(): void {
    const loanId = this.route.snapshot.paramMap.get('id');
    if (!loanId) {
      this.router.navigate(['/loans']);
      return;
    }

    const shouldOpenAdd = this.route.snapshot.queryParamMap.get('addTxn') === '1';
    this.loadDetail(loanId, shouldOpenAdd);
  }

  loadDetail(loanId: string, openAddAfterLoad = false): void {
    this.loading.set(true);
    this.loansService.getLoanById(loanId).subscribe({
      next: (res) => {
        this.detail.set(res);
        this.loading.set(false);
        if (openAddAfterLoad && res.account.status === LoanStatus.Active) {
          this.openAddTxnModal();
        }
      },
      error: () => {
        this.loading.set(false);
        this.router.navigate(['/loans']);
      }
    });
  }

  goBack(): void {
    this.router.navigate(['/loans']);
  }

  printStatement(): void {
    window.print();
  }

  toggleAccountStatus(newStatus: LoanStatus): void {
    const current = this.detail();
    if (!current) return;

    this.loansService.changeStatus(current.account.id, newStatus).subscribe({
      next: (updated) => {
        this.detail.set(updated);
      }
    });
  }

  async confirmDeleteLoan(): Promise<void> {
    if (!this.deletionPermissionsService.canDelete('loans')) {
      this.toast.warning('Deletion is disabled for Loans in Settings. Enable it in Settings > Deletion Controls to delete this loan.');
      return;
    }

    const current = this.detail();
    if (!current) return;

    const txnCount = current.transactions?.length || 0;

    if (txnCount > 0) {
      const confirmCascade = await this.confirmDialog.confirm({
        title: `Delete "${current.account.name}" & ${txnCount} Transactions?`,
        message: `This loan has ${txnCount} recorded transaction(s). Deleting the loan will move all transactions and the loan account to the Recycle Bin.`,
        confirmLabel: 'Delete All & Move to Recycle Bin',
        variant: 'danger'
      });
      if (!confirmCascade) return;
    } else {
      const confirmed = await this.confirmDialog.confirm({
        title: 'Delete Loan',
        message: `Are you sure you want to delete the loan "${current.account.name}"? This will move it to the Recycle Bin.`,
        confirmLabel: 'Move to Recycle Bin',
        variant: 'danger'
      });
      if (!confirmed) return;
    }

    this.loansService.deleteLoan(current.account.id).subscribe({
      next: () => {
        this.themeService.playDeleteSound();
        this.toast.success('Loan moved to Recycle Bin.');
        this.router.navigate(['/loans']);
      },
      error: (err) => {
        this.toast.error(err?.error?.detail || err?.error?.message || 'Failed to delete loan. Please check your settings or try again.');
      }
    });
  }

  async clearAllTransactions(): Promise<void> {
    if (!this.deletionPermissionsService.canDelete('loans')) {
      this.toast.warning('Deletion is disabled for Loans in Settings. Enable it in Settings > Deletion Controls to delete transactions.');
      return;
    }

    const current = this.detail();
    if (!current || !current.transactions || current.transactions.length === 0) return;

    const count = current.transactions.length;
    const confirmed = await this.confirmDialog.confirm({
      title: 'Clear All Transactions',
      message: `Are you sure you want to delete ALL ${count} transactions of this loan? They will be moved to the Recycle Bin.`,
      confirmLabel: 'Clear All',
      variant: 'danger'
    });
    if (confirmed) {
      this.loansService.deleteAllTransactions(current.account.id).subscribe({
        next: () => {
          this.themeService.playDeleteSound();
          this.toast.success('All loan transactions moved to Recycle Bin.');
          this.loadDetail(current.account.id);
        },
        error: (err) => {
          this.toast.error(err?.error?.detail || err?.error?.message || 'Failed to clear transactions.');
        }
      });
    }
  }

  openAddTxnModal(): void {
    this.modalKind.set(LoanTransactionKind.Repayment);
    this.modalAmount.set(0);
    this.txnForm.reset({
      kind: LoanTransactionKind.Repayment,
      amount: null,
      transactionDate: new Date().toISOString().substring(0, 10),
      note: ''
    });
    this.showAddTxnModal.set(true);
  }

  setTxnKind(kind: LoanTransactionKind): void {
    this.modalKind.set(kind);
    this.txnForm.patchValue({ kind });
    this.themeService.playClickSound();
  }

  onTxnAmountInput(event: Event): void {
    const val = parseFloat((event.target as HTMLInputElement).value);
    this.modalAmount.set(isNaN(val) ? 0 : val);
  }

  applyQuickTxnAmount(amount: number): void {
    const rounded = Math.max(0, Math.round(amount * 100) / 100);
    if (rounded <= 0) return;
    this.modalAmount.set(rounded);
    this.txnForm.patchValue({ amount: rounded });
    this.themeService.playClickSound();
  }

  setLedgerFilter(filter: 'all' | LoanTransactionKind): void {
    this.ledgerFilter.set(filter);
    this.themeService.playClickSound();
  }

  closeAddTxnModal(): void {
    this.showAddTxnModal.set(false);
  }

  submitTransaction(): void {
    const current = this.detail();
    if (!current || this.txnForm.invalid) {
      this.txnForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const formVal = this.txnForm.value;

    const payload: CreateLoanTransactionRequest = {
      kind: Number(formVal.kind),
      amount: Number(formVal.amount),
      transactionDate: formVal.transactionDate!,
      note: formVal.note?.trim() || null
    };

    this.loansService.createTransaction(current.account.id, payload).subscribe({
      next: (updated) => {
        this.themeService.playSuccessSound();
        this.detail.set(updated);
        this.submitting.set(false);
        this.closeAddTxnModal();
      },
      error: (err) => {
        this.submitting.set(false);
        this.toast.error(err?.error?.detail || 'Failed to record transaction.');
      }
    });
  }

  async deleteTransaction(txnId: string): Promise<void> {
    if (!this.deletionPermissionsService.canDelete('loans')) {
      this.toast.warning('Deletion is disabled for Loans in Settings. Enable it in Settings > Deletion Controls to delete this transaction.');
      return;
    }

    const current = this.detail();
    if (!current) return;

    const confirmed = await this.confirmDialog.confirm({
      title: 'Delete Transaction',
      message: 'Are you sure you want to delete this transaction? It will be moved to the Recycle Bin.',
      confirmLabel: 'Move to Recycle Bin',
      variant: 'danger'
    });
    if (confirmed) {
      this.loansService.deleteTransaction(current.account.id, txnId).subscribe({
        next: () => {
          this.themeService.playDeleteSound();
          this.toast.success('Transaction moved to Recycle Bin.');
          this.loadDetail(current.account.id);
        },
        error: (err) => {
          this.toast.error(err?.error?.detail || err?.error?.message || 'Failed to delete transaction.');
        }
      });
    }
  }

  openEditModal(): void {
    const current = this.detail();
    if (!current) return;

    this.editForm.patchValue({
      name: current.account.name,
      counterparty: current.account.counterparty,
      interestRate: current.account.interestRate,
      interestType: current.account.interestType,
      priority: current.account.priority || LoanPriority.Medium,
      dueDate: current.account.dueDate ? current.account.dueDate.substring(0, 10) : '',
      note: current.account.note || ''
    });
    this.showEditModal.set(true);
  }

  closeEditModal(): void {
    this.showEditModal.set(false);
  }

  changePriority(newPriorityOrEvent: any): void {
    const current = this.detail();
    if (!current) return;

    let newPriority: number;
    if (newPriorityOrEvent && typeof newPriorityOrEvent === 'object' && 'target' in newPriorityOrEvent) {
      newPriority = Number((newPriorityOrEvent.target as HTMLSelectElement).value);
    } else {
      newPriority = Number(newPriorityOrEvent);
    }

    if (isNaN(newPriority) || newPriority < 1 || newPriority > 4) return;

    // Optimistic update
    current.account.priority = newPriority as LoanPriority;

    this.themeService.playClickSound();
    this.loansService.changePriority(current.account.id, newPriority as LoanPriority).subscribe({
      next: (updated) => {
        this.themeService.playSuccessSound();
        this.detail.set(updated);
      },
      error: () => {
        this.loadDetail(current.account.id);
      }
    });
  }

  getPriorityLabel(priority: number | LoanPriority): string {
    switch (Number(priority)) {
      case LoanPriority.Urgent: return 'Urgent 🔴';
      case LoanPriority.High: return 'High 🟠';
      case LoanPriority.Medium: return 'Medium 🟡';
      case LoanPriority.Low: return 'Low 🟢';
      default: return 'Medium 🟡';
    }
  }

  submitEditLoan(): void {
    const current = this.detail();
    if (!current || this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const formVal = this.editForm.value;

    const payload: UpdateLoanRequest = {
      name: formVal.name!.trim(),
      counterparty: formVal.counterparty!.trim(),
      interestRate: Number(formVal.interestRate || 0),
      interestType: Number(formVal.interestType || 0),
      priority: Number(formVal.priority || 2),
      dueDate: formVal.dueDate ? formVal.dueDate : null,
      note: formVal.note?.trim() || null
    };

    this.loansService.updateLoan(current.account.id, payload).subscribe({
      next: (updated) => {
        this.themeService.playSuccessSound();
        this.detail.set(updated);
        this.submitting.set(false);
        this.closeEditModal();
      },
      error: () => {
        this.submitting.set(false);
      }
    });
  }

  getKindBadgeClass(kind: LoanTransactionKind): string {
    switch (kind) {
      case LoanTransactionKind.Disburse: return 'badge-disburse';
      case LoanTransactionKind.Repayment: return 'badge-repayment';
      case LoanTransactionKind.Interest: return 'badge-interest';
      case LoanTransactionKind.Penalty: return 'badge-penalty';
      default: return '';
    }
  }

  getAmountTextClass(kind: LoanTransactionKind): string {
    switch (kind) {
      case LoanTransactionKind.Disburse: return 'text-expense';
      case LoanTransactionKind.Repayment: return 'text-income';
      case LoanTransactionKind.Interest: return 'text-purple';
      case LoanTransactionKind.Penalty: return 'text-danger';
      default: return '';
    }
  }
}

