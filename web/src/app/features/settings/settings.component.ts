import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { SettingsService } from './services/settings.service';
import { AdminUser, AuditLogItem, SystemHealth, UserProfile } from './models/settings.model';
import { ThemeService } from '../../core/services/theme.service';
import { AuthService } from '../../core/services/auth.service';
import { TransactionsService } from '../transactions/services/transactions.service';
import { Category, TransactionType } from '../transactions/models/transaction.model';
import { HttpClient } from '@angular/common/http';
import { DeletionPermissionsService, DeletionPermissions } from '../../core/services/deletion-permissions.service';
import { RoleRightsService, ModuleRight, RoleSummary, UserRoleAssignment } from '../../core/services/role-rights.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { NavIconComponent } from '../../shared/components/nav-icon/nav-icon.component';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, NavIconComponent],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss'
})
export class SettingsComponent implements OnInit {
  private readonly settingsService = inject(SettingsService);
  private readonly transactionsService = inject(TransactionsService);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  readonly themeService = inject(ThemeService);
  readonly authService = inject(AuthService);
  public readonly deletionPermissionsService = inject(DeletionPermissionsService);
  public readonly deletionPerms = this.deletionPermissionsService.permissions;
  public readonly roleRightsService = inject(RoleRightsService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly activeTab = signal<'preferences' | 'appearance' | 'categories' | 'export' | 'deletion-rights' | 'role-rights' | 'privacy' | 'admin'>('preferences');
  readonly profile = signal<UserProfile | null>(null);
  readonly categories = signal<Category[]>([]);
  readonly saving = signal<boolean>(false);
  readonly savingIncomePrivacy = signal<boolean>(false);
  readonly exporting = signal<string | null>(null);
  readonly alertMessage = signal<string | null>(null);
  readonly isAlertError = signal<boolean>(false);

  // Role & Rights signals
  readonly roleRightsSubView = signal<'matrix' | 'users'>('matrix');
  readonly rolesList = signal<RoleSummary[]>([]);
  readonly selectedRole = signal<string>('Admin');
  readonly roleRightsMatrix = signal<ModuleRight[]>([]);
  readonly roleRightsLoading = signal<boolean>(false);
  readonly roleRightsSaving = signal<boolean>(false);
  readonly userRoleAssignments = signal<UserRoleAssignment[]>([]);
  readonly userRolesLoading = signal<boolean>(false);
  readonly showCreateRoleModal = signal<boolean>(false);
  newRoleName = '';
  newRoleDescription = '';
  newRoleCopyFrom = 'User';

  // Theme category filter & computed helpers
  readonly themeCategoryFilter = signal<'all' | 'combination' | 'light' | 'dark' | 'colorful'>('all');
  readonly filteredThemes = computed(() => {
    const filter = this.themeCategoryFilter();
    if (filter === 'all') return this.themeService.availableThemes;
    return this.themeService.availableThemes.filter(t => t.category === filter);
  });
  readonly activeThemeDef = computed(() => {
    const curr = this.themeService.currentTheme();
    return this.themeService.availableThemes.find(t => t.id === curr) || this.themeService.availableThemes[0];
  });

  countThemesByCategory(cat: string): number {
    return this.themeService.availableThemes.filter(t => t.category === cat).length;
  }

  testSound(type: 'click' | 'success' | 'delete' | 'nav'): void {
    this.themeService.previewSound(type);
  }

  // Preference form model
  prefForm = {
    fullName: '',
    timezone: 'Asia/Kolkata',
    locale: 'en-IN'
  };

  // Category Modal state
  readonly showCategoryModal = signal<boolean>(false);
  newCatType: TransactionType = 2; // Expense by default
  newCatName = '';
  newCatColor = '#ef4444';

  // Danger zone modal
  readonly showDeleteModal = signal<boolean>(false);
  deleteConfirmText = '';

  // Admin section
  readonly adminView = signal<'users' | 'audit' | 'health'>('users');
  readonly adminUsers = signal<AdminUser[]>([]);
  readonly adminUserStatusFilter = signal<'active' | 'all' | 'inactive'>('active');
  readonly filteredAdminUsers = computed(() => {
    const list = this.adminUsers();
    const filter = this.adminUserStatusFilter();
    if (filter === 'active') {
      return list.filter(u => u.isActive && !u.isDeleted);
    } else if (filter === 'inactive') {
      return list.filter(u => !u.isActive || u.isDeleted);
    }
    return list;
  });
  readonly auditLogs = signal<AuditLogItem[]>([]);
  readonly systemHealth = signal<SystemHealth | null>(null);
  auditSearch = '';

  get isAdmin(): boolean {
    const u = this.authService.currentUser();
    return u?.role === 'Admin';
  }

  expenseCategories = () => this.categories().filter(c => c.type === 2);
  incomeCategories = () => this.categories().filter(c => c.type === 1);

  ngOnInit(): void {
    this.loadPreferences();
    this.loadCategories();
    this.deletionPermissionsService.fetchPermissions().subscribe({
      error: (e) => console.warn('Could not fetch deletion permissions on settings init:', e)
    });
  }

  setTab(tab: 'preferences' | 'appearance' | 'categories' | 'export' | 'deletion-rights' | 'role-rights' | 'privacy' | 'admin'): void {
    this.activeTab.set(tab);
    if (tab === 'admin') {
      this.loadAdminData();
    }
    if (tab === 'role-rights') {
      this.loadRoleRightsData();
    }
    if (tab === 'deletion-rights') {
      this.deletionPermissionsService.fetchPermissions().subscribe({
        error: (e) => console.warn('Could not refresh deletion permissions on tab open:', e)
      });
    }
  }

  togglePermission(module: keyof DeletionPermissions): void {
    const current = this.deletionPerms();
    const updatedVal = !current[module];
    const payload = { [module]: updatedVal };
    this.deletionPermissionsService.updatePermissions(payload).subscribe({
      next: () => {
        this.themeService.playClickSound();
        this.alertMessage.set(`Deletion for ${module.toUpperCase()} is now ${updatedVal ? 'ON (Allowed)' : 'OFF (Blocked)'} and saved to database.`);
        this.isAlertError.set(false);
      },
      error: () => {
        this.alertMessage.set('Failed to update deletion permission on server.');
        this.isAlertError.set(true);
      }
    });
  }

  setAllPermissions(allow: boolean): void {
    const payload: DeletionPermissions = {
      transactions: allow,
      categories: allow,
      loans: allow,
      epfo: allow,
      investments: allow,
      business: allow,
      goals: allow
    };
    this.deletionPermissionsService.updatePermissions(payload).subscribe({
      next: () => {
        this.themeService.playClickSound();
        this.alertMessage.set(`All modules deletion permissions saved in database as ${allow ? 'ALLOWED (ON)' : 'LOCKED (OFF)'}.`);
        this.isAlertError.set(false);
      },
      error: () => {
        this.alertMessage.set('Failed to update deletion permissions.');
        this.isAlertError.set(true);
      }
    });
  }

  reloadDeletionPermissions(): void {
    this.deletionPermissionsService.fetchPermissions().subscribe({
      next: () => {
        this.themeService.playClickSound();
        this.alertMessage.set('Deletion controls successfully re-synchronized from database.');
        this.isAlertError.set(false);
      },
      error: () => {
        this.alertMessage.set('Failed to re-sync deletion permissions from server.');
        this.isAlertError.set(true);
      }
    });
  }

  loadPreferences(): void {
    this.settingsService.getPreferences().subscribe({
      next: (data) => {
        this.profile.set(data);
        this.prefForm.fullName = data.fullName;
        this.prefForm.timezone = data.timezone;
        this.prefForm.locale = data.locale;
        if (typeof data.hideIncomeAmounts === 'boolean') {
          this.themeService.setIncomeBlurMode(data.hideIncomeAmounts);
        }
      },
      error: () => {
        // Fallback to authService currentUser if endpoint fails
        const u = this.authService.currentUser();
        if (u) {
          this.prefForm.fullName = u.fullName;
        }
      }
    });
  }

  loadCategories(): void {
    this.transactionsService.getCategories().subscribe({
      next: (cats) => this.categories.set(cats)
    });
  }

  async deleteCategory(cat: Category): Promise<void> {
    if (!this.deletionPermissionsService.canDelete('categories')) {
      this.alertMessage.set('Deletion is disabled for Categories in Settings. Please turn it ON in Deletion Controls.');
      this.isAlertError.set(true);
      return;
    }
    const ok = await this.confirmDialog.confirm({
      title: 'Delete Category',
      message: `Move category "${cat.name}" to Recycle Bin?`,
      confirmLabel: 'Move to Recycle Bin'
    });
    if (ok) {
      this.http.delete(`/api/v1/categories/${cat.id}`).subscribe({
        next: () => {
          this.themeService.playDeleteSound();
          this.alertMessage.set(`Category "${cat.name}" moved to Recycle Bin.`);
          this.isAlertError.set(false);
          this.loadCategories();
        },
        error: (err: any) => {
          const msg = err?.error?.message || err?.error?.error || 'Failed to delete category.';
          this.alertMessage.set(msg);
          this.isAlertError.set(true);
        }
      });
    }
  }

  toggleIncomeBlurFlag(): void {
    if (this.savingIncomePrivacy()) return;
    const nextValue = !this.themeService.incomeBlurMode();
    this.savingIncomePrivacy.set(true);
    this.themeService.setIncomeBlurMode(nextValue);
    this.themeService.playClickSound();

    this.settingsService.updateIncomePrivacy(nextValue).subscribe({
      next: (res) => {
        this.themeService.setIncomeBlurMode(res.hideIncomeAmounts);
        this.savingIncomePrivacy.set(false);
        this.alertMessage.set(
          res.hideIncomeAmounts
            ? 'Salary & Income Blur is now ON. All income/salary amounts are strictly blurred.'
            : 'Salary & Income Blur is now OFF. All income/salary amounts are visible.'
        );
        this.isAlertError.set(false);
      },
      error: () => {
        this.savingIncomePrivacy.set(false);
        this.alertMessage.set('Updated locally, but failed to sync income privacy flag to server.');
        this.isAlertError.set(true);
      }
    });
  }

  savePreferences(): void {
    this.saving.set(true);
    this.settingsService.updatePreferences(this.prefForm).subscribe({
      next: (res) => {
        this.themeService.playSuccessSound();
        this.profile.set(res);
        this.saving.set(false);
        this.showAlert('Preferences saved successfully.');
      },
      error: (err) => {
        this.saving.set(false);
        this.showAlert(err?.error?.detail || 'Failed to save preferences.', true);
      }
    });
  }

  openCategoryModal(): void {
    this.newCatName = '';
    this.newCatColor = this.newCatType === 1 ? '#10b981' : '#ef4444';
    this.showCategoryModal.set(true);
  }

  submitCategory(): void {
    if (!this.newCatName.trim()) return;

    this.transactionsService.createCategory({
      name: this.newCatName.trim(),
      type: this.newCatType,
      color: this.newCatColor,
      icon: 'tag'
    }).subscribe({
      next: (created) => {
        this.themeService.playSuccessSound();
        this.categories.update(list => [...list, created]);
        this.showCategoryModal.set(false);
        this.showAlert(`Category '${created.name}' created successfully.`);
      },
      error: (err) => {
        this.showAlert(err?.error?.detail || 'Failed to create category.', true);
      }
    });
  }

  downloadJsonBackup(): void {
    this.exporting.set('json');
    this.settingsService.exportJson().subscribe({
      next: (blob) => {
        this.themeService.playSuccessSound();
        const fileName = `Hisaab_Backup_${new Date().toISOString().slice(0, 10)}.json`;
        this.settingsService.downloadBlob(blob, fileName);
        this.exporting.set(null);
        this.showAlert(`JSON backup downloaded successfully.`);
      },
      error: () => {
        this.exporting.set(null);
        this.showAlert('Failed to export JSON archive.', true);
      }
    });
  }

  downloadExcelBackup(): void {
    this.exporting.set('excel');
    this.settingsService.exportExcel().subscribe({
      next: (blob) => {
        this.themeService.playSuccessSound();
        const fileName = `Hisaab_Master_Data_${new Date().toISOString().slice(0, 10)}.xlsx`;
        this.settingsService.downloadBlob(blob, fileName);
        this.exporting.set(null);
        this.showAlert(`Master Excel workbook downloaded successfully.`);
      },
      error: () => {
        this.exporting.set(null);
        this.showAlert('Failed to export Excel workbook.', true);
      }
    });
  }

  openDeleteModal(): void {
    this.deleteConfirmText = '';
    this.showDeleteModal.set(true);
  }

  confirmDeleteAccount(): void {
    if (this.deleteConfirmText !== 'DELETE') return;

    this.settingsService.deleteAccount().subscribe({
      next: () => {
        this.showDeleteModal.set(false);
        this.authService.logout();
        this.router.navigate(['/auth/login']);
      },
      error: () => {
        this.showAlert('Failed to delete account. Please try again.', true);
      }
    });
  }

  // Admin Methods
  setAdminView(view: 'users' | 'audit' | 'health'): void {
    this.adminView.set(view);
    if (view === 'users') this.loadAdminUsers();
    else if (view === 'audit') this.loadAuditLogs();
    else if (view === 'health') this.loadSystemHealth();
  }

  loadAdminData(): void {
    this.loadAdminUsers();
    this.loadAuditLogs();
    this.loadSystemHealth();
  }

  loadAdminUsers(): void {
    this.settingsService.getAdminUsers().subscribe({
      next: (users) => this.adminUsers.set(users)
    });
  }

  loadAuditLogs(): void {
    this.settingsService.getAuditLogs(this.auditSearch).subscribe({
      next: (res) => this.auditLogs.set(res.items)
    });
  }

  loadSystemHealth(): void {
    this.settingsService.getSystemHealth().subscribe({
      next: (h) => this.systemHealth.set(h)
    });
  }

  // ==========================================
  // Role & Rights Management Methods
  // ==========================================
  loadRoleRightsData(): void {
    this.roleRightsLoading.set(true);
    this.roleRightsService.getRoles().subscribe({
      next: (roles) => {
        this.rolesList.set(roles);
        if (roles.length > 0 && !roles.some(r => r.name.toLowerCase() === this.selectedRole().toLowerCase())) {
          this.selectedRole.set(roles[0].name);
        }
        this.loadSelectedRoleRights();
      },
      error: () => {
        this.roleRightsLoading.set(false);
        this.showAlert('Failed to load roles list.', true);
      }
    });

    this.loadUserRoles();
  }

  loadSelectedRoleRights(): void {
    const role = this.selectedRole();
    if (!role) return;
    this.roleRightsLoading.set(true);
    this.roleRightsService.getRoleRights(role).subscribe({
      next: (rights) => {
        this.roleRightsMatrix.set(rights);
        this.roleRightsLoading.set(false);
      },
      error: () => {
        this.roleRightsLoading.set(false);
        this.showAlert(`Failed to load rights for ${role}.`, true);
      }
    });
  }

  selectRole(roleName: string): void {
    this.selectedRole.set(roleName);
    this.loadSelectedRoleRights();
  }

  getActiveRoleDescription(): string {
    const role = this.rolesList().find(r => r.name.toLowerCase() === this.selectedRole().toLowerCase());
    return role?.description || 'Custom role permissions matrix.';
  }

  toggleRight(moduleIndex: number, field: 'canView' | 'canCreate' | 'canEdit' | 'canDelete' | 'canExport'): void {
    const current = [...this.roleRightsMatrix()];
    if (!current[moduleIndex]) return;
    const nextVal = !current[moduleIndex][field];

    if (field !== 'canView' && nextVal && !current[moduleIndex].canView) {
      // If user enables any operation (Create/Edit/Delete/Export), automatically enable View right
      current[moduleIndex] = {
        ...current[moduleIndex],
        canView: true,
        [field]: true
      };
    } else if (field === 'canView' && !nextVal) {
      // If user disables View right, automatically disable all operation rights
      current[moduleIndex] = {
        ...current[moduleIndex],
        canView: false,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canExport: false
      };
    } else {
      current[moduleIndex] = {
        ...current[moduleIndex],
        [field]: nextVal
      };
    }
    this.roleRightsMatrix.set(current);
  }

  toggleAllModuleRights(moduleIndex: number): void {
    const current = [...this.roleRightsMatrix()];
    const row = current[moduleIndex];
    if (!row) return;
    const shouldAllow = !this.isRowAllAllowed(row);
    current[moduleIndex] = {
      ...row,
      canView: shouldAllow,
      canCreate: shouldAllow,
      canEdit: shouldAllow,
      canDelete: shouldAllow,
      canExport: shouldAllow
    };
    this.roleRightsMatrix.set(current);
  }

  isRowAllAllowed(row: ModuleRight): boolean {
    return row.canView && row.canCreate && row.canEdit && row.canDelete && row.canExport;
  }

  isRowNoneAllowed(row: ModuleRight): boolean {
    return !row.canView && !row.canCreate && !row.canEdit && !row.canDelete && !row.canExport;
  }

  applyRolePreset(preset: 'all' | 'readonly' | 'nodelete' | 'clear'): void {
    const current = this.roleRightsMatrix().map(r => {
      switch (preset) {
        case 'all':
          return { ...r, canView: true, canCreate: true, canEdit: true, canDelete: true, canExport: true };
        case 'readonly':
          return { ...r, canView: true, canCreate: false, canEdit: false, canDelete: false, canExport: true };
        case 'nodelete':
          return { ...r, canDelete: false };
        case 'clear':
          return { ...r, canView: false, canCreate: false, canEdit: false, canDelete: false, canExport: false };
        default:
          return r;
      }
    });
    this.roleRightsMatrix.set(current);
  }

  getModuleIcon(module: string): string {
    switch (module?.toLowerCase()) {
      case 'dashboard': return '📊';
      case 'analytics': return '📈';
      case 'transactions': return '💳';
      case 'business': return '💼';
      case 'loans': return '🤝';
      case 'goals': return '🎯';
      case 'investments': return '💹';
      case 'marketai': return '🤖';
      case 'epfo': return '🏛️';
      case 'reports': return '📑';
      case 'datatransfer': return '🔄';
      case 'recyclebin': return '🗑️';
      case 'settings': return '⚙️';
      case 'categories': return '🏷️';
      case 'users': return '👥';
      default: return '📁';
    }
  }

  saveRoleRights(): void {
    const role = this.selectedRole();
    if (!role) return;

    this.roleRightsSaving.set(true);
    this.roleRightsService.updateRoleRights(role, this.roleRightsMatrix()).subscribe({
      next: (res) => {
        this.roleRightsSaving.set(false);
        this.showAlert(res.message || `Rights successfully saved for ${role}!`);
        this.roleRightsService.loadMyRights().subscribe();
      },
      error: (err) => {
        this.roleRightsSaving.set(false);
        this.showAlert(err?.error?.message || 'Failed to save role rights.', true);
      }
    });
  }

  loadUserRoles(): void {
    this.userRolesLoading.set(true);
    this.roleRightsService.getUserRoles().subscribe({
      next: (users) => {
        this.userRoleAssignments.set(users);
        this.userRolesLoading.set(false);
      },
      error: () => {
        this.userRolesLoading.set(false);
      }
    });
  }

  onUserRoleChange(user: UserRoleAssignment, newRole: string): void {
    user.role = newRole;
  }

  assignRoleToUser(userId: string, newRole: string): void {
    this.roleRightsService.assignUserRole(userId, newRole).subscribe({
      next: (res) => {
        this.showAlert(res.message || 'User role updated successfully.');
        this.loadRoleRightsData();
        this.roleRightsService.loadMyRights().subscribe();
      },
      error: (err) => {
        this.showAlert(err?.error?.message || 'Failed to update user role.', true);
      }
    });
  }

  openCreateRoleModal(): void {
    this.newRoleName = '';
    this.newRoleDescription = '';
    this.newRoleCopyFrom = 'User';
    this.showCreateRoleModal.set(true);
  }

  closeCreateRoleModal(): void {
    this.showCreateRoleModal.set(false);
  }

  createCustomRole(): void {
    if (!this.newRoleName.trim()) return;

    this.roleRightsService.createRole({
      roleName: this.newRoleName.trim(),
      description: this.newRoleDescription.trim(),
      copyFromRole: this.newRoleCopyFrom
    }).subscribe({
      next: (res) => {
        this.showCreateRoleModal.set(false);
        this.showAlert(res.message || 'Custom role created successfully.');
        this.selectedRole.set(this.newRoleName.trim());
        this.loadRoleRightsData();
      },
      error: (err) => {
        this.showAlert(err?.error?.message || 'Failed to create role.', true);
      }
    });
  }

  async deleteCustomRole(roleName: string): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Delete Role',
      message: `Are you sure you want to delete role '${roleName}'? Any users assigned to this role will be reassigned to 'User'.`,
      confirmLabel: 'Delete Role'
    });
    if (!ok) {
      return;
    }

    this.roleRightsService.deleteRole(roleName).subscribe({
      next: (res) => {
        this.showAlert(res.message || `Role '${roleName}' deleted successfully.`);
        this.selectedRole.set('User');
        this.loadRoleRightsData();
      },
      error: (err) => {
        this.showAlert(err?.error?.message || 'Cannot delete role.', true);
      }
    });
  }

  private showAlert(msg: string, isError = false): void {
    this.alertMessage.set(msg);
    this.isAlertError.set(isError);
  }
}
