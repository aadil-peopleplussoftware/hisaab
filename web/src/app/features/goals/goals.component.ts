import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { GoalsService } from './services/goals.service';
import {
  AddGoalContributionRequest,
  CreateGoalRequest,
  GetGoalsResponse,
  Goal,
  GoalCategory,
  GoalPriority,
  GoalStatus,
  GoalsSummary,
  UpdateGoalRequest
} from './models/goal.model';
import { InrCurrencyPipe } from '../../shared/pipes/inr-currency.pipe';
import { StatCardComponent } from '../../shared/components/stat-card/stat-card.component';
import { ThemeService } from '../../core/services/theme.service';
import { DeletionPermissionsService } from '../../core/services/deletion-permissions.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';

interface GoalCategoryOption {
  value: GoalCategory;
  label: string;
  icon: string;
  defaultEmoji: string;
  defaultColor: string;
}

@Component({
  selector: 'app-goals',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, InrCurrencyPipe, StatCardComponent],
  templateUrl: './goals.component.html',
  styleUrl: './goals.component.scss'
})
export class GoalsComponent implements OnInit {
  private readonly goalsService = inject(GoalsService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  public readonly themeService = inject(ThemeService);
  public readonly deletionPermissionsService = inject(DeletionPermissionsService);

  public readonly loading = signal<boolean>(true);
  public readonly goals = signal<Goal[]>([]);
  public readonly summary = signal<GoalsSummary | null>(null);

  // Filters & State
  public readonly selectedStatus = signal<GoalStatus | null>(null);
  public selectedCategory: GoalCategory | null = null;
  public selectedPriority: GoalPriority | null = null;
  public searchQuery = '';
  public sortBy: 'deadline' | 'progress' | 'amount' | 'priority' = 'deadline';

  // Modals State
  public readonly showGoalModal = signal<boolean>(false);
  public readonly isEditing = signal<boolean>(false);
  public readonly editingGoalId = signal<string | null>(null);
  public readonly isSaving = signal<boolean>(false);

  public readonly depositTargetGoal = signal<Goal | null>(null);
  public readonly isDepositing = signal<boolean>(false);

  // Category Presets
  public readonly categoryOptions: GoalCategoryOption[] = [
    { value: GoalCategory.EmergencyFund, label: 'Emergency Fund', icon: '🛡️', defaultEmoji: '🛡️', defaultColor: '#10b981' },
    { value: GoalCategory.DreamHome, label: 'Dream Home / Flat', icon: '🏡', defaultEmoji: '🏡', defaultColor: '#0b57d0' },
    { value: GoalCategory.Vehicle, label: 'Vehicle (Car / Bike)', icon: '🚗', defaultEmoji: '🚗', defaultColor: '#f59e0b' },
    { value: GoalCategory.Vacation, label: 'Vacation / Travel', icon: '✈️', defaultEmoji: '✈️', defaultColor: '#06b6d4' },
    { value: GoalCategory.Gadget, label: 'Tech Gadget / Phone', icon: '💻', defaultEmoji: '💻', defaultColor: '#8b5cf6' },
    { value: GoalCategory.Wedding, label: 'Wedding / Family Event', icon: '💍', defaultEmoji: '💍', defaultColor: '#ec4899' },
    { value: GoalCategory.Education, label: 'Education / Upskilling', icon: '🎓', defaultEmoji: '🎓', defaultColor: '#3b82f6' },
    { value: GoalCategory.Retirement, label: 'Retirement Wealth', icon: '📈', defaultEmoji: '📈', defaultColor: '#14b8a6' },
    { value: GoalCategory.Business, label: 'Business Venture', icon: '🚀', defaultEmoji: '🚀', defaultColor: '#6366f1' },
    { value: GoalCategory.Other, label: 'Other Goal Milestone', icon: '🎯', defaultEmoji: '🎯', defaultColor: '#64748b' }
  ];

  public readonly emojiPresets: string[] = ['🚗', '🏡', '✈️', '💻', '💍', '🎓', '🛡️', '📈', '🚀', '🏖️', '📱', '⌚', '🚴', '🏠', '💰', '🪙'];
  public readonly colorPresets: string[] = ['#0b57d0', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#dc2626', '#64748b'];

  // Form definitions
  public newGoalForm = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(150)]],
    description: [''],
    category: [GoalCategory.Vehicle, Validators.required],
    targetAmount: [null as number | null, [Validators.required, Validators.min(1)]],
    initialAmount: [null as number | null, [Validators.min(0)]],
    targetDate: [''],
    priority: [GoalPriority.Medium, Validators.required],
    color: ['#0b57d0'],
    icon: ['🚗']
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

  public depositForm = this.fb.group({
    amount: [null as number | null, [Validators.required, Validators.min(1)]],
    contributionDate: [new Date().toISOString().substring(0, 10), Validators.required],
    source: ['Monthly Savings'],
    notes: ['']
  });

