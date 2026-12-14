import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { filter } from 'rxjs/operators';
import { ThemeService, ThemeDefinition, DisplayCurrency } from '../../core/services/theme.service';
import { AuthService } from '../../core/services/auth.service';
import { RoleRightsService } from '../../core/services/role-rights.service';
import { DeletionPermissionsService } from '../../core/services/deletion-permissions.service';
import { TransactionsService } from '../../features/transactions/services/transactions.service';
import { Category, CreateTransactionPayload, TransactionType } from '../../features/transactions/models/transaction.model';
import { RecycleBinService } from '../../features/recycle-bin/services/recycle-bin.service';
import { SettingsService } from '../../features/settings/services/settings.service';
import { NAV_SECTIONS, NavIconType, NavItemConfig, NavSectionConfig } from './navigation.config';
import { NavIconComponent } from '../../shared/components/nav-icon/nav-icon.component';

interface CommandItem {
  id: string;
  title: string;
  category: 'Navigation' | 'Theme' | 'Icon Pack' | 'Sidebar Layout' | 'Settings';
  icon?: NavIconType;
  moduleKey?: string;
  requiresAuth?: boolean;
  action: () => void;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, NavIconComponent],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss'
})
export class ShellComponent implements OnInit {
  readonly themeService = inject(ThemeService);
  readonly authService = inject(AuthService);
  readonly roleRightsService = inject(RoleRightsService);
  readonly deletionPermissionsService = inject(DeletionPermissionsService);
  readonly recycleBinService = inject(RecycleBinService);
  private readonly settingsService = inject(SettingsService);
  private readonly transactionsService = inject(TransactionsService);
  private readonly router = inject(Router);

  readonly currentRouteTitle = signal<string>('Financial Dashboard');
  readonly currentRouteCategory = signal<string>('Overview');
  readonly currentCleanUrl = signal<string>('/dashboard');

  readonly isMobileMenuOpen = signal<boolean>(false);
  readonly isAllModulesOpen = signal<boolean>(false);
  readonly openMenuSectionId = signal<string | null>(null);
  readonly studioCategory = signal<'all' | 'combination' | 'light' | 'dark' | 'colorful'>('all');
  readonly activeCommandIndex = signal<number>(0);

  readonly filteredStudioThemes = computed<ThemeDefinition[]>(() => {
    const cat = this.studioCategory();
    if (cat === 'all') return this.themeService.availableThemes;
    return this.themeService.availableThemes.filter(t => t.category === cat);
  });

  readonly iconPreviewTypes: NavIconType[] = ['dashboard', 'investments', 'marketai', 'settings'];

  commandQuery = '';
  filteredCommands: CommandItem[] = [];

  readonly sidebarSections = computed<NavSectionConfig[]>(() =>
    NAV_SECTIONS.map(sec => ({
      ...sec,
      items: sec.items.filter(item => item.showInSidebar !== false && this.canViewItem(item))
    })).filter(sec => sec.items.length > 0)
  );

  readonly menuSections = computed<NavSectionConfig[]>(() =>
    NAV_SECTIONS.map(sec => ({
      ...sec,
      items: sec.items.filter(item => this.canViewItem(item))
    })).filter(sec => sec.items.length > 0)
  );

  readonly allVisibleItems = computed<NavItemConfig[]>(() =>
    this.menuSections().flatMap(sec => sec.items)
  );

  // Quick Add State
  quickTxnType: TransactionType = 2; // 2 = Expense, 1 = Income
  quickAmount: number | null = null;
  quickCategoryId = '';
  quickDate = new Date().toISOString().substring(0, 10);
  quickNote = '';
  quickCategories: Category[] = [];
  readonly isQuickSubmitting = signal<boolean>(false);
  readonly quickAddMessage = signal<string | null>(null);
  readonly isQuickAddError = signal<boolean>(false);

