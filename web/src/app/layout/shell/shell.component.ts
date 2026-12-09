import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { filter } from 'rxjs/operators';
import { ThemeService, ThemeName, IconStyle, SidebarPosition, DisplayCurrency } from '../../core/services/theme.service';
import { AuthService } from '../../core/services/auth.service';
import { RoleRightsService } from '../../core/services/role-rights.service';
import { TransactionsService } from '../../features/transactions/services/transactions.service';
import { Category, CreateTransactionPayload, TransactionType } from '../../features/transactions/models/transaction.model';
import { RecycleBinService } from '../../features/recycle-bin/services/recycle-bin.service';
import { SettingsService } from '../../features/settings/services/settings.service';
import { NAV_SECTIONS, NavItemConfig, NavSectionConfig } from './navigation.config';

interface CommandItem {
  id: string;
  title: string;
  category: 'Navigation' | 'Theme' | 'Icon Pack' | 'Sidebar Layout' | 'Settings';
  moduleKey?: string;
  requiresAuth?: boolean;
  action: () => void;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
    <div
      class="app-layout"
      [attr.data-sidebar]="themeService.sidebarPosition()"
      [attr.data-nav-mode]="themeService.navigationMode()"
      [attr.data-menu-style]="themeService.menuStyle()"
      [attr.data-density]="themeService.density()"
    >
      <!-- Desktop Side Navigation -->
      @if (themeService.navigationMode() === 'sidebar') {
        <aside class="desktop-sidebar no-print">
          <div class="sidebar-brand">
            <a routerLink="/dashboard" class="brand-link" title="Hisaab Platform">
              <div class="brand-logo">
                <div class="brand-emblem-aura"></div>
                <svg viewBox="0 0 32 32" width="24" height="24" fill="none">
                  <defs>
                    <linearGradient id="brandGrad" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stop-color="#10b981" />
                      <stop offset="50%" stop-color="#059669" />
                      <stop offset="100%" stop-color="#06b6d4" />
                    </linearGradient>
                  </defs>
                  <rect x="3" y="3" width="26" height="26" rx="8" fill="url(#brandGrad)" />
                  <path d="M10 8V24M22 8V24M10 16H22" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
                  <circle cx="16" cy="16" r="2.2" fill="#34d399" />
                </svg>
              </div>
              <div class="brand-info">
                <div class="brand-title-row">
                  <span class="brand-title">Hisaab</span>
                  <span class="brand-chip-pro">PRO</span>
                </div>
                <span class="brand-tagline">
                  <span class="pulse-beacon"></span>
                  Financial OS
                </span>
              </div>
            </a>
            <button
              type="button"
              class="btn-sidebar-toggle"
              (click)="themeService.toggleSidebarCollapse()"
              [title]="themeService.sidebarPosition() === 'collapsed' ? 'Expand Sidebar' : 'Collapse Sidebar'"
              aria-label="Toggle Sidebar"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                @if (themeService.sidebarPosition() === 'collapsed') {
                  <polyline points="9 18 15 12 9 6" />
                } @else {
                  <polyline points="15 18 9 12 15 6" />
                }
              </svg>
            </button>
          </div>

          <nav class="side-nav">
            @for (sec of sidebarSections(); track sec.id) {
              <div class="nav-section-header">
                <span class="nav-section-title">{{ sec.title }}</span>
              </div>

              @for (item of sec.items; track item.id) {
                <a
                  [routerLink]="item.route"
                  routerLinkActive="active"
                  class="nav-item"
                  [class.nav-item-khata]="item.badgeVariant === 'khata'"
                  [class.nav-item-ai]="item.badgeVariant === 'ai' || item.badgeVariant === 'ai-glow'"
                  [title]="item.label"
                >
                  <div class="nav-item-indicator"></div>
                  <ng-container *ngTemplateOutlet="iconRenderer; context: { type: item.iconType }" />
                  <span class="nav-label">{{ item.label }}</span>
                  @if (item.hasRecycleCount && recycleBinService.moduleCounts().all > 0) {
                    <span class="nav-badge-pill">{{ recycleBinService.moduleCounts().all }}</span>
                  } @else if (item.badge) {
                    @if (item.badgeVariant === 'khata') {
                      <span class="nav-badge-khata">{{ item.badge }}</span>
                    } @else {
                      <span class="nav-badge-ai" [class.glow]="item.badgeVariant === 'ai-glow'" [class.shimmer]="item.badgeVariant === 'ai'">{{ item.badge }}</span>
                    }
                  }
                </a>
              }
            }
          </nav>

          <!-- User profile widget at bottom of sidebar -->
          <div class="sidebar-user">
            @if (authService.isAuthenticated()) {
              <div class="user-chip-premium" routerLink="/profile" title="View Profile & Account Settings">
                <div class="user-avatar-wrap">
                  <div class="user-avatar-premium">
                    {{ (authService.currentUser()?.fullName || 'U')[0].toUpperCase() }}
                  </div>
                  <span class="avatar-status-dot"></span>
                </div>
                <div class="user-details">
                  <span class="user-name">{{ authService.currentUser()?.fullName || 'User' }}</span>
                  <span class="user-role-badge">Personal Account</span>
                </div>
                <div class="user-chip-chevron">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </div>
              </div>
            } @else {
              <a routerLink="/auth/login" class="btn-signin-full">
                <span>Sign In</span>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>
                </svg>
              </a>
            }
          </div>
        </aside>
      }

      <!-- Main Shell Area -->
      <div class="main-wrapper">
        <header class="app-header no-print">
          <div class="header-left">
            <button
              type="button"
              class="mobile-menu-trigger"
              (click)="toggleMobileMenu()"
              aria-label="Toggle navigation menu"
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            @if (themeService.navigationMode() === 'sidebar') {
              <button
                type="button"
                class="desktop-sidebar-trigger desktop-only"
                (click)="themeService.toggleSidebarCollapse()"
                [title]="themeService.sidebarPosition() === 'collapsed' ? 'Expand Sidebar' : 'Collapse Sidebar'"
                aria-label="Toggle Sidebar"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="3" ry="3"/>
                  <line x1="9" y1="3" x2="9" y2="21"/>
                </svg>
              </button>
            } @else {
              <a routerLink="/dashboard" class="header-brand-desktop desktop-only" title="Hisaab Platform">
                <div class="brand-logo sm">
                  <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
                    <rect x="2" y="2" width="28" height="28" rx="7" fill="#10b981" />
                    <path d="M10 8V24M22 8V24M10 16H22" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" />
                  </svg>
                </div>
                <span class="desktop-app-name">Hisaab</span>
              </a>

              <button
                type="button"
                class="desktop-menu-launcher-btn desktop-only"
                [class.active]="isAllModulesOpen()"
                (click)="toggleAllModulesMenu($event)"
                title="Open All Modules Menu (Alt + M)"
                aria-label="Open All Modules Menu"
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="3" width="4" height="4" rx="0.8" />
                  <rect x="10" y="3" width="4" height="4" rx="0.8" />
                  <rect x="17" y="3" width="4" height="4" rx="0.8" />
                  <rect x="3" y="10" width="4" height="4" rx="0.8" />
                  <rect x="10" y="10" width="4" height="4" rx="0.8" />
                  <rect x="17" y="10" width="4" height="4" rx="0.8" />
                  <rect x="3" y="17" width="4" height="4" rx="0.8" />
                  <rect x="10" y="17" width="4" height="4" rx="0.8" />
                  <rect x="17" y="17" width="4" height="4" rx="0.8" />
                </svg>
                <span>Menu</span>
              </button>
            }

            <div class="header-brand-mobile">
              <div class="brand-logo sm">
                <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
                  <rect x="2" y="2" width="28" height="28" rx="7" fill="#10b981" />
                  <path d="M10 8V24M22 8V24M10 16H22" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" />
                </svg>
              </div>
              <span class="mobile-app-name">Hisaab</span>
            </div>

            <!-- Modern Breadcrumb / Workspace Context Badge -->
            <div class="header-breadcrumb desktop-only">
              <span class="breadcrumb-category">{{ currentRouteCategory() }}</span>
              <span class="breadcrumb-slash">/</span>
              <span class="breadcrumb-title">{{ currentRouteTitle() }}</span>
              <div class="live-status-pill" title="System Operational & Synced">
                <span class="live-dot"></span>
                <span class="live-text">Live</span>
              </div>
            </div>

            <!-- Spotlight Search Pill (Linear/Raycast style) -->
            <button
              type="button"
              class="btn-command-palette desktop-only"
              (click)="themeService.toggleCommandPalette()"
              title="Search ledgers or run commands (Ctrl + K)"
            >
              <svg class="search-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span class="search-placeholder">Quick search or jump...</span>
              <span class="key-shortcut">⌘K</span>
            </button>

            <!-- Quick Add Global Button (Radiant emerald gradient capsule) -->
            @if (roleRightsService.canCreate('Transactions')) {
              <button
                type="button"
                class="btn-quick-add desktop-only"
                (click)="themeService.openQuickAdd()"
                title="Record transaction or entry"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                <span>Add Entry</span>
              </button>
            }
          </div>

          <div class="header-right">
            <!-- Multi-Currency Display Pill -->
            <div class="currency-selector-pill" title="Toggle display currency">
              <span class="currency-symbol">{{ getCurrencySymbol() }}</span>
              <select
                class="currency-select"
                [value]="themeService.displayCurrency()"
                (change)="onCurrencyChange($event)"
              >
                @for (c of themeService.availableCurrencies; track c.code) {
                  <option [value]="c.code">{{ c.code }} ({{ c.symbol }})</option>
                }
              </select>
            </div>

            <!-- Financial Privacy Shield (Eye Mask) -->
            <button
              type="button"
              class="btn-icon btn-header-tool"
              [class.active]="themeService.privacyMode()"
              (click)="themeService.togglePrivacy()"
              [title]="themeService.privacyMode() ? 'Privacy Mode Active (Amounts Blurred - Hover to reveal)' : 'Privacy Mode Inactive (Click to mask amounts)'"
              aria-label="Toggle Privacy Mask"
            >
              @if (themeService.privacyMode()) {
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
              } @else {
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              }
            </button>

            <!-- Studio Customizer Drawer Trigger -->
            <button
              type="button"
              class="btn-customizer-trigger"
              (click)="themeService.toggleCustomizer()"
              title="Open Appearance & Layout Studio"
              aria-label="Appearance Studio"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
                <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
                <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
                <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
                <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.563-2.512 5.563-5.563C22 6.5 17.5 2 12 2z" />
              </svg>
              <span>Studio</span>
              <span class="studio-color-pip"></span>
            </button>

            <!-- Theme Toggle Button -->
            <button
              type="button"
              class="btn-icon btn-header-tool"
              (click)="themeService.toggleTheme()"
              [attr.aria-label]="themeService.isDarkMode() ? 'Switch to Light Mode' : 'Switch to Dark Mode'"
              title="Quick Toggle Theme"
            >
              @if (themeService.isDarkMode()) {
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
                </svg>
              } @else {
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              }
            </button>

            <!-- Notifications Button -->
            <button
              type="button"
              class="btn-icon btn-header-tool"
              (click)="onNotificationsClick()"
              title="Notifications & Alerts"
              aria-label="Notifications & Alerts"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
              </svg>
              @if (recycleBinService.moduleCounts().all > 0) {
                <span class="notification-badge-dot"></span>
              }
            </button>

            <!-- User Avatar or Sign In -->
            @if (authService.isAuthenticated()) {
              <a routerLink="/profile" class="header-avatar google-avatar" title="Developer Account">
                <span>{{ (authService.currentUser()?.fullName || 'U')[0].toUpperCase() }}</span>
              </a>
            } @else {
              <a routerLink="/auth/login" class="btn-signin-nav">Sign In</a>
            }
          </div>
        </header>

