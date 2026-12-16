import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { LoansService } from './services/loans.service';
import {
  CreateLoanRequest,
  LoanAccount,
  LoanDirection,
  LoanInterestType,
  LoanPriority,
  LoanStatus,
  LoanSummary
} from './models/loan.model';
import { InrCurrencyPipe } from '../../shared/pipes/inr-currency.pipe';
import { ThemeService } from '../../core/services/theme.service';
import { DeletionPermissionsService } from '../../core/services/deletion-permissions.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';

@Component({
  selector: 'app-loans',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, InrCurrencyPipe],
  templateUrl: './loans.component.html',
  styleUrl: './loans.component.scss'
})
export class LoansComponent implements OnInit {
  private readonly loansService = inject(LoansService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly themeService = inject(ThemeService);
  private readonly deletionPermissionsService = inject(DeletionPermissionsService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly accounts = signal<LoanAccount[]>([]);
  readonly summary = signal<LoanSummary | null>(null);
  readonly loading = signal<boolean>(true);
  readonly submitting = signal<boolean>(false);
  readonly showCreateModal = signal<boolean>(false);

  readonly selectedDirection = signal<'all' | 'given' | 'taken'>('all');
  readonly selectedStatus = signal<'active' | 'closed' | 'all'>('active');
  readonly selectedPriority = signal<'all' | '4' | '3' | '2' | '1'>('all');
  readonly selectedSort = signal<string>('priority');
  readonly searchTerm = signal<string>('');

  readonly loanForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    counterparty: ['', [Validators.required, Validators.maxLength(150)]],
    direction: [LoanDirection.Given, [Validators.required]],
    principal: [null as number | null, [Validators.required, Validators.min(1)]],
    interestRate: [0, [Validators.min(0), Validators.max(100)]],
    interestType: [LoanInterestType.None, [Validators.required]],
    priority: [LoanPriority.Medium, [Validators.required]],
    startDate: [new Date().toISOString().substring(0, 10), [Validators.required]],
    dueDate: [''],
    note: ['']
  });

  readonly bookMetrics = computed(() => {
    const list = this.accounts();
    const sum = this.summary();

    const filteredRepaid = list.reduce((s, a) => s + (a.totalRepaid || 0), 0);
    const filteredInterest = list.reduce((s, a) => s + (a.totalInterest || 0), 0);
    const filteredPenalty = list.reduce((s, a) => s + (a.totalPenalty || 0), 0);
    const filteredAccrued = list.reduce((s, a) => s + (a.accruedInterest || 0), 0);

    const totalRepaid = sum?.totalRepaidAmount ?? filteredRepaid;
    const totalInterest = sum?.totalInterestCharged ?? filteredInterest;
    const totalPenalty = sum?.totalPenaltyCharged ?? filteredPenalty;
    const totalAccrued = sum?.totalAccruedInterest ?? filteredAccrued;

    return {
      totalRepaid,
      totalInterest,
      totalPenalty,
      totalCharges: totalInterest + totalPenalty,
      totalAccrued
    };
  });

  readonly topRecommendation = computed(() => {
    const list = this.accounts();
    if (!list || list.length === 0) return null;

    const activeLoans = list.filter(a => a.status === LoanStatus.Active && a.outstandingBalance > 0);
    if (activeLoans.length === 0) return null;

    const dir = this.selectedDirection();

    // 1. Debt Payoff Priority (Taken - Borrowed) -> "Konsa loan pehle bharna he"
    if (dir === 'taken' || dir === 'all') {
      const takenLoans = activeLoans.filter(a => a.direction === LoanDirection.Taken);
      if (takenLoans.length > 0) {
        const sorted = [...takenLoans].sort((a, b) => {
          if (b.priority !== a.priority) return b.priority - a.priority;
          if (b.interestRate !== a.interestRate) return b.interestRate - a.interestRate;
          if (a.dueDate && b.dueDate) return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
          return b.outstandingBalance - a.outstandingBalance;
        });

        const top = sorted[0];
        let reason = '';
        if (top.priority === 4) {
          reason = `🚨 Marked as Urgent! Clear this borrowed debt first to prevent penalty escalation and serious obligation default.`;
        } else if (top.interestRate > 0) {
          reason = `📈 High interest rate of ${top.interestRate}% p.a. Paying this debt off first (Debt Avalanche) minimizes unnecessary interest costs.`;
        } else if (top.dueDate) {
          reason = `📅 Scheduled due date is ${new Date(top.dueDate).toLocaleDateString()}. Prioritize settling this before the cutoff.`;
        } else {
          reason = `⚡ Top priority active debt. Clear this outstanding balance of ₹${top.outstandingBalance.toLocaleString('en-IN')} to reduce financial liabilities.`;
        }

        return {
          type: 'payoff' as const,
          loan: top,
          priority: top.priority,
          priorityName: this.getPriorityLabel(top.priority),
          reason
        };
      }
    }

    // 2. Recovery / Collection Priority (Given - Lent) -> "Konsa loan pehle lena / recover karna he"
    if (dir === 'given' || (dir === 'all' && activeLoans.some(a => a.direction === LoanDirection.Given))) {
      const givenLoans = activeLoans.filter(a => a.direction === LoanDirection.Given);
      if (givenLoans.length > 0) {
        const sorted = [...givenLoans].sort((a, b) => {
          if (b.priority !== a.priority) return b.priority - a.priority;
          if (a.dueDate && b.dueDate) return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
          return b.outstandingBalance - a.outstandingBalance;
        });

        const top = sorted[0];
        let reason = '';
        if (top.priority === 4) {
          reason = `🎯 Urgent recovery! Follow up immediately with ${top.counterparty} to recover the pending balance of ₹${top.outstandingBalance.toLocaleString('en-IN')}.`;
        } else if (top.dueDate) {
          reason = `📅 Lent to ${top.counterparty}, due on ${new Date(top.dueDate).toLocaleDateString()}. Initiate collection follow-up.`;
        } else {
          reason = `💰 Top priority receivable of ₹${top.outstandingBalance.toLocaleString('en-IN')} pending from ${top.counterparty}.`;
        }

        return {
          type: 'collect' as const,
          loan: top,
          priority: top.priority,
          priorityName: this.getPriorityLabel(top.priority),
          reason
        };
      }
    }

    return null;
  });