  // Commands registry
  readonly allCommands: CommandItem[] = [
    ...NAV_SECTIONS.flatMap(sec =>
      sec.items.map(item => ({
        id: `goto-${item.id}`,
        title: `Go to ${item.label}`,
        category: 'Navigation' as const,
        icon: item.iconType,
        moduleKey: item.moduleKey,
        requiresAuth: item.requiresAuth,
        action: () => this.router.navigate([item.route])
      }))
    ),
    {
      id: 'nav-mode-menu',
      title: 'Navigation: Switch to Top Menu & Modules Grid (Local)',
      category: 'Sidebar Layout',
      icon: 'dashboard',
      action: () => this.themeService.setNavigationMode('menu')
    },
    {
      id: 'nav-mode-sidebar',
      title: 'Navigation: Switch to Sidebar Mode (Local)',
      category: 'Sidebar Layout',
      icon: 'dashboard',
      action: () => this.themeService.setNavigationMode('sidebar')
    },
    ...this.themeService.availableThemes.map(t => ({
      id: `theme-${t.id}`,
      title: `Theme: ${t.name} (${t.category})`,
      category: 'Theme' as const,
      icon: 'marketai' as NavIconType,
      action: () => this.themeService.setTheme(t.id)
    })),
    ...this.themeService.availableIconStyles.map(ic => ({
      id: `icon-${ic.id}`,
      title: `Icon Pack: ${ic.name}`,
      category: 'Icon Pack' as const,
      icon: 'goals' as NavIconType,
      action: () => this.themeService.setIconStyle(ic.id)
    })),
    {
      id: 'sidebar-left',
      title: 'Sidebar: Move to Left (Default)',
      category: 'Sidebar Layout',
      icon: 'settings',
      action: () => this.themeService.setSidebarPosition('left')
    },
    {
      id: 'sidebar-right',
      title: 'Sidebar: Move to Right',
      category: 'Sidebar Layout',
      icon: 'settings',
      action: () => this.themeService.setSidebarPosition('right')
    },
    {
      id: 'sidebar-top',
      title: 'Sidebar: Move to Top Navigation Bar',
      category: 'Sidebar Layout',
      icon: 'settings',
      action: () => this.themeService.setSidebarPosition('top')
    },
    {
      id: 'sidebar-collapsed',
      title: 'Sidebar: Compact Mini-Rail Mode',
      category: 'Sidebar Layout',
      icon: 'settings',
      action: () => this.themeService.setSidebarPosition('collapsed')
    },
    ...this.themeService.availableShellStyles.map(ss => ({
      id: `shell-${ss.id}`,
      title: `Shell Frame: ${ss.name}`,
      category: 'Sidebar Layout' as const,
      icon: 'dashboard' as NavIconType,
      action: () => this.themeService.setShellStyle(ss.id)
    })),
    ...this.themeService.availableTopbarStyles.map(ts => ({
      id: `topbar-${ts.id}`,
      title: `Topbar Style: ${ts.name}`,
      category: 'Sidebar Layout' as const,
      icon: 'dashboard' as NavIconType,
      action: () => this.themeService.setTopbarStyle(ts.id)
    })),
    {
      id: 'privacy-toggle',
      title: 'Toggle Financial Privacy Eye (Mask Amounts)',
      category: 'Settings',
      icon: 'settings',
      action: () => this.themeService.togglePrivacy()
    },
    {
      id: 'density-toggle',
      title: 'Toggle Compact Data Density',
      category: 'Settings',
      icon: 'settings',
      action: () => this.themeService.toggleDensity()
    }
  ];

