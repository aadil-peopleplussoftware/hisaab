import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { InvestmentsService } from '../services/investments.service';
import {
  CreateInvestmentTransactionRequest,
  getInvestmentTypeColor,
  HoldingDetail,
  InvestmentTransactionKind,
  InvestmentType,
  UpdateHoldingRequest
} from '../models/investment.model';
import { InrCurrencyPipe } from '../../../shared/pipes/inr-currency.pipe';
import { StatCardComponent } from '../../../shared/components/stat-card/stat-card.component';
import { DeletionPermissionsService } from '../../../core/services/deletion-permissions.service';
import { ThemeService } from '../../../core/services/theme.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';

@Component({
  selector: 'app-holding-detail',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, InrCurrencyPipe, StatCardComponent],
  templateUrl: './holding-detail.component.html',
  styleUrl: './holding-detail.component.scss'
})
export class HoldingDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly investmentsService = inject(InvestmentsService);
  private readonly deletionPermissionsService = inject(DeletionPermissionsService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly fb = inject(FormBuilder);
  public readonly themeService = inject(ThemeService);

  readonly detail = signal<HoldingDetail | null>(null);
  readonly loading = signal<boolean>(true);
  readonly submitting = signal<boolean>(false);
  readonly showAddTxnModal = signal<boolean>(false);
  readonly showUpdateValModal = signal<boolean>(false);
  readonly showEditModal = signal<boolean>(false);
  readonly today = new Date();

  readonly txnForm = this.fb.group({
    kind: [InvestmentTransactionKind.Buy, [Validators.required]],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    units: [null as number | null, [Validators.min(0)]],
    transactionDate: [new Date().toISOString().substring(0, 10), [Validators.required]],
    updatedCurrentValue: [null as number | null, [Validators.min(0)]],
    note: ['']
  });

  readonly valForm = this.fb.group({
    currentValue: [null as number | null, [Validators.required, Validators.min(0)]]
  });

  readonly editForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    type: [InvestmentType.MutualFund, [Validators.required]],
    note: ['']
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.router.navigate(['/investments']);
      return;
    }
    this.loadDetail(id);
  }

  loadDetail(id: string): void {
    this.loading.set(true);
    this.investmentsService.getHoldingById(id).subscribe({
      next: (res) => {
        this.detail.set(res);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.router.navigate(['/investments']);
      }
    });
  }

  goBack(): void {
    this.router.navigate(['/investments']);
  }

  printReport(): void {
    window.print();
  }

  openAddTxnModal(): void {
    this.txnForm.reset({
      kind: InvestmentTransactionKind.Buy,
      amount: null,
      units: null,
      transactionDate: new Date().toISOString().substring(0, 10),
      updatedCurrentValue: null,
      note: ''
    });
    this.showAddTxnModal.set(true);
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

    const payload: CreateInvestmentTransactionRequest = {
      kind: Number(formVal.kind),
      amount: Number(formVal.amount),
      units: formVal.units ? Number(formVal.units) : null,
      transactionDate: formVal.transactionDate!,
      updatedCurrentValue: formVal.updatedCurrentValue ? Number(formVal.updatedCurrentValue) : null,
      note: formVal.note?.trim() || null
    };

    this.investmentsService.createTransaction(current.holding.id, payload).subscribe({
      next: (res) => {
        this.themeService.playSuccessSound();
        this.detail.set(res);
        this.submitting.set(false);
        this.closeAddTxnModal();
      },
      error: () => {
        this.submitting.set(false);
      }
    });
  }

  async deleteTransaction(txnId: string): Promise<void> {
    if (!this.deletionPermissionsService.canDelete('investments')) {
      this.toast.warning('Deletion is disabled for Investments in Settings. Enable it in Settings > Deletion Controls to delete this transaction.');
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
      this.investmentsService.deleteTransaction(current.holding.id, txnId).subscribe({
        next: () => {
          this.themeService.playDeleteSound();
          this.toast.success('Transaction moved to Recycle Bin.');
          this.loadDetail(current.holding.id);
        }
      });
    }
  }

  openUpdateValModal(): void {
    const current = this.detail();
    if (!current) return;

    this.valForm.patchValue({
      currentValue: current.holding.currentValue
    });
    this.showUpdateValModal.set(true);
  }

  closeUpdateValModal(): void {
    this.showUpdateValModal.set(false);
  }

  submitUpdateValuation(): void {
    const current = this.detail();
    if (!current || this.valForm.invalid) {
      this.valForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const formVal = this.valForm.value;

    const payload: UpdateHoldingRequest = {
      name: current.holding.name,
      type: current.holding.type,
      currentValue: Number(formVal.currentValue),
      note: current.holding.note
    };

    this.investmentsService.updateHolding(current.holding.id, payload).subscribe({
      next: (res) => {
        this.themeService.playSuccessSound();
        this.detail.set(res);
        this.submitting.set(false);
        this.closeUpdateValModal();
      },
      error: () => {
        this.submitting.set(false);
      }
    });
  }

  openEditModal(): void {
    const current = this.detail();
    if (!current) return;

    this.editForm.patchValue({
      name: current.holding.name,
      type: current.holding.type,
      note: current.holding.note || ''
    });
    this.showEditModal.set(true);
  }

  closeEditModal(): void {
    this.showEditModal.set(false);
  }

  submitEditHolding(): void {
    const current = this.detail();
    if (!current || this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const formVal = this.editForm.value;

    const payload: UpdateHoldingRequest = {
      name: formVal.name!.trim(),
      type: Number(formVal.type),
      currentValue: current.holding.currentValue,
      note: formVal.note?.trim() || null
    };

    this.investmentsService.updateHolding(current.holding.id, payload).subscribe({
      next: (res) => {
        this.themeService.playSuccessSound();
        this.detail.set(res);
        this.submitting.set(false);
        this.closeEditModal();
      },
      error: () => {
        this.submitting.set(false);
      }
    });
  }

  async confirmDeleteHolding(): Promise<void> {
    if (!this.deletionPermissionsService.canDelete('investments')) {
      this.toast.warning('Deletion is disabled for Investments in Settings. Enable it in Settings > Deletion Controls to delete this holding.');
      return;
    }

    const current = this.detail();
    if (!current) return;

    const confirmed = await this.confirmDialog.confirm({
      title: 'Delete Holding',
      message: `Are you sure you want to delete ${current.holding.name}? This will move the holding and its transactions to the Recycle Bin.`,
      confirmLabel: 'Move to Recycle Bin',
      variant: 'danger'
    });
    if (confirmed) {
      this.investmentsService.deleteHolding(current.holding.id).subscribe({
        next: () => {
          this.themeService.playDeleteSound();
          this.toast.success(`${current.holding.name} moved to Recycle Bin.`);
          this.router.navigate(['/investments']);
        }
      });
    }
  }

  getKindBadgeClass(kind: InvestmentTransactionKind): string {
    switch (kind) {
      case InvestmentTransactionKind.Buy: return 'badge-buy';
      case InvestmentTransactionKind.Sell: return 'badge-sell';
      case InvestmentTransactionKind.Dividend: return 'badge-dividend';
      default: return '';
    }
  }

  getAmountColorClass(kind: InvestmentTransactionKind): string {
    switch (kind) {
      case InvestmentTransactionKind.Buy: return 'text-buy';
      case InvestmentTransactionKind.Sell: return 'text-sell';
      case InvestmentTransactionKind.Dividend: return 'text-dividend';
      default: return 'text-main';
    }
  }

  getAllocationColor(type: InvestmentType): string {
    return getInvestmentTypeColor(type);
  }
}