  ngOnInit(): void {
    this.loadLoans();
  }

  loadLoans(): void {
    this.loading.set(true);

    let direction: LoanDirection | null = null;
    if (this.selectedDirection() === 'given') {
      direction = LoanDirection.Given;
    } else if (this.selectedDirection() === 'taken') {
      direction = LoanDirection.Taken;
    }

    let status: LoanStatus | null = null;
    if (this.selectedStatus() === 'active') {
      status = LoanStatus.Active;
    } else if (this.selectedStatus() === 'closed') {
      status = LoanStatus.Closed;
    }

    let priority: LoanPriority | null = null;
    if (this.selectedPriority() !== 'all') {
      priority = Number(this.selectedPriority()) as LoanPriority;
    }

    this.loansService.getLoans({
      direction,
      status,
      priority,
      sortBy: this.selectedSort(),
      search: this.searchTerm() || undefined
    }).subscribe({
      next: (res) => {
        this.accounts.set(res.accounts);
        this.summary.set(res.summary);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  setDirection(direction: 'all' | 'given' | 'taken'): void {
    this.selectedDirection.set(direction);
    this.themeService.playClickSound();
    this.loadLoans();
  }

  setStatus(status: 'active' | 'closed' | 'all'): void {
    this.selectedStatus.set(status);
    this.themeService.playClickSound();
    this.loadLoans();
  }

  setPriorityFilter(priority: 'all' | '4' | '3' | '2' | '1'): void {
    this.selectedPriority.set(priority);
    this.themeService.playClickSound();
    this.loadLoans();
  }

  onSortChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedSort.set(val);
    this.themeService.playClickSound();
    this.loadLoans();
  }

  changeLoanPriority(loan: LoanAccount, newPriorityOrEvent: any): void {
    if (newPriorityOrEvent && typeof newPriorityOrEvent.stopPropagation === 'function') {
      newPriorityOrEvent.stopPropagation();
    }

    let newPriority: LoanPriority;
    if (typeof newPriorityOrEvent === 'number') {
      newPriority = newPriorityOrEvent as LoanPriority;
    } else if (newPriorityOrEvent?.target?.value) {
      newPriority = Number(newPriorityOrEvent.target.value) as LoanPriority;
    } else {
      newPriority = Number(newPriorityOrEvent) as LoanPriority;
    }

    if (!newPriority || isNaN(newPriority)) {
      return;
    }

    // Optimistically update local account immediately so UI is instantaneous
    loan.priority = newPriority;
    loan.priorityName = this.getPriorityLabel(newPriority);

    this.themeService.playClickSound();
    this.loansService.changePriority(loan.id, newPriority).subscribe({
      next: (res) => {
        this.themeService.playSuccessSound();
        if (res?.account) {
          loan.priority = res.account.priority;
          loan.priorityName = res.account.priorityName || this.getPriorityLabel(res.account.priority);
        }
        this.loadLoans();
      },
      error: () => {
        this.loadLoans();
      }
    });
  }

  setFormPriority(priority: number): void {
    this.loanForm.patchValue({ priority });
    this.themeService.playClickSound();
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

  setTab(tab: 'all' | 'given' | 'taken' | 'closed'): void {
    if (tab === 'closed') {
      this.selectedStatus.set('closed');
      this.selectedDirection.set('all');
    } else if (tab === 'given' || tab === 'taken') {
      this.selectedDirection.set(tab);
      this.selectedStatus.set('active');
    } else {
      this.selectedDirection.set('all');
      this.selectedStatus.set('active');
    }
    this.themeService.playClickSound();
    this.loadLoans();
  }

  onSearchInput(event: Event): void {
    const query = (event.target as HTMLInputElement).value;
    this.searchTerm.set(query);
    this.loadLoans();
  }

  viewLoan(id: string): void {
    this.router.navigate(['/loans', id]);
  }

  quickRecordTxn(loan: LoanAccount, event: Event): void {
    event.stopPropagation();
    this.router.navigate(['/loans', loan.id], { queryParams: { addTxn: '1' } });
  }

  getAdditionalDisbursed(acc: LoanAccount): number {
    return Math.max(0, (acc.totalDisbursed || 0) - acc.principal);
  }

  getRepaymentPercent(acc: LoanAccount): number {
    const basePrincipal = Math.max(acc.totalDisbursed || acc.principal, acc.principal);
    const totalDue = basePrincipal + (acc.totalInterest || 0) + (acc.totalPenalty || 0);
    if (totalDue <= 0) return 0;
    return Math.min(100, Math.round(((acc.totalRepaid || 0) / totalDue) * 1000) / 10);
  }

  isLoanOverdue(acc: LoanAccount): boolean {
    if (acc.status !== LoanStatus.Active || !acc.dueDate || acc.outstandingBalance <= 0) {
      return false;
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return new Date(acc.dueDate).getTime() < today.getTime();
  }

  getDaysUntilDue(acc: LoanAccount): number | null {
    if (!acc.dueDate) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(acc.dueDate);
    due.setHours(0, 0, 0, 0);
    return Math.ceil((due.getTime() - today.getTime()) / 86400000);
  }

  openCreateModal(): void {
    this.loanForm.reset({
      name: '',
      counterparty: '',
      direction: LoanDirection.Given,
      principal: null,
      interestRate: 0,
      interestType: LoanInterestType.None,
      priority: LoanPriority.Medium,
      startDate: new Date().toISOString().substring(0, 10),
      dueDate: '',
      note: ''
    });
    this.showCreateModal.set(true);
  }

  closeCreateModal(): void {
    this.showCreateModal.set(false);
  }

  submitCreateLoan(): void {
    if (this.loanForm.invalid) {
      this.loanForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const formVal = this.loanForm.value;

    const payload: CreateLoanRequest = {
      name: formVal.name!.trim(),
      counterparty: formVal.counterparty!.trim(),
      direction: formVal.direction!,
      principal: Number(formVal.principal),
      interestRate: Number(formVal.interestRate || 0),
      interestType: Number(formVal.interestType || 0),
      priority: Number(formVal.priority || 2),
      startDate: formVal.startDate!,
      dueDate: formVal.dueDate ? formVal.dueDate : null,
      note: formVal.note?.trim() || null
    };

    this.loansService.createLoan(payload).subscribe({
      next: (created) => {
        this.themeService.playSuccessSound();
        this.submitting.set(false);
        this.closeCreateModal();
        this.router.navigate(['/loans', created.account.id]);
      },
      error: () => {
        this.submitting.set(false);
      }
    });
  }

  async confirmDeleteLoan(loan: LoanAccount, event: Event): Promise<void> {
    event.stopPropagation();

    if (!this.deletionPermissionsService.canDelete('loans')) {
      this.toast.warning('Deletion is disabled for Loans in Settings. Enable it in Settings > Deletion Controls to delete this loan.');
      return;
    }

    if (loan.transactionCount > 0) {
      const confirmCascade = await this.confirmDialog.confirm({
        title: `Delete "${loan.name}" & ${loan.transactionCount} Transactions?`,
        message: `Loan "${loan.name}" currently has ${loan.transactionCount} recorded transaction(s). Deleting the loan will move all of its transactions and the loan account to the Recycle Bin.`,
        confirmLabel: 'Delete All & Move to Recycle Bin',
        variant: 'danger'
      });
      if (!confirmCascade) return;
    } else {
      const confirmed = await this.confirmDialog.confirm({
        title: 'Delete Loan',
        message: `Are you sure you want to delete "${loan.name}"? This will move it to the Recycle Bin.`,
        confirmLabel: 'Move to Recycle Bin',
        variant: 'danger'
      });
      if (!confirmed) return;
    }

    this.loansService.deleteLoan(loan.id).subscribe({
      next: () => {
        this.themeService.playDeleteSound();
        this.toast.success(`Loan "${loan.name}" moved to Recycle Bin.`);
        this.loadLoans();
      },
      error: (err) => {
        this.toast.error(err?.error?.detail || err?.error?.message || 'Failed to delete loan. Please check your settings or try again.');
      }
    });
  }
}