        <!-- Desktop Menu Mode Bar & All-Modules Launcher -->
        @if (themeService.navigationMode() === 'menu') {
          <nav class="top-menu-bar no-print" aria-label="Module Navigation Menu">
            @if (themeService.menuStyle() === 'bar') {
              <div class="menu-bar-inner">
                <button
                  type="button"
                  class="menu-bar-item menu-all-trigger"
                  [class.active]="isAllModulesOpen()"
                  (click)="toggleAllModulesMenu($event)"
                  title="View all modules with icons (Alt + M)"
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="3" width="4" height="4" rx="0.8" />
                    <rect x="10" y="3" width="4" height="4" rx="0.8" />
                    <rect x="17" y="3" width="4" height="4" rx="0.8" />
                    <rect x="3" y="10" width="4" height="4" rx="0.8" />
                    <rect x="10" y="10" width="4" height="4" rx="0.8" />
                    <rect x="17" y="10" width="4" height="4" rx="0.8" />
                    <rect x="3" y="17" width="4" height="4" rx="0.8" />
                    <rect x="10" y="17" width="4" height="4" rx="0.8" />
                    <rect x="17" y="17" width="4" height="4" rx="0.8" />
                  </svg>
                  <span>All Modules</span>
                  <span class="menu-count-chip">{{ allVisibleItems().length }}</span>
                </button>

                <span class="menu-bar-divider" aria-hidden="true"></span>

                <div class="menu-categories-row">
                  @for (sec of menuSections(); track sec.id) {
                    <div class="menu-cat-wrap">
                      <button
                        type="button"
                        class="menu-bar-item"
                        [class.active]="openMenuSectionId() === sec.id || isSectionActive(sec)"
                        (click)="toggleMenuSection(sec.id, $event)"
                      >
                        <span>{{ sec.menuLabel }}</span>
                        <svg class="menu-chevron" [class.rotated]="openMenuSectionId() === sec.id" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </button>

                      @if (openMenuSectionId() === sec.id) {
                        <div class="menu-dropdown-panel" (click)="$event.stopPropagation()">
                          <div class="menu-dropdown-heading">{{ sec.title }}</div>
                          @for (item of sec.items; track item.id) {
                            <a
                              [routerLink]="item.route"
                              routerLinkActive="active"
                              class="menu-dropdown-item"
                              (click)="closeMenus()"
                            >
                              <ng-container *ngTemplateOutlet="iconRenderer; context: { type: item.iconType }" />
                              <span class="menu-item-label">{{ item.label }}</span>
                              @if (item.hasRecycleCount && recycleBinService.moduleCounts().all > 0) {
                                <span class="nav-badge-pill">{{ recycleBinService.moduleCounts().all }}</span>
                              } @else if (item.badge) {
                                <span [class]="item.badgeVariant === 'khata' ? 'nav-badge-khata' : 'nav-badge-ai'">{{ item.badge }}</span>
                              }
                            </a>
                          }
                        </div>
                      }
                    </div>
                  }
                </div>

                <a routerLink="/settings" class="menu-bar-settings-hint" title="Switch between Sidebar and Menu in Settings">
                  <ng-container *ngTemplateOutlet="iconRenderer; context: { type: 'settings' }" />
                  <span>Layout</span>
                </a>
              </div>
            } @else {
              <!-- Expanded All-Modules Icon Strip -->
              <div class="menu-strip-inner">
                @for (sec of menuSections(); track sec.id; let last = $last) {
                  <div class="menu-strip-group">
                    @for (item of sec.items; track item.id) {
                      <a
                        [routerLink]="item.route"
                        routerLinkActive="active"
                        class="menu-strip-item"
                        [title]="item.label + ' (' + sec.menuLabel + ')'"
                      >
                        <ng-container *ngTemplateOutlet="iconRenderer; context: { type: item.iconType }" />
                        <span class="menu-strip-label">{{ item.shortLabel || item.label }}</span>
                        @if (item.hasRecycleCount && recycleBinService.moduleCounts().all > 0) {
                          <span class="nav-badge-pill">{{ recycleBinService.moduleCounts().all }}</span>
                        } @else if (item.badge) {
                          <span [class]="item.badgeVariant === 'khata' ? 'nav-badge-khata' : 'nav-badge-ai'">{{ item.badge }}</span>
                        }
                      </a>
                    }
                  </div>
                  @if (!last) {
                    <span class="menu-strip-sep" aria-hidden="true"></span>
                  }
                }
              </div>
            }

            <!-- All Modules Icon Grid Panel -->
            @if (isAllModulesOpen()) {
              <div class="all-modules-backdrop" (click)="closeMenus()"></div>
              <div class="all-modules-panel" (click)="$event.stopPropagation()">
                <div class="all-modules-header">
                  <div class="all-modules-title-group">
                    <span class="all-modules-title">All Modules</span>
                    <span class="all-modules-count">{{ allVisibleItems().length }} modules</span>
                  </div>
                  <div class="all-modules-actions">
                    <a routerLink="/settings" class="all-modules-settings-link" (click)="closeMenus()">
                      Navigation Settings
                    </a>
                    <button type="button" class="btn-close-cmd" (click)="closeMenus()">Esc</button>
                  </div>
                </div>

                <div class="all-modules-sections">
                  @for (sec of menuSections(); track sec.id) {
                    <div class="all-modules-section">
                      <div class="all-modules-sec-title">{{ sec.title }}</div>
                      <div class="all-modules-grid">
                        @for (item of sec.items; track item.id) {
                          <a
                            [routerLink]="item.route"
                            routerLinkActive="active"
                            class="modules-grid-item"
                            (click)="closeMenus()"
                          >
                            <span class="modules-grid-icon">
                              <ng-container *ngTemplateOutlet="iconRenderer; context: { type: item.iconType }" />
                            </span>
                            <span class="modules-grid-label">{{ item.label }}</span>
                            @if (item.hasRecycleCount && recycleBinService.moduleCounts().all > 0) {
                              <span class="nav-badge-pill">{{ recycleBinService.moduleCounts().all }}</span>
                            } @else if (item.badge) {
                              <span [class]="item.badgeVariant === 'khata' ? 'nav-badge-khata' : 'nav-badge-ai'">{{ item.badge }}</span>
                            }
                          </a>
                        }
                      </div>
                    </div>
                  }
                </div>
              </div>
            }
          </nav>
        }

        <!-- Routed Main Content -->
        <main class="page-content">
          <router-outlet />
        </main>
      </div>