  constructor() {
    this.filteredCommands = [...this.allCommands];
  }

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.roleRightsService.loadMyRights().subscribe({ error: () => {} });
      this.deletionPermissionsService.fetchPermissions().subscribe({ error: () => {} });
      this.settingsService.getIncomePrivacy().subscribe({
        next: (res) => this.themeService.setIncomeBlurMode(!!res.hideIncomeAmounts),
        error: () => {}
      });
    }
    this.loadCategoriesForQuickAdd();

    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe((event: NavigationEnd) => {
      this.updateCurrentRouteMeta(event.urlAfterRedirects || event.url);
    });
    this.updateCurrentRouteMeta(this.router.url);
  }

  private updateCurrentRouteMeta(url: string): void {
    const cleanUrl = url.split('?')[0].split('#')[0];
    this.currentCleanUrl.set(cleanUrl);
    this.closeMenus();

    for (const sec of NAV_SECTIONS) {
      const match = sec.items.find(item => cleanUrl.startsWith(item.route));
      if (match) {
        this.currentRouteTitle.set(match.label);
        this.currentRouteCategory.set(match.breadcrumbCategory);
        return;
      }
    }

    this.currentRouteTitle.set('Platform');
    this.currentRouteCategory.set('Overview');
  }

  canViewItem(item: NavItemConfig): boolean {
    if (item.requiresAuth && !this.authService.isAuthenticated()) {
      return false;
    }
    if (item.moduleKey) {
      return this.roleRightsService.canView(item.moduleKey);
    }
    return true;
  }

  toggleAllModulesMenu(event?: Event): void {
    event?.stopPropagation();
    this.openMenuSectionId.set(null);
    this.isAllModulesOpen.update(v => !v);
  }

  toggleMenuSection(sectionId: string, event?: Event): void {
    event?.stopPropagation();
    this.isAllModulesOpen.set(false);
    this.openMenuSectionId.update(curr => (curr === sectionId ? null : sectionId));
  }

  closeMenus(): void {
    this.isAllModulesOpen.set(false);
    this.openMenuSectionId.set(null);
  }

  isSectionActive(sec: NavSectionConfig): boolean {
    const url = this.currentCleanUrl();
    return sec.items.some(item => url.startsWith(item.route));
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.openMenuSectionId() || this.isAllModulesOpen()) {
      this.closeMenus();
    }
  }

  private loadCategoriesForQuickAdd(): void {
    this.transactionsService.getCategories().subscribe({
      next: (cats) => {
        this.quickCategories = cats;
        if (cats.length > 0) {
          this.quickCategoryId = cats[0].id;
        }
      },
      error: () => {}
    });
  }

  getCurrencySymbol(): string {
    const code = this.themeService.displayCurrency();
    const curr = this.themeService.availableCurrencies.find(c => c.code === code);
    return curr?.symbol || '₹';
  }

  onCurrencyChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as DisplayCurrency;
    this.themeService.setDisplayCurrency(val);
  }

  @HostListener('window:keydown', ['$event'])
  handleGlobalShortcuts(event: KeyboardEvent): void {
    // Ctrl+K or Cmd+K
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.themeService.toggleCommandPalette();
      if (this.themeService.isCommandPaletteOpen()) {
        this.activeCommandIndex.set(0);
        this.filterCommands();
      }
      return;
    }

    // Command Palette Keyboard Navigation
    if (this.themeService.isCommandPaletteOpen()) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (this.filteredCommands.length > 0) {
          this.activeCommandIndex.update(i => (i + 1) % this.filteredCommands.length);
        }
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (this.filteredCommands.length > 0) {
          this.activeCommandIndex.update(i => (i - 1 + this.filteredCommands.length) % this.filteredCommands.length);
        }
        return;
      }
      if (event.key === 'Enter') {
        const selected = this.filteredCommands[this.activeCommandIndex()];
        if (selected) {
          event.preventDefault();
          this.executeCommand(selected);
        }
        return;
      }
    }

    // Escape closes all dialogs
    if (event.key === 'Escape') {
      this.themeService.closeCommandPalette();
      this.themeService.closeCustomizer();
      this.themeService.closeQuickAdd();
      this.closeMobileMenu();
      this.closeMenus();
      return;
    }

    // Alt+M toggles All Modules menu when in Menu mode
    if (event.altKey && event.key.toLowerCase() === 'm') {
      event.preventDefault();
      if (this.themeService.navigationMode() === 'menu') {
        this.toggleAllModulesMenu();
      }
      return;
    }

    // Alt+P toggles privacy mask
    if (event.altKey && event.key.toLowerCase() === 'p') {
      event.preventDefault();
      this.themeService.togglePrivacy();
      return;
    }

    // Alt+T cycles themes
    if (event.altKey && event.key.toLowerCase() === 't') {
      event.preventDefault();
      this.themeService.toggleTheme();
      return;
    }

    // Alt+D toggles density
    if (event.altKey && event.key.toLowerCase() === 'd') {
      event.preventDefault();
      this.themeService.toggleDensity();
      return;
    }
  }

  onNotificationsClick(): void {
    if (this.recycleBinService.moduleCounts().all > 0) {
      this.router.navigate(['/recycle-bin']);
    } else {
      this.router.navigate(['/dashboard']);
    }
  }

  filterCommands(): void {
    const q = this.commandQuery.trim().toLowerCase();
    const visible = this.allCommands.filter(c => {
      if (c.requiresAuth && !this.authService.isAuthenticated()) return false;
      if (c.moduleKey && !this.roleRightsService.canView(c.moduleKey)) return false;
      return true;
    });

    this.activeCommandIndex.set(0);
    if (!q) {
      this.filteredCommands = visible;
      return;
    }
    this.filteredCommands = visible.filter(
      c => c.title.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)
    );
  }

  executeCommand(cmd: CommandItem): void {
    cmd.action();
    this.themeService.closeCommandPalette();
    this.commandQuery = '';
    this.activeCommandIndex.set(0);
  }

  submitQuickTransaction(): void {
    if (!this.quickAmount || this.quickAmount <= 0) return;
    if (!this.quickCategoryId) return;

    this.isQuickSubmitting.set(true);
    this.quickAddMessage.set(null);

    const payload: CreateTransactionPayload = {
      amount: this.quickAmount,
      type: this.quickTxnType,
      categoryId: this.quickCategoryId,
      transactionDate: this.quickDate,
      note: this.quickNote.trim() || undefined
    };

    this.transactionsService.createTransaction(payload).subscribe({
      next: () => {
        this.isQuickSubmitting.set(false);
        this.isQuickAddError.set(false);
        this.quickAddMessage.set('Entry recorded successfully!');
        this.themeService.playChimeSound();
        setTimeout(() => {
          this.themeService.closeQuickAdd();
          this.quickAmount = null;
          this.quickNote = '';
          this.quickAddMessage.set(null);
        }, 800);
      },
      error: (err) => {
        this.isQuickSubmitting.set(false);
        this.isQuickAddError.set(true);
        this.quickAddMessage.set(err.error?.message || 'Failed to record entry. Please try again.');
      }
    });
  }

  toggleMobileMenu(): void {
    this.isMobileMenuOpen.update(v => !v);
  }

  closeMobileMenu(): void {
    this.isMobileMenuOpen.set(false);
  }
}
