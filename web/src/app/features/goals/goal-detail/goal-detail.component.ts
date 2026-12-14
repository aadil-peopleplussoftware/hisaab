import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { GoalsService } from '../services/goals.service';
import {
  AddGoalContributionRequest,
  Goal,
  GoalCategory,
  GoalContribution,
  GoalDetail,
  GoalPriority,
  GoalStatus,
  UpdateGoalRequest
} from '../models/goal.model';
import { InrCurrencyPipe } from '../../../shared/pipes/inr-currency.pipe';
import { StatCardComponent } from '../../../shared/components/stat-card/stat-card.component';
import { ThemeService } from '../../../core/services/theme.service';
import { DeletionPermissionsService } from '../../../core/services/deletion-permissions.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';

@Component({
  selector: 'app-goal-detail',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, InrCurrencyPipe, StatCardComponent],
  templateUrl: './goal-detail.component.html',
  styleUrl: './goal-detail.component.scss'
})
export class GoalDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly goalsService = inject(GoalsService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  public readonly themeService = inject(ThemeService);
  public readonly deletionPermissionsService = inject(DeletionPermissionsService);

  public readonly goalId = signal<string | null>(null);
  public readonly loading = signal<boolean>(true);
  public readonly detail = signal<GoalDetail | null>(null);

  // Modals state
  public readonly showDepositModal = signal<boolean>(false);
  public readonly isDepositing = signal<boolean>(false);

  public readonly showEditModal = signal<boolean>(false);
  public readonly isEditingSaving = signal<boolean>(false);

  public readonly emojiPresets: string[] = ['🚗', '🏡', '✈️', '💻', '💍', '🎓', '🛡️', '📈', '🚀', '🏖️', '📱', '⌚', '🚴', '🏠', '💰', '🪙'];
  public readonly colorPresets: string[] = ['#0b57d0', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#dc2626', '#64748b'];

  public depositForm = this.fb.group({
    amount: [null as number | null, [Validators.required, Validators.min(1)]],
    contributionDate: [new Date().toISOString().substring(0, 10), Validators.required],
    source: ['Monthly Savings'],
    notes: ['']
  });

  public editGoalForm = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(150)]],
    description: [''],
    category: [GoalCategory.Vehicle, Validators.required],
    targetAmount: [null as number | null, [Validators.required, Validators.min(1)]],
    targetDate: [''],
    priority: [GoalPriority.Medium, Validators.required],
    status: [GoalStatus.InProgress, Validators.required],
    color: ['#0b57d0'],
    icon: ['🚗']
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.goalId.set(id);
      this.loadGoalDetail(id);
    } else {
      this.goBack();
    }
  }

  public loadGoalDetail(id: string): void {
    this.loading.set(true);
    this.goalsService.getGoalById(id).subscribe({
      next: (res: GoalDetail) => {
        this.detail.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Failed to load goal detail:', err);
        this.loading.set(false);
      }
    });
  }

  public goBack(): void {
    this.themeService.playClickSound();
    this.router.navigate(['/goals']);
  }

  public getGradient(color: string): string {
    return `linear-gradient(90deg, ${color} 0%, #10b981 100%)`;
  }

  // STATUS CHANGE
  public changeStatus(newStatus: GoalStatus): void {
    const id = this.goalId();
    if (!id) return;
    this.themeService.playClickSound();
    this.goalsService.changeGoalStatus(id, newStatus).subscribe({
      next: () => {
        this.themeService.playSuccessSound();
        this.loadGoalDetail(id);
      },
      error: (err) => console.error('Failed to change status:', err)
    });
  }

  // DELETE GOAL
  public async confirmDeleteGoal(): Promise<void> {
    if (!this.deletionPermissionsService.canDelete('goals')) {
      this.toast.warning('Goal deletion is currently disabled in your Settings.');
      return;
    }

    const d = this.detail();
    if (!d) return;

    const confirmed = await this.confirmDialog.confirm({
      title: 'Delete Goal',
      message: `Are you sure you want to delete "${d.goal.title}"? This cannot be undone.`,
      confirmLabel: 'Delete Goal',
      variant: 'danger'
    });
    if (confirmed) {
      this.themeService.playDeleteSound();
      this.goalsService.deleteGoal(d.goal.id).subscribe({
        next: () => {
          this.toast.success(`Goal "${d.goal.title}" deleted.`);
          this.router.navigate(['/goals']);
        },
        error: (err) => console.error('Failed to delete goal:', err)
      });
    }
  }

  // DEPOSIT MODAL
  public openDepositModal(): void {
    this.themeService.playClickSound();
    this.depositForm.reset({
      amount: null,
      contributionDate: new Date().toISOString().substring(0, 10),
      source: 'Monthly Savings',
      notes: ''
    });
    this.showDepositModal.set(true);
  }

  public closeDepositModal(): void {
    this.showDepositModal.set(false);
  }

  public addPresetDeposit(amt: number): void {
    this.themeService.playClickSound();
    this.depositForm.patchValue({ amount: amt });
  }

  public submitDeposit(): void {
    if (this.depositForm.invalid) return;
    const id = this.goalId();
    if (!id) return;

    this.isDepositing.set(true);
    const val = this.depositForm.value;
    const payload: AddGoalContributionRequest = {
      amount: Number(val.amount),
      contributionDate: val.contributionDate ? new Date(val.contributionDate).toISOString() : new Date().toISOString(),
      source: val.source || null,
      notes: val.notes || null
    };

    this.goalsService.addContribution(id, payload).subscribe({
      next: (updatedDetail: GoalDetail) => {
        this.themeService.playSuccessSound();
        this.isDepositing.set(false);
        this.closeDepositModal();
        this.detail.set(updatedDetail);
      },
      error: (err) => {
        console.error('Failed to add contribution:', err);
        this.isDepositing.set(false);
      }
    });
  }

  // DELETE CONTRIBUTION
  public async confirmDeleteContribution(contribId: string, amount: number): Promise<void> {
    const id = this.goalId();
    if (!id) return;

    const confirmed = await this.confirmDialog.confirm({
      title: 'Delete Deposit',
      message: `Delete this savings deposit of ${this.themeService.formatCurrency(amount)}?`,
      confirmLabel: 'Delete',
      variant: 'danger'
    });
    if (confirmed) {
      this.themeService.playDeleteSound();
      this.goalsService.deleteContribution(id, contribId).subscribe({
        next: () => {
          this.toast.success('Deposit removed.');
          this.loadGoalDetail(id);
        },
        error: (err) => console.error('Failed to delete contribution:', err)
      });
    }
  }

  // EDIT GOAL MODAL
  public openEditModal(): void {
    const d = this.detail();
    if (!d) return;

    this.themeService.playClickSound();
    const formattedDate = d.goal.targetDate ? d.goal.targetDate.substring(0, 10) : '';

    this.editGoalForm.reset({
      title: d.goal.title,
      description: d.goal.description || '',
      category: d.goal.category,
      targetAmount: d.goal.targetAmount,
      targetDate: formattedDate,
      priority: d.goal.priority,
      status: d.goal.status,
      color: d.goal.color || '#0b57d0',
      icon: d.goal.icon || '🎯'
    });

    this.showEditModal.set(true);
  }

  public closeEditModal(): void {
    this.showEditModal.set(false);
  }

  public setEmoji(emo: string): void {
    this.themeService.playClickSound();
    this.editGoalForm.patchValue({ icon: emo });
  }

  public setColor(color: string): void {
    this.themeService.playClickSound();
    this.editGoalForm.patchValue({ color });
  }

  public submitEditGoal(): void {
    if (this.editGoalForm.invalid) return;
    const id = this.goalId();
    if (!id) return;

    this.isEditingSaving.set(true);
    const val = this.editGoalForm.value;
    const payload: UpdateGoalRequest = {
      title: val.title!,
      description: val.description || null,
      category: Number(val.category) as GoalCategory,
      targetAmount: Number(val.targetAmount),
      targetDate: val.targetDate ? new Date(val.targetDate).toISOString() : null,
      priority: Number(val.priority) as GoalPriority,
      status: Number(val.status) as GoalStatus,
      color: val.color || null,
      icon: val.icon || null
    };

    this.goalsService.updateGoal(id, payload).subscribe({
      next: (updatedDetail: GoalDetail) => {
        this.themeService.playSuccessSound();
        this.isEditingSaving.set(false);
        this.closeEditModal();
        this.detail.set(updatedDetail);
      },
      error: (err) => {
        console.error('Failed to update goal:', err);
        this.isEditingSaving.set(false);
      }
    });
  }
}