      <!-- Quick Customizer Slide-Over Drawer -->
      @if (themeService.isCustomizerOpen()) {
        <div class="customizer-overlay no-print" (click)="themeService.closeCustomizer()">
          <div class="customizer-drawer" (click)="$event.stopPropagation()">
            <div class="customizer-header">
              <div class="header-title-wrap">
                <div class="title-with-icon">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10" />
                    <circle cx="12" cy="12" r="4" />
                    <line x1="4.93" y1="4.93" x2="9.17" y2="9.17" />
                    <line x1="14.83" y1="14.83" x2="19.07" y2="19.07" />
                    <line x1="14.83" y1="9.17" x2="19.07" y2="4.93" />
                    <line x1="4.93" y1="19.07" x2="9.17" y2="14.83" />
                  </svg>
                  <h3>Appearance & Layout Studio</h3>
                </div>
                <p>Live customizer with real-time reactive tokens</p>
              </div>
              <button
                type="button"
                class="btn-close-customizer"
                (click)="themeService.closeCustomizer()"
                aria-label="Close Customizer"
              >
                ✕
              </button>
            </div>

            <div class="customizer-body">
              <!-- Section 1: 5 Premium Themes -->
              <div class="studio-section">
                <label class="studio-section-label">Color & Combination Themes ({{ themeService.availableThemes.length }} Styles)</label>
                <div class="theme-cards-grid">
                  @for (t of themeService.availableThemes; track t.id) {
                    <div
                      class="theme-card"
                      [class.active]="themeService.currentTheme() === t.id"
                      (click)="themeService.setTheme(t.id)"
                    >
                      <div class="theme-swatch-row">
                        @for (c of t.previewColors; track c) {
                          <span class="theme-color-chip" [style.background-color]="c"></span>
                        }
                      </div>
                      <div class="theme-card-info">
                        <span class="theme-name">{{ t.name }}</span>
                        <span class="theme-category">{{ t.category | uppercase }}</span>
                      </div>
                      @if (themeService.currentTheme() === t.id) {
                        <span class="active-badge">✓ Active</span>
                      }
                    </div>
                  }
                </div>
              </div>

              <!-- Section 2: Professional SVG Icon Style Selection -->
              <div class="studio-section">
                <label class="studio-section-label">Vector Icon System (4 Styles)</label>
                <div class="icon-style-grid">
                  @for (ic of themeService.availableIconStyles; track ic.id) {
                    <div
                      class="icon-style-card"
                      [class.active]="themeService.iconStyle() === ic.id"
                      (click)="themeService.setIconStyle(ic.id)"
                    >
                      <span class="icon-badge-pill">{{ ic.badge }}</span>
                      <div class="icon-meta-col">
                        <span class="icon-style-name">{{ ic.name }}</span>
                        <span class="icon-style-desc">{{ ic.description }}</span>
                      </div>
                    </div>
                  }
                </div>
              </div>

              <!-- Section 3: Navigation Mode (Sidebar vs Menu) -->
              <div class="studio-section">
                <label class="studio-section-label">Navigation Mode (Local Only)</label>
                <div class="sidebar-pos-grid">
                  @for (nm of themeService.availableNavigationModes; track nm.id) {
                    <div
                      class="sidebar-pos-card"
                      [class.active]="themeService.navigationMode() === nm.id"
                      (click)="themeService.setNavigationMode(nm.id)"
                    >
                      <span class="pos-badge-pill">{{ nm.badge }}</span>
                      <div class="pos-meta-col">
                        <span class="pos-name">{{ nm.name }}</span>
                        <span class="pos-desc">{{ nm.description }}</span>
                      </div>
                    </div>
                  }
                </div>
              </div>

              <!-- Section 3b: Sidebar Position or Menu Style -->
              @if (themeService.navigationMode() === 'sidebar') {
                <div class="studio-section">
                  <label class="studio-section-label">Sidebar Position & Layout</label>
                  <div class="sidebar-pos-grid">
                    @for (sp of themeService.availableSidebarPositions; track sp.id) {
                      <div
                        class="sidebar-pos-card"
                        [class.active]="themeService.sidebarPosition() === sp.id"
                        (click)="themeService.setSidebarPosition(sp.id)"
                      >
                        <span class="pos-badge-pill">{{ sp.badge }}</span>
                        <div class="pos-meta-col">
                          <span class="pos-name">{{ sp.name }}</span>
                          <span class="pos-desc">{{ sp.description }}</span>
                        </div>
                      </div>
                    }
                  </div>
                </div>
              } @else {
                <div class="studio-section">
                  <label class="studio-section-label">Menu Layout Style</label>
                  <div class="sidebar-pos-grid">
                    @for (ms of themeService.availableMenuStyles; track ms.id) {
                      <div
                        class="sidebar-pos-card"
                        [class.active]="themeService.menuStyle() === ms.id"
                        (click)="themeService.setMenuStyle(ms.id)"
                      >
                        <span class="pos-badge-pill">{{ ms.badge }}</span>
                        <div class="pos-meta-col">
                          <span class="pos-name">{{ ms.name }}</span>
                          <span class="pos-desc">{{ ms.description }}</span>
                        </div>
                      </div>
                    }
                  </div>
                </div>
              }

              <!-- Section 4: Advanced Density, Privacy, and Haptic Sound -->
              <div class="studio-section">
                <label class="studio-section-label">Workflow & Sensory Enhancements</label>
                <div class="switch-row" (click)="themeService.toggleDensity()">
                  <div>
                    <strong>Compact Data Density</strong>
                    <p>Tighter table rows and padding for viewing more data</p>
                  </div>
                  <div class="toggle-pill" [class.on]="themeService.density() === 'compact'">
                    {{ themeService.density() === 'compact' ? 'ON' : 'OFF' }}
                  </div>
                </div>

                <div class="switch-row" (click)="themeService.togglePrivacy()">
                  <div>
                    <strong>Financial Privacy Eye (Blur Amounts)</strong>
                    <p>Masks balances in public; hover over any amount to reveal</p>
                  </div>
                  <div class="toggle-pill" [class.on]="themeService.privacyMode()">
                    {{ themeService.privacyMode() ? 'ON' : 'OFF' }}
                  </div>
                </div>

                <div class="switch-row" (click)="themeService.toggleSoundEffects()">
                  <div>
                    <strong>Haptic Audio Feedback (Web Audio API)</strong>
                    <p>Subtle click and confirmation chimes on interactions</p>
                  </div>
                  <div class="toggle-pill" [class.on]="themeService.soundEffects()">
                    {{ themeService.soundEffects() ? 'ON' : 'OFF' }}
                  </div>
                </div>
              </div>
            </div>

            <div class="customizer-footer">
              <button type="button" class="btn-primary" (click)="themeService.closeCustomizer()">
                Done & Apply
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Global Quick Add Action Modal ('c' or '+ Add Entry') -->
      @if (themeService.isQuickAddOpen()) {
        <div class="command-overlay no-print" (click)="themeService.closeQuickAdd()">
          <div class="quick-add-modal" (click)="$event.stopPropagation()">
            <div class="quick-add-header">
              <div class="quick-add-title-group">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                <h3>Quick Add Financial Entry</h3>
              </div>
              <button type="button" class="btn-close-cmd" (click)="themeService.closeQuickAdd()">
                Esc
              </button>
            </div>

            <!-- Quick Add Form -->
            <form (ngSubmit)="submitQuickTransaction()" class="quick-add-form">
              <div class="type-segmented-control">
                <button
                  type="button"
                  class="seg-btn"
                  [class.active]="quickTxnType === 2"
                  (click)="quickTxnType = 2"
                >
                  Expense Outflow
                </button>
                <button
                  type="button"
                  class="seg-btn"
                  [class.active]="quickTxnType === 1"
                  (click)="quickTxnType = 1"
                >
                  Income Inflow
                </button>
              </div>

              <div class="form-group">
                <label>Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  class="form-control amount-input"
                  placeholder="0.00"
                  [(ngModel)]="quickAmount"
                  name="amount"
                  required
                  autofocus
                />
              </div>

              <div class="form-row-2">
                <div class="form-group">
                  <label>Category</label>
                  <select
                    class="form-control"
                    [(ngModel)]="quickCategoryId"
                    name="category"
                    required
                  >
                    @for (cat of quickCategories; track cat.id) {
                      <option [value]="cat.id">{{ cat.name }}</option>
                    }
                  </select>
                </div>

                <div class="form-group">
                  <label>Date</label>
                  <input
                    type="date"
                    class="form-control"
                    [(ngModel)]="quickDate"
                    name="date"
                    required
                  />
                </div>
              </div>

              <div class="form-group">
                <label>Note / Description (Optional)</label>
                <input
                  type="text"
                  class="form-control"
                  placeholder="e.g. Swiggy lunch, Freelance retainer, Shell petrol"
                  [(ngModel)]="quickNote"
                  name="note"
                />
              </div>

              @if (quickAddMessage()) {
                <div class="quick-add-alert" [class.error]="isQuickAddError()">
                  {{ quickAddMessage() }}
                </div>
              }

              <div class="modal-footer">
                <button type="button" class="btn" (click)="themeService.closeQuickAdd()">
                  Cancel
                </button>
                <button
                  type="submit"
                  class="btn-primary"
                  [disabled]="isQuickSubmitting() || !quickAmount || quickAmount <= 0"
                >
                  {{ isQuickSubmitting() ? 'Recording...' : 'Record Entry' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      <!-- Command Palette Modal (Ctrl+K) -->
      @if (themeService.isCommandPaletteOpen()) {
        <div class="command-overlay no-print" (click)="themeService.closeCommandPalette()">
          <div class="command-modal" (click)="$event.stopPropagation()">
            <div class="command-search-row">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                class="command-input"
                placeholder="Search commands, navigate, or switch themes..."
                [(ngModel)]="commandQuery"
                (input)="filterCommands()"
                autofocus
              />
              <button type="button" class="btn-close-cmd" (click)="themeService.closeCommandPalette()">
                Esc
              </button>
            </div>

            <div class="command-results-list">
              @if (filteredCommands.length === 0) {
                <div class="command-empty">No matching commands found.</div>
              } @else {
                @for (cmd of filteredCommands; track cmd.id) {
                  <div class="command-item" (click)="executeCommand(cmd)">
                    <div class="cmd-text">
                      <span class="cmd-title">{{ cmd.title }}</span>
                      <span class="cmd-cat">{{ cmd.category }}</span>
                    </div>
                    <span class="cmd-enter">↵ Jump</span>
                  </div>
                }
              }
            </div>
          </div>
        </div>
      }

      <!-- Mobile Drawer / Flyout Navigation Menu -->
      @if (isMobileMenuOpen()) {
        <div class="mobile-drawer-overlay no-print" (click)="closeMobileMenu()">
          <div class="mobile-drawer-panel" (click)="$event.stopPropagation()">
            <div class="drawer-header">
              <div class="drawer-brand">
                <div class="brand-logo sm">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                  </svg>
                </div>
                <div>
                  <span class="drawer-title">Hisaab</span>
                  <span class="drawer-sub">Finance Menu</span>
                </div>
              </div>
              <button
                type="button"
                class="btn-close-drawer"
                (click)="closeMobileMenu()"
                aria-label="Close Menu"
              >
                ✕
              </button>
            </div>

            <nav class="drawer-nav">
              @for (item of allVisibleItems(); track item.id) {
                <a
                  [routerLink]="item.route"
                  routerLinkActive="active"
                  (click)="closeMobileMenu()"
                  class="drawer-link"
                >
                  <ng-container *ngTemplateOutlet="iconRenderer; context: { type: item.iconType }" />
                  <span>{{ item.label }}</span>
                  @if (item.hasRecycleCount && recycleBinService.moduleCounts().all > 0) {
                    <span class="nav-badge-pill">{{ recycleBinService.moduleCounts().all }}</span>
                  } @else if (item.badge) {
                    @if (item.badgeVariant === 'khata') {
                      <span class="nav-badge-khata">{{ item.badge }}</span>
                    } @else {
                      <span class="nav-badge-ai">{{ item.badge }}</span>
                    }
                  }
                </a>
              }
            </nav>

            <div class="drawer-footer">
              @if (authService.isAuthenticated()) {
                <button
                  type="button"
                  class="btn-drawer-logout"
                  (click)="authService.logout(); closeMobileMenu()"
                >
                  Sign Out
                </button>
              } @else {
                <a routerLink="/auth/login" (click)="closeMobileMenu()" class="btn-drawer-login">
                  Sign In
                </a>
              }
            </div>
          </div>
        </div>
      }

      <!-- Mobile Bottom Navigation Bar (Viewport < 768px) -->
      <nav class="bottom-nav no-print">
        @if (roleRightsService.canView('Dashboard')) {
          <a routerLink="/dashboard" routerLinkActive="active" class="bottom-nav-item">
            <ng-container *ngTemplateOutlet="iconRenderer; context: { type: 'dashboard' }" />
            <span>Dashboard</span>
          </a>
        }

        @if (roleRightsService.canView('Transactions')) {
          <a routerLink="/transactions" routerLinkActive="active" class="bottom-nav-item">
            <ng-container *ngTemplateOutlet="iconRenderer; context: { type: 'transactions' }" />
            <span>Txns</span>
          </a>
        }

        @if (roleRightsService.canView('Loans')) {
          <a routerLink="/loans" routerLinkActive="active" class="bottom-nav-item">
            <ng-container *ngTemplateOutlet="iconRenderer; context: { type: 'loans' }" />
            <span>Loans</span>
          </a>
        }

        @if (roleRightsService.canView('Epfo')) {
          <a routerLink="/epfo" routerLinkActive="active" class="bottom-nav-item">
            <ng-container *ngTemplateOutlet="iconRenderer; context: { type: 'epfo' }" />
            <span>EPFO</span>
          </a>
        }

        <button type="button" class="bottom-nav-item btn-more" (click)="toggleMobileMenu()">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="1" />
            <circle cx="19" cy="12" r="1" />
            <circle cx="5" cy="12" r="1" />
          </svg>
          <span>More</span>
        </button>
      </nav>

      <!-- Reusable Icon Renderer Template Supporting 4 Distinct Vector Icon Styles -->
      <ng-template #iconRenderer let-type="type">
        @switch (themeService.iconStyle()) {
          @case ('filled') {
            <!-- Solid Geometric Silhouette -->
            <svg class="nav-icon" viewBox="0 0 24 24" fill="currentColor">
              @switch (type) {
                @case ('dashboard') {
                  <path d="M3 4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4zm10 0a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1V4zm0 8a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-8zM3 16a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-4z" />
                }
                @case ('analytics') {
                  <path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z" />
                }
                @case ('transaction-kpi') {
                  <path d="M12 2a10 10 0 1 0 10 10h-8a2 2 0 0 1-2-2V2zm2 0v8h8a10 10 0 0 0-8-8z" />
                }
                @case ('transactions') {
                  <path d="M2 5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5zm2 3h16V6H4v2zm0 4v7h16v-7H4z" />
                }
                @case ('loans') {
                  <path d="M12 2a1 1 0 0 1 1 1v1.07A7.002 7.002 0 0 1 19 11v1h2a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-2.14A7.003 7.003 0 0 1 13 20.93V22a1 1 0 1 1-2 0v-1.07A7.002 7.002 0 0 1 5 16H3a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1h2v-1a7.002 7.002 0 0 1 6-6.93V3a1 1 0 0 1 1-1zm0 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10z" />
                }
                @case ('khata') {
                  <path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H8V4h12v12z" />
                }
                @case ('goals') {
                  <path d="M12 2a10 10 0 1 0 10 10A10.011 10.011 0 0 0 12 2zm0 16a6 6 0 1 1 6-6 6.006 6.006 0 0 1-6 6zm0-8a2 2 0 1 0 2 2 2 2 0 0 0-2-2z" />
                }
                @case ('epfo') {
                  <path d="M12 2L2 7v2h20V7L12 2zM4 11v7h3v-7H4zm6 0v7h4v-7h-4zm7 0v7h3v-7h-3zM2 20v2h20v-2H2z" />
                }
                @case ('investments') {
                  <path d="M3 3a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm18 4l-7 7-4-4-5 5-1.4-1.4 6.4-6.4 4 4 5.6-5.6H17V5h5v5h-1V7z" />
                }
                @case ('tradedesk') {
                  <path d="M5 3a1 1 0 0 1 1 1v1h2a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H6v7a1 1 0 1 1-2 0v-7H2a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h2V4a1 1 0 0 1 1-1zm12 5a1 1 0 0 1 1 1v1h2a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-2v2a1 1 0 1 1-2 0v-2h-2a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h2v-1a1 1 0 0 1 1-1z" />
                }
                @case ('myassistant') {
                  <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2zM7.5 13a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm9 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM8 18h8v-1.5H8V18z" />
                }
                @case ('business') {
                  <path d="M20 6h-4V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zm-10-2h4v2h-4V4zm10 16H4V8h16v12z" />
                }
                @case ('reports') {
                  <path d="M6 2a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6H6zm7 7V3.5L18.5 9H13z" />
                }
                @case ('datatransfer') {
                  <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z" />
                }
                @case ('recyclebin') {
                  <path d="M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2H3v2h2l1.2 13.2A2 2 0 0 0 8.2 23h7.6a2 2 0 0 0 2-1.8L19 8h2V6h-5zm-6-2h4v2h-4V4zm6 17H8l-1.1-13h10.2L16 21z" />
                }
                @case ('marketai') {
                  <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8L12 2z" />
                }
                @case ('settings') {
                  <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm8.94 3a8.97 8.97 0 0 0-.46-1.74l2.1-1.63-2-3.46-2.52 1a8.96 8.96 0 0 0-1.52-.88L16.2 1.6h-4l-.44 2.69c-.54.24-1.05.54-1.52.88l-2.52-1-2 3.46 2.1 1.63A8.97 8.97 0 0 0 7.36 11l-2.69.44v4l2.69.44c.12.6.28 1.18.46 1.74l-2.1 1.63 2 3.46 2.52-1c.47.34.98.64 1.52.88l.44 2.69h4l.44-2.69c.54-.24 1.05-.54 1.52-.88l2.52 1 2-3.46-2.1-1.63c.18-.56.34-1.14.46-1.74l2.69-.44v-4l-2.69-.44z" />
                }
                @case ('profile') {
                  <path d="M12 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 12c-5.33 0-8 2.67-8 6v2h16v-2c0-3.33-2.67-6-8-6z" />
                }
              }
            </svg>
          }
          @case ('duotone') {
            <!-- Modern Layered Duotone -->
            <span class="icon-duotone-box">
              <svg class="nav-icon duotone-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                @switch (type) {
                  @case ('dashboard') {
                    <rect width="7" height="9" x="3" y="3" rx="1" fill="currentColor" fill-opacity="0.25" />
                    <rect width="7" height="5" x="14" y="3" rx="1" />
                    <rect width="7" height="9" x="14" y="12" rx="1" fill="currentColor" fill-opacity="0.25" />
                    <rect width="7" height="5" x="3" y="16" rx="1" />
                  }
                  @case ('analytics') {
                    <rect width="18" height="18" x="3" y="3" rx="2" fill="currentColor" fill-opacity="0.2" />
                    <line x1="18" y1="20" x2="18" y2="10" />
                    <line x1="12" y1="20" x2="12" y2="4" />
                    <line x1="6" y1="20" x2="6" y2="14" />
                  }
                  @case ('transaction-kpi') {
                    <circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.2" />
                    <path d="M12 3v9h9" />
                    <path d="M8 15l3-3 2 2 4-4" />
                  }
                  @case ('transactions') {
                    <rect width="20" height="14" x="2" y="5" rx="2" fill="currentColor" fill-opacity="0.2" />
                    <line x1="2" y1="10" x2="22" y2="10" />
                    <line x1="6" y1="15" x2="10" y2="15" />
                  }
                  @case ('loans') {
                    <circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.2" />
                    <path d="M12 7v10M9 9h6" />
                  }
                  @case ('khata') {
                    <rect width="16" height="20" x="4" y="2" rx="2" fill="currentColor" fill-opacity="0.2" />
                    <path d="M8 7h8M8 12h8M8 17h5" />
                  }
                  @case ('goals') {
                    <circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.2" />
                    <circle cx="12" cy="12" r="5" stroke="currentColor" stroke-width="1.8" />
                    <circle cx="12" cy="12" r="1.5" fill="currentColor" />
                  }
                  @case ('epfo') {
                    <rect width="18" height="18" x="3" y="3" rx="2" fill="currentColor" fill-opacity="0.2" />
                    <path d="M7 8h10M7 12h10M7 16h6" />
                  }
                  @case ('investments') {
                    <polygon points="22 7 13.5 15.5 8.5 10.5 2 17 2 22 22 22" fill="currentColor" fill-opacity="0.2" stroke="none" />
                    <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                    <polyline points="16 7 22 7 22 13" />
                  }
                  @case ('tradedesk') {
                    <rect x="3" y="6" width="6" height="8" rx="1" fill="currentColor" fill-opacity="0.25" />
                    <line x1="6" y1="2" x2="6" y2="6" />
                    <line x1="6" y1="14" x2="6" y2="22" />
                    <rect x="15" y="10" width="6" height="8" rx="1" fill="currentColor" fill-opacity="0.25" />
                    <line x1="18" y1="5" x2="18" y2="10" />
                    <line x1="18" y1="18" x2="18" y2="21" />
                  }
                  @case ('myassistant') {
                    <rect x="4" y="6" width="16" height="14" rx="3" fill="currentColor" fill-opacity="0.25" />
                    <line x1="12" y1="2" x2="12" y2="6" />
                    <circle cx="9" cy="11" r="1.5" />
                    <circle cx="15" cy="11" r="1.5" />
                    <line x1="9" y1="16" x2="15" y2="16" />
                  }
                  @case ('business') {
                    <rect width="20" height="14" x="2" y="7" rx="2" fill="currentColor" fill-opacity="0.2" />
                    <path d="M16 7V4a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3" />
                    <line x1="12" y1="12" x2="12" y2="15" />
                    <line x1="2" y1="11" x2="22" y2="11" />
                  }
                  @case ('reports') {
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="currentColor" fill-opacity="0.2" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" y1="13" x2="8" y2="13" />
                    <line x1="16" y1="17" x2="8" y2="17" />
                  }
                  @case ('datatransfer') {
                    <rect width="18" height="18" x="3" y="3" rx="2" fill="currentColor" fill-opacity="0.18" />
                    <path d="M12 7v10M8 11l4-4 4 4" />
                  }
                  @case ('recyclebin') {
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" fill="currentColor" fill-opacity="0.2" />
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <line x1="10" y1="11" x2="10" y2="17" />
                    <line x1="14" y1="11" x2="14" y2="17" />
                  }
                  @case ('marketai') {
                    <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8L12 2z" fill="currentColor" fill-opacity="0.25" />
                    <path d="M12 4l1.8 5.4L19 12l-5.2 2.6L12 20l-1.8-5.4L5 12l5.2-2.6L12 4z" />
                  }
                  @case ('settings') {
                    <circle cx="12" cy="12" r="8" fill="currentColor" fill-opacity="0.2" />
                    <circle cx="12" cy="12" r="3" />
                  }
                  @case ('profile') {
                    <circle cx="12" cy="7" r="4" fill="currentColor" fill-opacity="0.25" />
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  }
                }
              </svg>
            </span>
          }
          @case ('monoline') {
            <!-- Minimal Hairline 1.25px -->
            <svg class="nav-icon monoline-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25">
              @switch (type) {
                @case ('dashboard') {
                  <rect width="7" height="9" x="3" y="3" rx="0.5" />
                  <rect width="7" height="5" x="14" y="3" rx="0.5" />
                  <rect width="7" height="9" x="14" y="12" rx="0.5" />
                  <rect width="7" height="5" x="3" y="16" rx="0.5" />
                }
                @case ('analytics') {
                  <rect width="18" height="18" x="3" y="3" rx="1" />
                  <line x1="18" y1="20" x2="18" y2="10" />
                  <line x1="12" y1="20" x2="12" y2="4" />
                  <line x1="6" y1="20" x2="6" y2="14" />
                }
                @case ('transaction-kpi') {
                  <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
                  <path d="M22 12A10 10 0 0 0 12 2v10z" />
                }
                @case ('transactions') {
                  <rect width="20" height="14" x="2" y="5" rx="1.5" />
                  <line x1="2" y1="10" x2="22" y2="10" />
                  <line x1="6" y1="14" x2="9" y2="14" />
                }
                @case ('loans') {
                  <circle cx="12" cy="12" r="9" />
                  <line x1="12" y1="8" x2="12" y2="16" />
                  <line x1="9" y1="10" x2="15" y2="10" />
                }
                @case ('khata') {
                  <rect width="16" height="20" x="4" y="2" rx="2" />
                  <line x1="8" y1="7" x2="16" y2="7" />
                  <line x1="8" y1="12" x2="16" y2="12" />
                  <line x1="8" y1="17" x2="13" y2="17" />
                }
                @case ('goals') {
                  <circle cx="12" cy="12" r="9" />
                  <circle cx="12" cy="12" r="5" />
                  <circle cx="12" cy="12" r="1.5" />
                }
                @case ('epfo') {
                  <rect width="18" height="18" x="3" y="3" rx="1" />
                  <path d="M7 8h10M7 12h10M7 16h6" />
                }
                @case ('investments') {
                  <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                  <polyline points="16 7 22 7 22 13" />
                }
                @case ('tradedesk') {
                  <rect x="3.5" y="6" width="5" height="8" rx="0.5" />
                  <line x1="6" y1="2" x2="6" y2="6" />
                  <line x1="6" y1="14" x2="6" y2="22" />
                  <rect x="15.5" y="10" width="5" height="8" rx="0.5" />
                  <line x1="18" y1="5" x2="18" y2="10" />
                  <line x1="18" y1="18" x2="18" y2="21" />
                }
                @case ('myassistant') {
                  <rect x="4" y="6" width="16" height="14" rx="2" />
                  <line x1="12" y1="2" x2="12" y2="6" />
                  <circle cx="9" cy="11" r="1.5" />
                  <circle cx="15" cy="11" r="1.5" />
                  <line x1="9" y1="16" x2="15" y2="16" />
                }
                @case ('business') {
                  <rect width="20" height="14" x="2" y="7" rx="1.5" />
                  <path d="M16 7V4a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3" />
                  <line x1="12" y1="12" x2="12" y2="15" />
                }
                @case ('reports') {
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                }
                @case ('datatransfer') {
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                }
                @case ('recyclebin') {
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  <line x1="10" y1="11" x2="10" y2="17" />
                  <line x1="14" y1="11" x2="14" y2="17" />
                }
                @case ('marketai') {
                  <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z" />
                }
                @case ('settings') {
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                }
                @case ('profile') {
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                }
              }
            </svg>
          }
          @default {
            <!-- linear (1.75px precision outline vector - Linear / Stripe default) -->
            <svg class="nav-icon linear-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              @switch (type) {
                @case ('dashboard') {
                  <rect width="7" height="9" x="3" y="3" rx="1" />
                  <rect width="7" height="5" x="14" y="3" rx="1" />
                  <rect width="7" height="9" x="14" y="12" rx="1" />
                  <rect width="7" height="5" x="3" y="16" rx="1" />
                }
                @case ('analytics') {
                  <path d="M3 3v18h18" />
                  <path d="m19 9-5 5-4-4-3 3" />
                }
                @case ('transaction-kpi') {
                  <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
                  <path d="M22 12A10 10 0 0 0 12 2v10z" />
                }
                @case ('transactions') {
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                }
                @case ('loans') {
                  <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
                  <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
                  <path d="M7 21h10" />
                  <path d="M12 3v18" />
                  <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
                }
                @case ('khata') {
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
                  <path d="M6 6h10" />
                  <path d="M6 10h10" />
                  <path d="M6 14h6" />
                }
                @case ('goals') {
                  <circle cx="12" cy="12" r="9" />
                  <circle cx="12" cy="12" r="5" />
                  <circle cx="12" cy="12" r="1.5" />
                }
                @case ('epfo') {
                  <rect width="18" height="18" x="3" y="3" rx="2" />
                  <path d="M7 7h10M7 12h10M7 17h6" />
                }
                @case ('investments') {
                  <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                  <polyline points="16 7 22 7 22 13" />
                }
                @case ('tradedesk') {
                  <rect x="3.5" y="6" width="5" height="8" rx="0.5" />
                  <line x1="6" y1="2" x2="6" y2="6" />
                  <line x1="6" y1="14" x2="6" y2="22" />
                  <rect x="15.5" y="10" width="5" height="8" rx="0.5" />
                  <line x1="18" y1="5" x2="18" y2="10" />
                  <line x1="18" y1="18" x2="18" y2="21" />
                }
                @case ('myassistant') {
                  <rect x="4" y="6" width="16" height="14" rx="2" />
                  <line x1="12" y1="2" x2="12" y2="6" />
                  <circle cx="9" cy="11" r="1.5" />
                  <circle cx="15" cy="11" r="1.5" />
                  <line x1="9" y1="16" x2="15" y2="16" />
                }
                @case ('business') {
                  <rect width="20" height="14" x="2" y="7" rx="2" />
                  <path d="M16 7V4a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3" />
                  <line x1="12" y1="12" x2="12" y2="15" />
                }
                @case ('reports') {
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                }
                @case ('datatransfer') {
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                }
                @case ('recyclebin') {
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  <line x1="10" y1="11" x2="10" y2="17" />
                  <line x1="14" y1="11" x2="14" y2="17" />
                }
                @case ('marketai') {
                  <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z" />
                }
                @case ('settings') {
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06-.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                }
                @case ('profile') {
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                }
              }
            </svg>
          }
        }
      </ng-template>
    </div>
  `,
  styles: [
    `
      .app-layout {
        display: flex;
        min-height: 100vh;
        background: var(--color-bg-app);
        transition: flex-direction 0.2s ease;

        /* Sidebar Position: Right */
        &[data-sidebar='right'] {
          flex-direction: row-reverse;

          .desktop-sidebar {
            border-right: none;
            border-left: 1px solid var(--color-sidebar-border, var(--color-border));
            box-shadow: -1px 0 0 0 var(--color-sidebar-border, var(--color-border)), -8px 0 24px -6px rgba(0, 0, 0, 0.04);
          }
        }

        /* Sidebar Position: Top (Horizontal Header Bar) */
        &[data-sidebar='top'] {
          flex-direction: column;

          .desktop-sidebar {
            width: 100%;
            height: auto;
            position: sticky;
            top: 0;
            border-right: none;
            border-bottom: 1px solid var(--color-sidebar-border, var(--color-border));
            flex-direction: row;
            align-items: center;
            justify-content: space-between;
            padding: 0.5rem 1.25rem;
            z-index: 40;

            .sidebar-brand {
              border-bottom: none;
              margin-bottom: 0;
              padding: 0;
            }

            .side-nav {
              flex-direction: row;
              flex-wrap: nowrap;
              overflow-x: auto;
              gap: 0.35rem;
              margin: 0 1.5rem;
            }

            .nav-section-header {
              display: none;
            }

            .sidebar-user {
              border-top: none;
              padding: 0;
              width: auto;
            }
          }
        }

        /* Sidebar Position: Collapsed Mini-Sidebar */
        &[data-sidebar='collapsed'] {
          .desktop-sidebar {
            width: 72px;
            padding: 0.75rem 0.35rem 0.75rem;
            align-items: center;

            .brand-info,
            .nav-label,
            .nav-section-header,
            .user-details,
            .user-chip-chevron,
            .nav-badge-ai,
            .nav-badge-khata,
            .btn-sidebar-toggle {
              display: none !important;
            }

            .sidebar-brand {
              padding: 0.25rem 0 0.85rem;
              justify-content: center;
              width: 100%;
              margin-bottom: 0.5rem;
            }

            .brand-link {
              justify-content: center;
            }

            .side-nav {
              width: 100%;
              align-items: center;
              gap: 4px;
              padding: 0;
            }

            .nav-item {
              width: 44px;
              height: 44px;
              padding: 0;
              margin: 2px auto;
              justify-content: center;
              border-radius: 12px;

              .nav-item-indicator {
                display: none;
              }

              .nav-icon {
                margin: 0;
              }

              .nav-badge-pill {
                position: absolute;
                top: 4px;
                right: 4px;
                font-size: 8px;
                padding: 1px 4px;
              }
            }

            .sidebar-user {
              width: 100%;
              justify-content: center;
              padding: 0.75rem 0 0.25rem;
              border-top: 1px solid var(--color-sidebar-border-inner, var(--color-sidebar-border, var(--color-border-subtle)));
            }

            .user-chip-premium {
              padding: 0;
              justify-content: center;
              width: 44px;
              height: 44px;
              border-radius: 12px;
              margin: 0 auto;
              border: none;
              background: transparent;
            }
          }
        }
      }

      /* Desktop Sidebar (Floating Precision Architecture) */
      .desktop-sidebar {
        display: none;
        width: 260px;
        background: var(--color-sidebar-bg, var(--color-bg-card));
        border-right: 1px solid var(--color-sidebar-border, var(--color-border));
        box-shadow: 1px 0 0 0 var(--color-sidebar-border, var(--color-border)), 8px 0 28px -6px rgba(0, 0, 0, 0.03);
        flex-direction: column;
        position: sticky;
        top: 0;
        height: 100vh;
        padding: 0.85rem 0 0.75rem;
        z-index: 30;
        transition: width 0.25s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.2s ease, border-color 0.2s ease;

        @media (min-width: 900px) {
          display: flex;
        }
      }

      /* Signature Brand Header */
      .sidebar-brand {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0.35rem 0.875rem 0.85rem 1rem;
        border-bottom: 1px solid var(--color-sidebar-border-inner, var(--color-sidebar-border, var(--color-border-subtle)));
        margin-bottom: 0.4rem;
      }

      .brand-link {
        display: flex;
        align-items: center;
        gap: 0.85rem;
        text-decoration: none;
        color: inherit;
        min-width: 0;
        flex: 1;
      }

      .brand-logo {
        position: relative;
        width: 36px;
        height: 36px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;

        .brand-emblem-aura {
          position: absolute;
          inset: -3px;
          background: linear-gradient(135deg, rgba(16, 185, 129, 0.45), rgba(6, 182, 212, 0.3));
          border-radius: 11px;
          filter: blur(5px);
          opacity: 0.65;
          transition: opacity 0.3s ease, transform 0.3s ease;
        }

        &:hover .brand-emblem-aura {
          opacity: 1;
          transform: scale(1.08);
        }

        svg {
          position: relative;
          z-index: 1;
          filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.15));
        }

        &.sm {
          width: 28px;
          height: 28px;
        }
      }