  // Computed Top Advisor Goal (the one closest to deadline or highest priority that is still in progress)
  public readonly topAdvisorGoal = computed(() => {
    const active = this.goals().filter(g => g.status === GoalStatus.InProgress && g.remainingAmount > 0);
    if (!active.length) return null;

    // Sort by urgent priority first, or closest deadline
    const sorted = [...active].sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      if (a.daysRemaining != null && b.daysRemaining != null) return a.daysRemaining - b.daysRemaining;
      if (a.daysRemaining != null) return -1;
      if (b.daysRemaining != null) return 1;
      return b.percentageAchieved - a.percentageAchieved;
    });

    return sorted[0];
  });

  // Filtered & Sorted Goals
  public readonly filteredGoals = computed(() => {
    let list = [...this.goals()];

    // Status filter
    if (this.selectedStatus() !== null) {
      list = list.filter(g => g.status === this.selectedStatus());
    }

    // Category filter
    if (this.selectedCategory !== null) {
      list = list.filter(g => g.category === this.selectedCategory);
    }

    // Priority filter
    if (this.selectedPriority !== null) {
      list = list.filter(g => g.priority === this.selectedPriority);
    }

    // Search query
    if (this.searchQuery.trim()) {
      const q = this.searchQuery.toLowerCase();
      list = list.filter(g =>
        g.title.toLowerCase().includes(q) ||
        (g.description && g.description.toLowerCase().includes(q)) ||
        g.categoryName.toLowerCase().includes(q)
      );
    }

    // Sorting
    switch (this.sortBy) {
      case 'deadline':
        list.sort((a, b) => {
          if (a.targetDate && b.targetDate) return new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime();
          if (a.targetDate) return -1;
          if (b.targetDate) return 1;
          return 0;
        });
        break;
      case 'progress':
        list.sort((a, b) => b.percentageAchieved - a.percentageAchieved);
        break;
      case 'amount':
        list.sort((a, b) => b.targetAmount - a.targetAmount);
        break;
      case 'priority':
        list.sort((a, b) => b.priority - a.priority);
        break;
    }

    return list;
  });

  ngOnInit(): void {
    this.loadGoals();
  }

  public loadGoals(): void {
    this.loading.set(true);
    this.goalsService.getGoals({
      status: this.selectedStatus(),
      category: this.selectedCategory,
      priority: this.selectedPriority,
      search: this.searchQuery.trim() || null
    }).subscribe({
      next: (res: GetGoalsResponse) => {
        this.goals.set(res.goals);
        this.summary.set(res.summary);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Failed to load goals:', err);
        this.loading.set(false);
      }
    });
  }

  public setStatusFilter(status: GoalStatus | null): void {
    this.themeService.playClickSound();
    this.selectedStatus.set(status);
    this.loadGoals();
  }

  public onSearchChange(): void {
    this.loadGoals();
  }

  public sortGoals(): void {
    this.themeService.playClickSound();
  }

  public resetFilters(): void {
    this.themeService.playClickSound();
    this.selectedStatus.set(null);
    this.selectedCategory = null;
    this.selectedPriority = null;
    this.searchQuery = '';
    this.loadGoals();
  }

  public viewGoalDetail(id: string): void {
    this.themeService.playClickSound();
    this.router.navigate(['/goals', id]);
  }

  public getGradient(color: string): string {
    return `linear-gradient(90deg, ${color} 0%, #10b981 100%)`;
  }

  // CREATE / EDIT MODAL METHODS
  public openCreateModal(): void {
    this.themeService.playClickSound();
    this.isEditing.set(false);
    this.editingGoalId.set(null);
    this.newGoalForm.reset({
      title: '',
      description: '',
      category: GoalCategory.Vehicle,
      targetAmount: null,
      initialAmount: null,
      targetDate: '',
      priority: GoalPriority.Medium,
      color: '#0b57d0',
      icon: '🚗'
    });
    this.showGoalModal.set(true);
  }

  public openEditModal(goal: Goal): void {
    this.themeService.playClickSound();
    this.isEditing.set(true);
    this.editingGoalId.set(goal.id);

    const formattedDate = goal.targetDate ? goal.targetDate.substring(0, 10) : '';

    this.editGoalForm.reset({
      title: goal.title,
      description: goal.description || '',
      category: goal.category,
      targetAmount: goal.targetAmount,
      targetDate: formattedDate,
      priority: goal.priority,
      status: goal.status,
      color: goal.color || '#0b57d0',
      icon: goal.icon || '🎯'
    });

    this.showGoalModal.set(true);
  }

  public closeGoalModal(): void {
    this.showGoalModal.set(false);
    this.isEditing.set(false);
    this.editingGoalId.set(null);
  }

  public onCategorySelected(catVal: number | string): void {
    const num = Number(catVal);
    const cat = this.categoryOptions.find(c => c.value === num);
    if (cat) {
      if (this.isEditing()) {
        this.editGoalForm.patchValue({
          icon: cat.defaultEmoji,
          color: cat.defaultColor
        });
      } else {
        this.newGoalForm.patchValue({
          icon: cat.defaultEmoji,
          color: cat.defaultColor
        });
      }
    }
  }

  public setEmoji(emo: string): void {
    this.themeService.playClickSound();
    if (this.isEditing()) {
      this.editGoalForm.patchValue({ icon: emo });
    } else {
      this.newGoalForm.patchValue({ icon: emo });
    }
  }

  public setColor(color: string): void {
    this.themeService.playClickSound();
    if (this.isEditing()) {
      this.editGoalForm.patchValue({ color });
    } else {
      this.newGoalForm.patchValue({ color });
    }
  }

  public saveGoal(): void {
    if (this.isEditing()) {
      if (this.editGoalForm.invalid) return;
      const id = this.editingGoalId();
      if (!id) return;

      this.isSaving.set(true);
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
        next: () => {
          this.themeService.playSuccessSound();
          this.isSaving.set(false);
          this.closeGoalModal();
          this.loadGoals();
        },
        error: (err) => {
          console.error('Failed to update goal:', err);
          this.isSaving.set(false);
        }
      });
    } else {
      if (this.newGoalForm.invalid) return;
      this.isSaving.set(true);
      const val = this.newGoalForm.value;
      const payload: CreateGoalRequest = {
        title: val.title!,
        description: val.description || null,
        category: Number(val.category) as GoalCategory,
        targetAmount: Number(val.targetAmount),
        initialAmount: val.initialAmount ? Number(val.initialAmount) : null,
        targetDate: val.targetDate ? new Date(val.targetDate).toISOString() : null,
        priority: Number(val.priority) as GoalPriority,
        color: val.color || null,
        icon: val.icon || null
      };

      this.goalsService.createGoal(payload).subscribe({
        next: () => {
          this.themeService.playSuccessSound();
          this.isSaving.set(false);
          this.closeGoalModal();
          this.loadGoals();
        },
        error: (err) => {
          console.error('Failed to create goal:', err);
          this.isSaving.set(false);
        }
      });
    }
  }

  // STATUS TOGGLE & DELETE
  public toggleGoalStatus(goal: Goal, newStatus: GoalStatus): void {
    this.themeService.playClickSound();
    this.goalsService.changeGoalStatus(goal.id, newStatus).subscribe({
      next: () => {
        this.themeService.playSuccessSound();
        this.loadGoals();
      },
      error: (err) => console.error('Failed to change status:', err)
    });
  }

  public async confirmDeleteGoal(goal: Goal): Promise<void> {
    if (!this.deletionPermissionsService.canDelete('goals')) {
      this.toast.warning('Goal deletion is currently disabled in your Settings. Please enable it in Settings > Deletion Control Center.');
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Delete Goal',
      message: `Are you sure you want to delete "${goal.title}"? This will also remove all contribution history for this goal.`,
      confirmLabel: 'Delete Goal',
      variant: 'danger'
    });
    if (confirmed) {
      this.themeService.playDeleteSound();
      this.goalsService.deleteGoal(goal.id).subscribe({
        next: () => {
          this.toast.success(`Goal "${goal.title}" deleted.`);
          this.loadGoals();
        },
        error: (err) => console.error('Failed to delete goal:', err)
      });
    }
  }

  // QUICK DEPOSIT MODAL METHODS
  public openDepositModal(goal: Goal): void {
    this.themeService.playClickSound();
    this.depositTargetGoal.set(goal);
    this.depositForm.reset({
      amount: null,
      contributionDate: new Date().toISOString().substring(0, 10),
      source: 'Monthly Savings',
      notes: ''
    });
  }

  public closeDepositModal(): void {
    this.depositTargetGoal.set(null);
  }

  public addPresetDeposit(amt: number): void {
    this.themeService.playClickSound();
    this.depositForm.patchValue({ amount: amt });
  }

  public submitDeposit(): void {
    if (this.depositForm.invalid) return;
    const target = this.depositTargetGoal();
    if (!target) return;

    this.isDepositing.set(true);
    const val = this.depositForm.value;
    const payload: AddGoalContributionRequest = {
      amount: Number(val.amount),
      contributionDate: val.contributionDate ? new Date(val.contributionDate).toISOString() : new Date().toISOString(),
      source: val.source || null,
      notes: val.notes || null
    };

    this.goalsService.addContribution(target.id, payload).subscribe({
      next: () => {
        this.themeService.playSuccessSound();
        this.isDepositing.set(false);
        this.closeDepositModal();
        this.loadGoals();
      },
      error: (err) => {
        console.error('Failed to deposit:', err);
        this.isDepositing.set(false);
      }
    });
  }
}

