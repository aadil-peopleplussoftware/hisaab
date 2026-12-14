import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { InvestmentsService } from './services/investments.service';
import {
  AssetAllocation,
  CreateHoldingRequest,
  getInvestmentTypeColor,
  Holding,
  InvestmentType,
  PortfolioSummary
} from './models/investment.model';
import { InrCurrencyPipe } from '../../shared/pipes/inr-currency.pipe';
import { StatCardComponent } from '../../shared/components/stat-card/stat-card.component';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';

@Component({
  selector: 'app-investments',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, InrCurrencyPipe, StatCardComponent],
  templateUrl: './investments.component.html',
  styleUrl: './investments.component.scss'
})
export class InvestmentsComponent implements OnInit {
  private readonly investmentsService = inject(InvestmentsService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  public readonly themeService = inject(ThemeService);

  readonly holdings = signal<Holding[]>([]);
  readonly summary = signal<PortfolioSummary | null>(null);
  readonly allocations = signal<AssetAllocation[]>([]);
  readonly loading = signal<boolean>(true);
  readonly submitting = signal<boolean>(false);
  readonly showCreateModal = signal<boolean>(false);

  readonly selectedType = signal<InvestmentType | null>(null);
  readonly searchTerm = signal<string>('');

  readonly holdingForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    type: [InvestmentType.MutualFund, [Validators.required]],
    initialInvestedAmount: [null as number | null, [Validators.required, Validators.min(1)]],
    currentValue: [null as number | null, [Validators.min(0)]],
    initialUnits: [null as number | null, [Validators.min(0)]],
    transactionDate: [new Date().toISOString().substring(0, 10)],
    note: ['']
  });

  goToMarketAi(): void {
    this.themeService.playClickSound();
    this.router.navigate(['/market-ai']);
  }

  async deleteHolding(h: Holding): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Delete Holding',
      message: `Are you sure you want to delete ${h.name}? This will move the holding and its transactions to the Recycle Bin.`,
      confirmLabel: 'Move to Recycle Bin',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.investmentsService.deleteHolding(h.id).subscribe({
      next: () => {
        this.themeService.playDeleteSound();
        this.toast.success(`${h.name} moved to Recycle Bin.`);
        this.loadInvestments();
      },
      error: (err) => {
        this.toast.error(err.error?.message || 'Failed to delete holding.');
      }
    });
  }

  ngOnInit(): void {
    this.loadInvestments();
  }

  loadInvestments(): void {
    this.loading.set(true);
    this.investmentsService.getInvestments(this.selectedType(), this.searchTerm() || undefined).subscribe({
      next: (res) => {
        this.holdings.set(res.holdings);
        this.summary.set(res.summary);
        this.allocations.set(res.allocations);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  setTypeFilter(type: InvestmentType | null): void {
    this.selectedType.set(type);
    this.loadInvestments();
  }

  onSearchInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.searchTerm.set(val);
    this.loadInvestments();
  }

  viewHolding(id: string): void {
    this.router.navigate(['/investments', id]);
  }

  openCreateModal(): void {
    this.holdingForm.reset({
      name: '',
      type: InvestmentType.MutualFund,
      initialInvestedAmount: null,
      currentValue: null,
      initialUnits: null,
      transactionDate: new Date().toISOString().substring(0, 10),
      note: ''
    });
    this.showCreateModal.set(true);
  }

  closeCreateModal(): void {
    this.showCreateModal.set(false);
  }

  submitCreateHolding(): void {
    if (this.holdingForm.invalid) {
      this.holdingForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const formVal = this.holdingForm.value;

    const payload: CreateHoldingRequest = {
      name: formVal.name!.trim(),
      type: Number(formVal.type),
      initialInvestedAmount: Number(formVal.initialInvestedAmount),
      currentValue: formVal.currentValue ? Number(formVal.currentValue) : Number(formVal.initialInvestedAmount),
      initialUnits: formVal.initialUnits ? Number(formVal.initialUnits) : null,
      transactionDate: formVal.transactionDate ? formVal.transactionDate : null,
      note: formVal.note?.trim() || null
    };

    this.investmentsService.createHolding(payload).subscribe({
      next: (res) => {
        this.themeService.playSuccessSound();
        this.submitting.set(false);
        this.closeCreateModal();
        this.router.navigate(['/investments', res.holding.id]);
      },
      error: () => {
        this.submitting.set(false);
      }
    });
  }

  getAllocationColor(type: InvestmentType): string {
    return getInvestmentTypeColor(type);
  }
}