      .brand-info {
        display: flex;
        flex-direction: column;
        min-width: 0;
        gap: 1px;
      }

      .brand-title-row {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .brand-title {
        font-size: 1.15rem;
        font-weight: 700;
        font-family: var(--font-family-google);
        color: var(--color-sidebar-fg, var(--color-text-main));
        letter-spacing: -0.02em;
        line-height: 1.15;
      }

      .brand-chip-pro {
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 0.08em;
        padding: 1px 5px;
        border-radius: 4px;
        background: linear-gradient(135deg, rgba(16, 185, 129, 0.15), rgba(6, 182, 212, 0.15));
        color: #059669;
        border: 1px solid rgba(16, 185, 129, 0.28);
        line-height: 1.2;
      }

      .brand-tagline {
        font-size: 0.7rem;
        font-weight: 500;
        color: var(--color-sidebar-muted, var(--color-text-muted));
        display: flex;
        align-items: center;
        gap: 5px;
        letter-spacing: 0.02em;
      }

      .pulse-beacon {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #10b981;
        box-shadow: 0 0 6px #10b981;
        display: inline-block;
        animation: livePulse 2.2s infinite ease-in-out;
      }

      @keyframes livePulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.45; transform: scale(0.85); }
      }

      .btn-sidebar-toggle {
        width: 28px;
        height: 28px;
        border-radius: 7px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--color-sidebar-muted, var(--color-text-muted));
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.15s ease;
        flex-shrink: 0;

        &:hover {
          background: var(--color-nav-hover-bg, var(--color-bg-hover));
          color: var(--color-text-main);
          border-color: var(--color-border);
          transform: scale(1.04);
        }
      }

      /* Side Nav & Section Groupings */
      .side-nav {
        display: flex;
        flex-direction: column;
        gap: 1.5px;
        flex: 1;
        overflow-y: auto;
        overflow-x: hidden;
        padding: 0.25rem 6px;
        scrollbar-width: thin;
        scrollbar-color: var(--color-border-subtle, transparent) transparent;
      }

      .nav-section-header {
        padding: 11px 12px 3px 12px;
        display: flex;
        align-items: center;

        .nav-section-title {
          font-size: 9.5px;
          font-weight: 800;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: var(--color-sidebar-muted, var(--color-text-muted));
          opacity: 0.75;
          font-family: var(--font-family-mono);
        }
      }

      /* Luxury Nav Items */
      .nav-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 12px;
        height: 38px;
        border-radius: 10px;
        margin: 1px 4px;
        color: var(--color-sidebar-nav-fg, var(--color-text-secondary));
        text-decoration: none;
        font-size: 13.5px;
        font-weight: 500;
        font-family: var(--font-family-google);
        transition: all 0.18s cubic-bezier(0.16, 1, 0.3, 1);
        position: relative;
        border: 1px solid transparent;
        outline: none;

        .nav-item-indicator {
          position: absolute;
          left: 0;
          top: 9px;
          bottom: 9px;
          width: 3px;
          background: transparent;
          border-radius: 0 4px 4px 0;
          transition: all 0.2s ease;
        }

        .nav-icon {
          width: 19px;
          height: 19px;
          flex-shrink: 0;
          color: var(--color-sidebar-nav-icon, var(--color-text-muted));
          transition: all 0.18s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .nav-label {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        &:hover {
          background: var(--color-nav-hover-bg, var(--color-bg-hover));
          color: var(--color-nav-hover-fg, var(--color-text-main));
          transform: translateX(3px);

          .nav-icon {
            color: var(--color-primary);
            transform: scale(1.08);
          }
        }

        &.active {
          background: linear-gradient(90deg, rgba(16, 185, 129, 0.12) 0%, rgba(16, 185, 129, 0.02) 100%);
          color: var(--color-primary, #059669);
          font-weight: 600;
          border-color: rgba(16, 185, 129, 0.18);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.15), 0 2px 8px rgba(16, 185, 129, 0.06);

          .nav-item-indicator {
            background: #10b981;
            box-shadow: 0 0 10px rgba(16, 185, 129, 0.85);
          }

          .nav-icon {
            color: #10b981;
            stroke: #10b981;
            transform: scale(1.05);
          }
        }

        &:focus-visible {
          box-shadow: 0 0 0 2px var(--color-primary);
        }
      }

      .nav-badge-pill {
        margin-left: auto;
        font-size: 10px;
        font-weight: 700;
        padding: 2px 6px;
        border-radius: 9999px;
        background: var(--color-notif-bg, #fef2f2);
        color: var(--color-notif-fg, #dc2626);
        line-height: 1;
        flex-shrink: 0;
      }

      .nav-badge-ai {
        margin-left: auto;
        font-size: 9.5px;
        font-weight: 700;
        padding: 2px 6px;
        border-radius: 9999px;
        background: var(--color-accent-subtle);
        color: var(--color-primary);
        border: 1px solid rgba(99, 102, 241, 0.25);
        line-height: 1;
        letter-spacing: 0.04em;
        flex-shrink: 0;
      }

      .nav-badge-khata {
        margin-left: auto;
        font-size: 10px;
        font-weight: 700;
        padding: 2px 6px;
        border-radius: 5px;
        background: rgba(245, 158, 11, 0.14);
        color: #d97706;
        border: 1px solid rgba(245, 158, 11, 0.28);
        line-height: 1;
        flex-shrink: 0;
      }

      @keyframes aiPulse {
        0% { box-shadow: 0 0 6px rgba(99, 102, 241, 0.3); }
        100% { box-shadow: 0 0 14px rgba(236, 72, 153, 0.6); }
      }

      .icon-duotone-box {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        border-radius: 5px;
        background: var(--color-accent-subtle);
      }

      /* Elevated User Profile Dock */
      .sidebar-user {
        padding: 0.65rem 10px 0.25rem;
        border-top: 1px solid var(--color-sidebar-border-inner, var(--color-sidebar-border, var(--color-border-subtle)));
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .user-chip-premium {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 7px 10px;
        border-radius: 12px;
        background: var(--color-canvas-subtle, rgba(0, 0, 0, 0.02));
        border: 1px solid var(--color-border);
        cursor: pointer;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        text-decoration: none;

        &:hover {
          background: var(--color-bg-hover);
          border-color: var(--color-border-subtle);
          transform: translateY(-1px);
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);

          .user-chip-chevron {
            transform: translateX(2px);
            color: var(--color-primary);
          }
        }

        .user-avatar-wrap {
          position: relative;
          flex-shrink: 0;

          .user-avatar-premium {
            width: 34px;
            height: 34px;
            border-radius: 10px;
            background: linear-gradient(135deg, #10b981, #06b6d4);
            color: #ffffff;
            font-weight: 700;
            font-size: 13px;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 2px 8px rgba(16, 185, 129, 0.25);
          }

          .avatar-status-dot {
            position: absolute;
            bottom: -1px;
            right: -1px;
            width: 9px;
            height: 9px;
            border-radius: 50%;
            background: #10b981;
            border: 2px solid var(--color-bg-card);
          }
        }

        .user-details {
          display: flex;
          flex-direction: column;
          min-width: 0;
          flex: 1;

          .user-name {
            font-size: 12.5px;
            font-weight: 600;
            color: var(--color-text-main);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .user-role-badge {
            font-size: 10px;
            color: var(--color-text-muted);
            letter-spacing: 0.01em;
          }
        }

        .user-chip-chevron {
          color: var(--color-text-muted);
          transition: transform 0.15s ease, color 0.15s ease;
          display: flex;
          align-items: center;
        }
      }

      .btn-signin-full {
        width: 100%;
        min-height: 38px;
        background: linear-gradient(135deg, #10b981, #059669);
        color: #ffffff;
        font-size: 0.8125rem;
        font-weight: 600;
        border-radius: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        text-decoration: none;
        box-shadow: 0 2px 8px rgba(16, 185, 129, 0.3);
        transition: all 0.15s ease;

        &:hover {
          transform: translateY(-1px);
          box-shadow: 0 4px 14px rgba(16, 185, 129, 0.45);
        }
      }

      /* Main Area Layout */
      .main-wrapper {
        flex: 1;
        display: flex;
        flex-direction: column;
        min-width: 0;
        padding-bottom: 70px;

        @media (min-width: 900px) {
          padding-bottom: 0;
        }
      }

      /* Floating Glassmorphic Top Bar */
      .app-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.65rem 1.4rem;
        background: var(--color-header-bg, rgba(255, 255, 255, 0.88));
        backdrop-filter: blur(20px) saturate(180%);
        -webkit-backdrop-filter: blur(20px) saturate(180%);
        border-bottom: 1px solid var(--color-header-border, var(--color-border));
        box-shadow: 0 4px 20px -4px rgba(0, 0, 0, 0.03);
        color: var(--color-header-fg, var(--color-text-main));
        position: sticky;
        top: 0;
        z-index: 25;
      }

      .header-left {
        display: flex;
        align-items: center;
        gap: 0.85rem;
      }

      .mobile-menu-trigger {
        display: flex;
        align-items: center;
        justify-content: center;
        background: transparent;
        border: none;
        color: var(--color-header-fg, var(--color-text-main));
        width: 36px;
        height: 36px;
        cursor: pointer;
        border-radius: 8px;

        @media (min-width: 900px) {
          display: none;
        }
      }

      .desktop-sidebar-trigger {
        display: none;
        align-items: center;
        justify-content: center;
        background: var(--color-canvas-subtle);
        border: 1px solid var(--color-border);
        color: var(--color-header-fg, var(--color-text-main));
        width: 34px;
        height: 34px;
        cursor: pointer;
        border-radius: 9px;
        transition: all 0.15s ease;

        &:hover {
          background: var(--color-bg-hover);
          border-color: rgba(16, 185, 129, 0.4);
          color: var(--color-primary);
          transform: scale(1.04);
        }

        @media (min-width: 900px) {
          display: flex;
        }
      }

      .header-brand-mobile {
        display: flex;
        align-items: center;
        gap: 0.5rem;

        @media (min-width: 900px) {
          display: none;
        }
      }

      .mobile-app-name {
        font-size: 1.1rem;
        font-weight: 800;
        color: var(--color-header-fg, var(--color-text-main));
      }

      /* Modern Breadcrumb / Workspace Context Badge */
      .header-breadcrumb {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 5px 12px;
        background: var(--color-canvas-subtle);
        border: 1px solid var(--color-border);
        border-radius: 9999px;
        font-size: 12px;
        box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.02);

        .breadcrumb-category {
          color: var(--color-text-muted);
          font-weight: 500;
          font-size: 11px;
        }

        .breadcrumb-slash {
          color: var(--color-border);
          font-weight: 300;
        }

        .breadcrumb-title {
          color: var(--color-text-main);
          font-weight: 600;
          font-family: var(--font-family-google);
        }

        .live-status-pill {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          margin-left: 3px;
          padding: 1px 6px;
          border-radius: 9999px;
          background: rgba(16, 185, 129, 0.12);
          border: 1px solid rgba(16, 185, 129, 0.25);

          .live-dot {
            width: 5px;
            height: 5px;
            border-radius: 50%;
            background: #10b981;
            box-shadow: 0 0 6px #10b981;
          }

          .live-text {
            font-size: 9px;
            font-weight: 800;
            color: #059669;
            text-transform: uppercase;
            letter-spacing: 0.06em;
          }
        }
      }

      /* Spotlight Search Bar Capsule (Linear / Raycast Elegance) */
      .btn-command-palette {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        background: var(--color-canvas-subtle);
        border: 1px solid var(--color-border);
        border-radius: 9999px;
        padding: 6px 14px 6px 12px;
        cursor: pointer;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.02);

        .search-icon {
          color: var(--color-text-muted);
          transition: color 0.15s ease;
        }

        .search-placeholder {
          font-size: 12px;
          color: var(--color-text-muted);
          font-weight: 450;
        }

        .key-shortcut {
          background: var(--color-bg-card);
          border: 1px solid var(--color-border);
          color: var(--color-text-secondary);
          font-family: var(--font-family-mono);
          font-size: 10px;
          font-weight: 700;
          padding: 1.5px 6px;
          border-radius: 6px;
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
        }

        &:hover {
          border-color: rgba(16, 185, 129, 0.45);
          background: var(--color-bg-card);
          box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.08), 0 2px 8px rgba(0, 0, 0, 0.04);

          .search-icon {
            color: var(--color-primary);
          }

          .search-placeholder {
            color: var(--color-text-main);
          }
        }
      }

      /* Radiant Quick Add Button in Header */
      .btn-quick-add {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: linear-gradient(135deg, #10b981 0%, #059669 100%);
        color: #ffffff;
        border: 1px solid rgba(255, 255, 255, 0.15);
        border-radius: 9999px;
        padding: 6px 15px;
        font-size: 12.5px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        box-shadow: 0 2px 10px rgba(16, 185, 129, 0.35);

        svg {
          filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.15));
        }

        &:hover {
          transform: translateY(-1px);
          box-shadow: 0 4px 16px rgba(16, 185, 129, 0.5);
          filter: brightness(1.04);
        }

        &:active {
          transform: translateY(0);
        }
      }

      .header-right {
        display: flex;
        align-items: center;
        gap: 0.55rem;
      }

      /* Multi-Currency Display Capsule */
      .currency-selector-pill {
        display: inline-flex;
        align-items: center;
        background: var(--color-canvas-subtle);
        border: 1px solid var(--color-border);
        border-radius: 9999px;
        padding: 3px 8px 3px 10px;
        font-size: 12px;
        transition: all 0.15s ease;

        &:hover {
          border-color: rgba(16, 185, 129, 0.4);
          background: var(--color-bg-card);
        }

        .currency-symbol {
          font-family: var(--font-family-mono);
          font-weight: 700;
          color: var(--color-primary);
          margin-right: 4px;
        }

        .currency-select {
          border: none;
          background: transparent;
          font-size: 12px;
          font-weight: 600;
          color: var(--color-text-main);
          outline: none;
          cursor: pointer;

          option {
            background-color: var(--color-bg-card);
            color: var(--color-text-main);
          }
        }
      }

      /* High-Precision Header Tools */
      .btn-header-tool {
        width: 34px;
        height: 34px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: var(--color-canvas-subtle);
        border: 1px solid var(--color-border);
        border-radius: 10px;
        color: var(--color-text-secondary);
        cursor: pointer;
        transition: all 0.18s cubic-bezier(0.16, 1, 0.3, 1);
        position: relative;

        &:hover {
          background: var(--color-bg-card);
          border-color: rgba(16, 185, 129, 0.4);
          color: var(--color-text-main);
          transform: translateY(-1px);
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
        }

        &.active {
          background: rgba(16, 185, 129, 0.12);
          border-color: rgba(16, 185, 129, 0.4);
          color: #059669;
        }
      }

      .notification-badge-dot {
        position: absolute;
        top: 6px;
        right: 6px;
        width: 7px;
        height: 7px;
        background: #ef4444;
        border-radius: 50%;
        border: 1.5px solid var(--color-bg-card, #ffffff);
        box-shadow: 0 0 6px rgba(239, 68, 68, 0.8);
      }

      .btn-customizer-trigger {
        background: var(--color-canvas-subtle);
        border: 1px solid var(--color-border);
        border-radius: 9999px;
        padding: 5px 12px;
        cursor: pointer;
        font-size: 12px;
        font-weight: 600;
        color: var(--color-text-main);
        display: inline-flex;
        align-items: center;
        gap: 6px;
        transition: all 0.18s cubic-bezier(0.16, 1, 0.3, 1);

        .studio-color-pip {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: linear-gradient(135deg, #ec4899, #8b5cf6, #06b6d4);
        }

        &:hover {
          background: var(--color-bg-card);
          border-color: rgba(16, 185, 129, 0.4);
          transform: translateY(-1px);
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
        }
      }

      .header-avatar {
        width: 34px;
        height: 34px;
        border-radius: 10px;
        background: linear-gradient(135deg, #10b981, #06b6d4);
        color: #ffffff;
        font-weight: 700;
        font-size: 13px;
        display: flex;
        align-items: center;
        justify-content: center;
        text-decoration: none;
        box-shadow: 0 2px 8px rgba(16, 185, 129, 0.25);
        transition: all 0.2s ease;

        &:hover {
          transform: scale(1.05);
          box-shadow: 0 4px 12px rgba(16, 185, 129, 0.4);
        }
      }

      .btn-signin-nav {
        padding: 5px 14px;
        background: linear-gradient(135deg, #10b981, #059669);
        color: #ffffff;
        border-radius: 9999px;
        font-size: 12px;
        font-weight: 600;
        text-decoration: none;
        box-shadow: 0 2px 8px rgba(16, 185, 129, 0.3);
        transition: all 0.15s ease;

        &:hover {
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(16, 185, 129, 0.45);
        }
      }

      .desktop-only {
        display: none;
        @media (min-width: 900px) {
          display: inline-flex;
        }
      }

      .page-content {
        flex: 1;
        padding: 1.25rem 1.5rem;
        max-width: 100%;
        width: 100%;
        box-sizing: border-box;
      }

      /* Customizer Drawer Slide-Over */
      .customizer-overlay {
        position: fixed;
        inset: 0;
        background: rgba(31, 35, 40, 0.45);
        backdrop-filter: blur(2px);
        z-index: 100;
        display: flex;
        justify-content: flex-end;
      }

      .customizer-drawer {
        width: 100%;
        max-width: 440px;
        height: 100%;
        background: var(--color-bg-card);
        border-left: 1px solid var(--color-border);
        display: flex;
        flex-direction: column;
        box-shadow: var(--shadow-lg);
        animation: slideInRight 0.2s cubic-bezier(0.33, 1, 0.68, 1);
      }

      @keyframes slideInRight {
        from {
          transform: translateX(100%);
        }
        to {
          transform: translateX(0);
        }
      }

      .customizer-header {
        padding: 16px 20px;
        border-bottom: 1px solid var(--color-border);
        display: flex;
        align-items: center;
        justify-content: space-between;

        .title-with-icon {
          display: flex;
          align-items: center;
          gap: 8px;

          svg {
            color: var(--color-accent-fg);
          }

          h3 {
            font-size: 15px;
            font-weight: 700;
            color: var(--color-text-main);
            margin: 0;
          }
        }

        p {
          font-size: 12px;
          color: var(--color-text-muted);
          margin: 2px 0 0;
        }
      }

      .btn-close-customizer {
        background: transparent;
        border: none;
        font-size: 16px;
        color: var(--color-text-muted);
        cursor: pointer;
        padding: 4px;
        border-radius: var(--radius-sm);

        &:hover {
          color: var(--color-text-main);
        }
      }

      .customizer-body {
        padding: 20px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 20px;
        flex: 1;
      }

      .studio-section-label {
        display: block;
        font-size: 12px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--color-text-muted);
        margin-bottom: 10px;
      }

      .theme-cards-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 8px;
      }

      .theme-card {
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        padding: 10px 12px;
        cursor: pointer;
        background: var(--color-canvas-subtle);
        transition: all 0.12s ease;
        display: flex;
        align-items: center;
        justify-content: space-between;

        &:hover {
          border-color: var(--color-accent-fg);
        }

        &.active {
          border-color: var(--color-primary);
          background: var(--color-bg-card);
          box-shadow: 0 0 0 2px var(--color-primary);
        }
      }

      .theme-swatch-row {
        display: flex;
        gap: 4px;
      }

      .theme-color-chip {
        width: 14px;
        height: 14px;
        border-radius: 50%;
        border: 1px solid rgba(0, 0, 0, 0.15);
      }

      .theme-card-info {
        display: flex;
        flex-direction: column;
        margin-left: 10px;
        flex: 1;

        .theme-name {
          font-size: 13px;
          font-weight: 600;
          color: var(--color-text-main);
        }
        .theme-category {
          font-size: 10px;
          color: var(--color-text-muted);
        }
      }

      .active-badge {
        font-size: 11px;
        font-weight: 700;
        color: var(--color-primary);
      }

      .icon-style-grid,
      .sidebar-pos-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 8px;
      }

      .icon-style-card,
      .sidebar-pos-card {
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        padding: 10px 12px;
        cursor: pointer;
        background: var(--color-canvas-subtle);
        display: flex;
        align-items: center;
        gap: 12px;
        transition: all 0.12s ease;

        &:hover {
          border-color: var(--color-accent-fg);
        }

        &.active {
          border-color: var(--color-primary);
          background: var(--color-bg-card);
          box-shadow: 0 0 0 2px var(--color-primary);
        }

        .icon-badge-pill,
        .pos-badge-pill {
          font-family: var(--font-family-mono);
          font-size: 10px;
          font-weight: 700;
          padding: 2px 6px;
          border-radius: 4px;
          background: rgba(175, 184, 193, 0.25);
          color: var(--color-text-main);
        }

        .icon-meta-col,
        .pos-meta-col {
          display: flex;
          flex-direction: column;

          .icon-style-name,
          .pos-name {
            font-size: 13px;
            font-weight: 600;
            color: var(--color-text-main);
          }
          .icon-style-desc,
          .pos-desc {
            font-size: 11px;
            color: var(--color-text-muted);
          }
        }
      }

      .switch-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 12px;
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        background: var(--color-canvas-subtle);
        cursor: pointer;
        margin-bottom: 8px;

        strong {
          display: block;
          font-size: 13px;
          color: var(--color-text-main);
        }

        p {
          font-size: 11px;
          color: var(--color-text-muted);
          margin: 2px 0 0;
        }

        .toggle-pill {
          padding: 2px 8px;
          border-radius: 12px;
          font-size: 11px;
          font-weight: 700;
          background: rgba(175, 184, 193, 0.3);
          color: var(--color-text-muted);

          &.on {
            background: var(--color-primary);
            color: var(--color-primary-contrast, #ffffff);
          }
        }
      }

      .customizer-footer {
        padding: 14px 20px;
        border-top: 1px solid var(--color-border);
        display: flex;
        justify-content: flex-end;
      }

      /* Command & Dialog Modals */
      .command-overlay {
        position: fixed;
        inset: 0;
        background: rgba(31, 35, 40, 0.55);
        backdrop-filter: blur(4px);
        z-index: 110;
        display: flex;
        align-items: flex-start;
        justify-content: center;
        padding-top: 12vh;
      }

      .command-modal,
      .shortcuts-modal,
      .quick-add-modal {
        width: 100%;
        max-width: 580px;
        background: var(--color-bg-card);
        border: 1px solid var(--color-border-default);
        border-radius: var(--radius-lg);
        box-shadow: var(--shadow-lg);
        overflow: hidden;
        animation: dropIn 0.15s ease-out;
      }

      @keyframes dropIn {
        from {
          opacity: 0;
          transform: translateY(-8px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      .command-search-row {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 12px 16px;
        border-bottom: 1px solid var(--color-border);

        svg {
          color: var(--color-text-muted);
        }

        .command-input {
          flex: 1;
          border: none;
          background: transparent;
          font-size: 14px;
          color: var(--color-text-main);
          outline: none;
        }

        .btn-close-cmd {
          background: var(--color-canvas-subtle);
          border: 1px solid var(--color-border);
          border-radius: 4px;
          padding: 2px 6px;
          font-size: 10px;
          font-family: var(--font-family-mono);
          color: var(--color-text-muted);
          cursor: pointer;
        }
      }

      .command-results-list {
        max-height: 340px;
        overflow-y: auto;
        padding: 6px;
      }

      .command-empty {
        padding: 24px;
        text-align: center;
        color: var(--color-text-muted);
        font-size: 13px;
      }

      .command-item {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 8px 12px;
        border-radius: var(--radius-md);
        cursor: pointer;
        transition: background 0.1s ease;

        &:hover {
          background: var(--color-canvas-subtle);
        }

        .cmd-text {
          flex: 1;
          display: flex;
          flex-direction: column;

          .cmd-title {
            font-size: 13px;
            font-weight: 600;
            color: var(--color-text-main);
          }

          .cmd-cat {
            font-size: 10px;
            color: var(--color-text-muted);
          }
        }

        .cmd-enter {
          font-size: 11px;
          color: var(--color-text-muted);
          font-family: var(--font-family-mono);
        }
      }

      /* Keyboard Shortcuts Modal Styles */
      .shortcuts-header,
      .quick-add-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 14px 18px;
        border-bottom: 1px solid var(--color-border);

        .shortcuts-title-row,
        .quick-add-title-group {
          display: flex;
          align-items: center;
          gap: 8px;

          svg {
            color: var(--color-accent-fg);
          }

          h3 {
            font-size: 15px;
            font-weight: 700;
            color: var(--color-text-main);
            margin: 0;
          }
        }
      }

      .shortcuts-body {
        padding: 18px;
        max-height: 400px;
        overflow-y: auto;
      }

      .shortcuts-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 20px;
      }

      .shortcuts-category {
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        color: var(--color-text-muted);
        letter-spacing: 0.05em;
        margin-bottom: 12px;
      }

      .shortcut-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;
        font-size: 13px;
        color: var(--color-text-main);

        kbd {
          background: var(--color-canvas-subtle);
          border: 1px solid var(--color-border);
          border-radius: 4px;
          padding: 2px 6px;
          font-family: var(--font-family-mono);
          font-size: 11px;
          font-weight: 600;
          color: var(--color-text-muted);
        }
      }

      /* Quick Add Form Styles */
      .quick-add-form {
        padding: 18px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .type-segmented-control {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 4px;
        background: var(--color-canvas-subtle);
        padding: 4px;
        border-radius: var(--radius-md);
        border: 1px solid var(--color-border);

        .seg-btn {
          border: none;
          background: transparent;
          padding: 6px;
          font-size: 12px;
          font-weight: 600;
          border-radius: var(--radius-sm);
          color: var(--color-text-muted);
          cursor: pointer;
          transition: all 0.12s ease;

          &.active {
            background: var(--color-bg-card);
            color: var(--color-text-main);
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
          }
        }
      }

      .amount-input {
        font-size: 18px !important;
        font-weight: 700 !important;
        font-family: var(--font-family-mono) !important;
      }

      .form-row-2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
      }

      .quick-add-alert {
        padding: 8px 12px;
        border-radius: var(--radius-sm);
        font-size: 12px;
        background: var(--color-income-bg);
        color: var(--color-income);
        border: 1px solid var(--color-income-border);

        &.error {
          background: var(--color-expense-bg);
          color: var(--color-expense);
          border-color: var(--color-expense-border);
        }
      }

      /* Mobile Drawer Navigation */
      .mobile-drawer-overlay {
        position: fixed;
        inset: 0;
        background: rgba(31, 35, 40, 0.5);
        z-index: 100;
        display: flex;
      }

      .mobile-drawer-panel {
        width: 280px;
        height: 100%;
        background: var(--color-sidebar-bg, var(--color-bg-card));
        border-right: 1.5px solid var(--color-sidebar-border, var(--color-border));
        display: flex;
        flex-direction: column;
        padding: 1.25rem 1rem;
        animation: slideIn 0.2s cubic-bezier(0.33, 1, 0.68, 1);
        transition: background-color 0.2s ease, border-color 0.2s ease;
      }

      .drawer-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-bottom: 1rem;
        border-bottom: 1px solid var(--color-sidebar-border-inner, var(--color-sidebar-border, var(--color-border)));
        margin-bottom: 1rem;
      }

      .drawer-brand {
        display: flex;
        align-items: center;
        gap: 0.6rem;
      }

      .drawer-title {
        font-size: 1.1rem;
        font-weight: 800;
        color: var(--color-sidebar-fg, var(--color-text-main));
        display: block;
      }

      .drawer-sub {
        font-size: 0.7rem;
        color: var(--color-sidebar-muted, var(--color-text-muted));
      }

      .btn-close-drawer {
        background: transparent;
        border: none;
        font-size: 1.25rem;
        color: var(--color-sidebar-muted, var(--color-text-muted));
        cursor: pointer;
      }

      .drawer-nav {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
        flex: 1;
        overflow-y: auto;
      }

      .drawer-link {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.625rem 0.75rem;
        border-radius: var(--radius-md);
        color: var(--color-sidebar-nav-fg, var(--color-text-secondary));
        text-decoration: none;
        font-size: 0.875rem;
        font-weight: 500;
        transition: all 0.15s ease;

        .nav-icon {
          width: 18px;
          height: 18px;
          flex-shrink: 0;
        }

        &:hover {
          background: var(--color-nav-hover-bg, var(--color-bg-hover));
          color: var(--color-nav-hover-fg, var(--color-text-main));
        }

        &.active {
          background: var(--color-nav-active-bg);
          color: var(--color-nav-active-fg);
          font-weight: 600;
        }
      }

      .drawer-footer {
        padding-top: 1rem;
        border-top: 1px solid var(--color-sidebar-border-inner, var(--color-sidebar-border, var(--color-border)));
      }

      .btn-drawer-logout,
      .btn-drawer-login {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        min-height: 40px;
        background: var(--color-primary);
        color: var(--color-primary-contrast, #ffffff);
        border: none;
        border-radius: var(--radius-md);
        font-weight: 600;
        font-size: 0.875rem;
        text-decoration: none;
        cursor: pointer;
      }

      /* Mobile Bottom Navigation */
      .bottom-nav {
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        background: var(--color-header-bg, var(--color-bg-card));
        border-top: 1px solid var(--color-header-border, var(--color-border));
        display: flex;
        justify-content: space-around;
        align-items: center;
        padding: 0.25rem 0.25rem calc(0.25rem + env(safe-area-inset-bottom, 0px));
        z-index: 50;

        @media (min-width: 900px) {
          display: none;
        }
      }

      .bottom-nav-item {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.2rem;
        min-width: 48px;
        min-height: 48px;
        color: var(--color-text-muted);
        text-decoration: none;
        font-size: 0.6875rem;
        font-weight: 600;
        flex: 1;
        background: transparent;
        border: none;
        cursor: pointer;

        svg {
          stroke: var(--color-text-muted);
          transition: stroke 0.15s ease;
        }

        &.active {
          color: var(--color-primary);

          svg {
            stroke: var(--color-primary);
          }
        }
      }

      /* Menu Mode: Desktop Brand, Bar, Dropdowns, Icon Strip & All-Modules Panel */
      .app-layout[data-nav-mode='menu'] {
        flex-direction: column !important;
      }

      .header-brand-desktop {
        display: none;
        align-items: center;
        gap: 0.55rem;
        text-decoration: none;
        padding-right: 0.35rem;

        @media (min-width: 900px) {
          display: inline-flex;
        }
      }

      .desktop-app-name {
        font-size: 1.05rem;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: var(--color-header-fg, var(--color-text-main));
      }

      .desktop-menu-launcher-btn {
        display: none;
        align-items: center;
        gap: 6px;
        height: 32px;
        padding: 0 10px;
        border-radius: var(--radius-md);
        border: 1px solid var(--color-header-btn-border, var(--color-border));
        background: var(--color-header-btn-bg, var(--color-canvas-subtle));
        color: var(--color-header-btn-fg, var(--color-text-main));
        font-size: 12.5px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;

        @media (min-width: 900px) {
          display: inline-flex;
        }

        &:hover,
        &.active {
          border-color: var(--color-primary);
          color: var(--color-primary);
          background: var(--color-bg-card);
        }
      }

      .top-menu-bar {
        display: none;
        position: relative;
        z-index: 24;
        background: var(--color-header-bg, var(--color-bg-card));
        border-bottom: 1px solid var(--color-header-border, var(--color-border));
        color: var(--color-header-fg, var(--color-text-main));

        @media (min-width: 900px) {
          display: block;
        }
      }

      .menu-bar-inner {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 1.4rem;
        min-height: 44px;
      }

      .menu-bar-divider {
        width: 1px;
        height: 20px;
        background: var(--color-header-border, var(--color-border));
        flex-shrink: 0;
      }

      .menu-categories-row {
        display: flex;
        align-items: center;
        gap: 4px;
        flex: 1;
        flex-wrap: wrap;
      }

      .menu-cat-wrap {
        position: relative;
      }

      .menu-bar-item {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 32px;
        padding: 0 11px;
        border-radius: var(--radius-md);
        border: 1px solid transparent;
        background: transparent;
        color: var(--color-header-btn-fg, var(--color-text-secondary));
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;

        &:hover {
          background: var(--color-nav-hover-bg, var(--color-bg-hover));
          color: var(--color-nav-hover-fg, var(--color-text-main));
        }

        &.active {
          background: var(--color-nav-active-bg, var(--color-accent-subtle));
          color: var(--color-nav-active-fg, var(--color-primary));
          border-color: rgba(16, 185, 129, 0.22);
          font-weight: 600;
        }

        &.menu-all-trigger {
          border-color: var(--color-header-btn-border, var(--color-border));
          background: var(--color-header-btn-bg, var(--color-canvas-subtle));
          font-weight: 600;
        }
      }

      .menu-count-chip {
        font-size: 10.5px;
        font-family: var(--font-family-mono);
        font-weight: 700;
        padding: 1px 6px;
        border-radius: 9999px;
        background: var(--color-accent-subtle);
        color: var(--color-primary);
      }

      .menu-chevron {
        transition: transform 0.15s ease;
        opacity: 0.7;

        &.rotated {
          transform: rotate(180deg);
        }
      }

      .menu-bar-settings-hint {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 30px;
        padding: 0 10px;
        border-radius: var(--radius-md);
        border: 1px solid var(--color-header-btn-border, var(--color-border));
        color: var(--color-header-tool-fg, var(--color-text-muted));
        text-decoration: none;
        font-size: 12px;
        font-weight: 500;
        flex-shrink: 0;
        transition: all 0.15s ease;

        .nav-icon {
          width: 14px;
          height: 14px;
        }

        &:hover {
          color: var(--color-header-fg, var(--color-text-main));
          border-color: var(--color-primary);
        }
      }

      .menu-dropdown-panel {
        position: absolute;
        top: calc(100% + 6px);
        left: 0;
        min-width: 240px;
        padding: 6px;
        border-radius: var(--radius-lg);
        background: var(--color-bg-card);
        border: 1px solid var(--color-border);
        box-shadow: var(--shadow-lg);
        z-index: 95;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .menu-dropdown-heading {
        padding: 6px 10px 4px;
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.08em;
        color: var(--color-text-muted);
        font-family: var(--font-family-mono);
      }

      .menu-dropdown-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 10px;
        border-radius: var(--radius-md);
        text-decoration: none;
        color: var(--color-text-main);
        font-size: 13px;
        font-weight: 500;
        transition: background 0.12s ease, color 0.12s ease;

        .nav-icon {
          width: 17px;
          height: 17px;
          color: var(--color-text-muted);
          flex-shrink: 0;
        }

        .menu-item-label {
          flex: 1;
        }

        &:hover {
          background: var(--color-bg-hover);
          .nav-icon {
            color: var(--color-primary);
          }
        }

        &.active {
          background: var(--color-accent-subtle);
          color: var(--color-primary);
          font-weight: 600;

          .nav-icon {
            color: var(--color-primary);
          }
        }
      }

      /* Expanded All-Modules Icon Strip */
      .menu-strip-inner {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px 8px;
        padding: 8px 1.4rem;
      }

      .menu-strip-group {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 4px;
      }

      .menu-strip-sep {
        width: 1px;
        height: 20px;
        background: var(--color-header-border, var(--color-border));
        margin: 0 2px;
      }

      .menu-strip-item {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 32px;
        padding: 0 10px;
        border-radius: var(--radius-md);
        border: 1px solid transparent;
        color: var(--color-header-btn-fg, var(--color-text-secondary));
        text-decoration: none;
        font-size: 12.5px;
        font-weight: 500;
        transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;

        .nav-icon {
          width: 15px;
          height: 15px;
          color: var(--color-sidebar-nav-icon, var(--color-text-muted));
          flex-shrink: 0;
        }

        &:hover {
          background: var(--color-nav-hover-bg, var(--color-bg-hover));
          color: var(--color-nav-hover-fg, var(--color-text-main));

          .nav-icon {
            color: var(--color-primary);
          }
        }

        &.active {
          background: var(--color-nav-active-bg, var(--color-accent-subtle));
          color: var(--color-nav-active-fg, var(--color-primary));
          border-color: rgba(16, 185, 129, 0.28);
          font-weight: 600;

          .nav-icon {
            color: var(--color-nav-active-icon, var(--color-primary));
          }
        }

        .nav-badge-pill,
        .nav-badge-ai,
        .nav-badge-khata {
          font-size: 9px;
          padding: 1px 5px;
        }
      }

      /* All Modules Categorized Icon Grid Panel */
      .all-modules-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.35);
        z-index: 90;
      }

      .all-modules-panel {
        position: absolute;
        top: calc(100% + 8px);
        left: 1.4rem;
        right: 1.4rem;
        max-width: 1120px;
        max-height: calc(100vh - 140px);
        overflow-y: auto;
        background: var(--color-bg-card);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-lg);
        box-shadow: var(--shadow-lg);
        z-index: 96;
        padding: 16px 20px 20px;
        color: var(--color-text-main);
      }

      .all-modules-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-bottom: 12px;
        margin-bottom: 14px;
        border-bottom: 1px solid var(--color-border);
      }

      .all-modules-title-group {
        display: flex;
        align-items: baseline;
        gap: 10px;
      }

      .all-modules-title {
        font-size: 14px;
        font-weight: 700;
        color: var(--color-text-main);
      }

      .all-modules-count {
        font-size: 11.5px;
        color: var(--color-text-muted);
      }

      .all-modules-actions {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .all-modules-settings-link {
        font-size: 12px;
        font-weight: 600;
        color: var(--color-primary);
        text-decoration: none;
        padding: 4px 10px;
        border-radius: var(--radius-sm);
        border: 1px solid var(--color-border);

        &:hover {
          background: var(--color-bg-hover);
        }
      }

      .all-modules-sections {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .all-modules-sec-title {
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.08em;
        color: var(--color-text-muted);
        font-family: var(--font-family-mono);
        margin-bottom: 8px;
      }

      .all-modules-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(185px, 1fr));
        gap: 8px;
      }

      .modules-grid-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 9px 11px;
        border-radius: var(--radius-md);
        border: 1px solid var(--color-border);
        background: var(--color-canvas-subtle);
        color: var(--color-text-main);
        text-decoration: none;
        font-size: 13px;
        font-weight: 500;
        transition: border-color 0.14s ease, background 0.14s ease;

        .modules-grid-icon {
          width: 30px;
          height: 30px;
          border-radius: var(--radius-sm);
          background: var(--color-bg-card);
          border: 1px solid var(--color-border);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          color: var(--color-text-secondary);

          .nav-icon {
            width: 17px;
            height: 17px;
          }
        }

        .modules-grid-label {
          flex: 1;
          min-width: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        &:hover {
          background: var(--color-bg-card);
          border-color: var(--color-primary);

          .modules-grid-icon {
            color: var(--color-primary);
            border-color: var(--color-primary);
          }
        }

        &.active {
          background: var(--color-bg-card);
          border-color: var(--color-primary);
          box-shadow: 0 0 0 1px var(--color-primary);
          color: var(--color-primary);
          font-weight: 600;

          .modules-grid-icon {
            background: var(--color-accent-subtle);
            color: var(--color-primary);
            border-color: var(--color-primary);
          }
        }
      }

      @keyframes slideIn {
        from {
          transform: translateX(-100%);
        }
        to {
          transform: translateX(0);
        }
      }
    `
  ]
})
export class ShellComponent implements OnInit {
  readonly themeService = inject(ThemeService);
  readonly authService = inject(AuthService);
  readonly roleRightsService = inject(RoleRightsService);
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
        moduleKey: item.moduleKey,
        requiresAuth: item.requiresAuth,
        action: () => this.router.navigate([item.route])
      }))
    ),
    {
      id: 'nav-mode-menu',
      title: 'Navigation: Switch to Top Menu & Modules Grid (Local)',
      category: 'Sidebar Layout',
      action: () => this.themeService.setNavigationMode('menu')
    },
    {
      id: 'nav-mode-sidebar',
      title: 'Navigation: Switch to Sidebar Mode (Local)',
      category: 'Sidebar Layout',
      action: () => this.themeService.setNavigationMode('sidebar')
    },
    {
      id: 'theme-linear-contrast',
      title: 'Theme: Linear Obsidian & Alabaster (Combination)',
      category: 'Theme',
      action: () => this.themeService.setTheme('linear-contrast')
    },
    {
      id: 'theme-slate-executive',
      title: 'Theme: Executive Navy & Pure Snow (Combination)',
      category: 'Theme',
      action: () => this.themeService.setTheme('slate-executive')
    },
    {
      id: 'theme-emerald-prestige',
      title: 'Theme: Heritage Emerald & Sand Gold (Combination)',
      category: 'Theme',
      action: () => this.themeService.setTheme('emerald-prestige')
    },
    {
      id: 'theme-royal-plum-ivory',
      title: 'Theme: Bordeaux Wine & Champagne Ivory (Combination)',
      category: 'Theme',
      action: () => this.themeService.setTheme('royal-plum-ivory')
    },
    {
      id: 'theme-monochrome-studio',
      title: 'Theme: Pitch Black & Studio Paper (Combination)',
      category: 'Theme',
      action: () => this.themeService.setTheme('monochrome-studio')
    },
    {
      id: 'theme-stripe-pure',
      title: 'Theme: Stripe Precision Light (Light)',
      category: 'Theme',
      action: () => this.themeService.setTheme('stripe-pure')
    },
    {
      id: 'theme-apple-snow',
      title: 'Theme: Apple Cupertino Clean (Light)',
      category: 'Theme',
      action: () => this.themeService.setTheme('apple-snow')
    },
    {
      id: 'theme-nordic-frost-light',
      title: 'Theme: Nordic Arctic Light (Light)',
      category: 'Theme',
      action: () => this.themeService.setTheme('nordic-frost-light')
    },
    {
      id: 'theme-parchment-cashmere',
      title: 'Theme: Warm Cashmere & Paper (Light)',
      category: 'Theme',
      action: () => this.themeService.setTheme('parchment-cashmere')
    },
    {
      id: 'theme-obsidian-pitch',
      title: 'Theme: Obsidian True Black OLED (Dark)',
      category: 'Theme',
      action: () => this.themeService.setTheme('obsidian-pitch')
    },
    {
      id: 'theme-linear-dark',
      title: 'Theme: Linear Deep Slate (Dark)',
      category: 'Theme',
      action: () => this.themeService.setTheme('linear-dark')
    },
    {
      id: 'theme-midnight-abyss',
      title: 'Theme: Midnight Oceanic Abyss (Dark)',
      category: 'Theme',
      action: () => this.themeService.setTheme('midnight-abyss')
    },
    {
      id: 'theme-matrix-terminal',
      title: 'Theme: Cyber Terminal Matrix (Dark)',
      category: 'Theme',
      action: () => this.themeService.setTheme('matrix-terminal')
    },
    {
      id: 'theme-cyberpunk-neon',
      title: 'Theme: Cyberpunk Synthwave (Colorful)',
      category: 'Theme',
      action: () => this.themeService.setTheme('cyberpunk-neon')
    },
    {
      id: 'theme-aurora-borealis',
      title: 'Theme: Aurora Borealis Teal & Indigo (Colorful)',
      category: 'Theme',
      action: () => this.themeService.setTheme('aurora-borealis')
    },
    {
      id: 'theme-sunset-amber',
      title: 'Theme: Sunset Terracotta & Bronze (Colorful)',
      category: 'Theme',
      action: () => this.themeService.setTheme('sunset-amber')
    },
    {
      id: 'icon-linear',
      title: 'Icon Pack: Linear Precision Stroke',
      category: 'Icon Pack',
      action: () => this.themeService.setIconStyle('linear')
    },
    {
      id: 'icon-filled',
      title: 'Icon Pack: Solid Geometric Silhouette',
      category: 'Icon Pack',
      action: () => this.themeService.setIconStyle('filled')
    },
    {
      id: 'icon-duotone',
      title: 'Icon Pack: Modern Duotone Depth',
      category: 'Icon Pack',
      action: () => this.themeService.setIconStyle('duotone')
    },
    {
      id: 'icon-monoline',
      title: 'Icon Pack: Minimal Monoline Hairline',
      category: 'Icon Pack',
      action: () => this.themeService.setIconStyle('monoline')
    },
    {
      id: 'sidebar-left',
      title: 'Sidebar: Move to Left (Default)',
      category: 'Sidebar Layout',
      action: () => this.themeService.setSidebarPosition('left')
    },
    {
      id: 'sidebar-right',
      title: 'Sidebar: Move to Right',
      category: 'Sidebar Layout',
      action: () => this.themeService.setSidebarPosition('right')
    },
    {
      id: 'sidebar-top',
      title: 'Sidebar: Move to Top Navigation Bar',
      category: 'Sidebar Layout',
      action: () => this.themeService.setSidebarPosition('top')
    },
    {
      id: 'sidebar-collapsed',
      title: 'Sidebar: Compact Mini-Bar Mode',
      category: 'Sidebar Layout',
      action: () => this.themeService.setSidebarPosition('collapsed')
    },
    {
      id: 'privacy-toggle',
      title: 'Toggle Financial Privacy Eye (Mask Amounts)',
      category: 'Settings',
      action: () => this.themeService.togglePrivacy()
    },
    {
      id: 'density-toggle',
      title: 'Toggle Compact Data Density',
      category: 'Settings',
      action: () => this.themeService.toggleDensity()
    }
  ];

  constructor() {
    this.filteredCommands = [...this.allCommands];
  }

  ngOnInit(): void {
    this.roleRightsService.loadMyRights().subscribe({
      error: () => {}
    });
    if (this.authService.isAuthenticated()) {
      this.settingsService.getIncomePrivacy().subscribe({
        next: (res) => this.themeService.setIncomeBlurMode(!!res.hideIncomeAmounts),
        error: () => {}
      });
    }
    this.loadCategoriesForQuickAdd();

    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe((event: any) => {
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
    // If active element is an input, textarea, or select, don't trigger navigation
    const target = event.target as HTMLElement | null;
    const isEditing = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);

    // Ctrl+K or Cmd+K
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.themeService.toggleCommandPalette();
      return;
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
