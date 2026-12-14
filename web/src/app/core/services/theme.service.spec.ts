import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';
import { NAV_SECTIONS } from '../../layout/shell/navigation.config';

describe('ThemeService (Navigation Mode & Local Persistence)', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-nav-mode');
    document.documentElement.removeAttribute('data-menu-style');
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should default to sidebar mode and bar menu style when storage is empty', () => {
    const service = TestBed.inject(ThemeService);
    TestBed.flushEffects();

    expect(service.navigationMode()).toBe('sidebar');
    expect(service.menuStyle()).toBe('bar');
    expect(document.documentElement.getAttribute('data-nav-mode')).toBe('sidebar');
    expect(document.documentElement.getAttribute('data-menu-style')).toBe('bar');
    expect(localStorage.getItem('hisaab_nav_mode')).toBe('sidebar');
    expect(localStorage.getItem('hisaab_menu_style')).toBe('bar');
  });

  it('should restore menu mode and grid-strip style from localStorage', () => {
    localStorage.setItem('hisaab_nav_mode', 'menu');
    localStorage.setItem('hisaab_menu_style', 'grid-strip');

    const service = TestBed.inject(ThemeService);
    TestBed.flushEffects();

    expect(service.navigationMode()).toBe('menu');
    expect(service.menuStyle()).toBe('grid-strip');
    expect(document.documentElement.getAttribute('data-nav-mode')).toBe('menu');
    expect(document.documentElement.getAttribute('data-menu-style')).toBe('grid-strip');
  });

  it('should switch navigation mode and menu style locally and persist in localStorage', () => {
    const service = TestBed.inject(ThemeService);

    service.setNavigationMode('menu');
    service.setMenuStyle('grid-strip');
    TestBed.flushEffects();

    expect(service.navigationMode()).toBe('menu');
    expect(service.menuStyle()).toBe('grid-strip');
    expect(localStorage.getItem('hisaab_nav_mode')).toBe('menu');
    expect(localStorage.getItem('hisaab_menu_style')).toBe('grid-strip');

    service.toggleNavigationMode();
    TestBed.flushEffects();
    expect(service.navigationMode()).toBe('sidebar');
    expect(localStorage.getItem('hisaab_nav_mode')).toBe('sidebar');
  });

  it('should include all 17 project module routes in NAV_SECTIONS with icons', () => {
    const allItems = NAV_SECTIONS.flatMap(s => s.items);
    const routes = allItems.map(i => i.route);

    const expectedRoutes = [
      '/dashboard',
      '/analytics',
      '/transactions',
      '/transaction-kpi',
      '/business',
      '/loans',
      '/khata',
      '/goals',
      '/investments',
      '/trade-desk',
      '/my-assistant',
      '/market-ai',
      '/epfo',
      '/reports',
      '/data-transfer',
      '/recycle-bin',
      '/settings',
      '/profile'
    ];

    expect(allItems.length).toBe(18);
    for (const expected of expectedRoutes) {
      expect(routes).toContain(expected);
    }
    for (const item of allItems) {
      expect(item.iconType).toBeTruthy();
      expect(item.label).toBeTruthy();
    }
  });

  it('should persist and apply strict salary/income blur flag', () => {
    document.documentElement.removeAttribute('data-income-blur');
    const service = TestBed.inject(ThemeService);
    TestBed.flushEffects();

    expect(service.incomeBlurMode()).toBe(false);
    expect(document.documentElement.getAttribute('data-income-blur')).toBe('visible');

    service.setIncomeBlurMode(true);
    TestBed.flushEffects();

    expect(service.incomeBlurMode()).toBe(true);
    expect(document.documentElement.getAttribute('data-income-blur')).toBe('masked');
    expect(localStorage.getItem('hisaab_income_blur')).toBe('true');

    service.toggleIncomeBlur();
    TestBed.flushEffects();

    expect(service.incomeBlurMode()).toBe(false);
    expect(document.documentElement.getAttribute('data-income-blur')).toBe('visible');
    expect(localStorage.getItem('hisaab_income_blur')).toBe('false');
  });

  it('should default to enterprise font family and persist font switching', () => {
    document.documentElement.removeAttribute('data-font');
    const service = TestBed.inject(ThemeService);
    TestBed.flushEffects();

    expect(service.fontFamily()).toBe('enterprise');
    expect(document.documentElement.getAttribute('data-font')).toBe('enterprise');

    service.setFontFamily('inter');
    TestBed.flushEffects();
    expect(service.fontFamily()).toBe('inter');
    expect(document.documentElement.getAttribute('data-font')).toBe('inter');
    expect(localStorage.getItem('hisaab_font')).toBe('inter');
  });

  it('should format INR currency using shared helper', () => {
    const service = TestBed.inject(ThemeService);
    expect(service.formatCurrency(125000)).toBe('₹1,25,000.00');
    expect(service.formatCurrency(-4500)).toBe('-₹4,500.00');
    expect(service.formatCurrency(2500, false)).toBe('2,500.00');
  });

  it('should expose 24 themes including flagship additions and 5 icon styles with prism default', () => {
    document.documentElement.removeAttribute('data-icons');
    document.documentElement.removeAttribute('data-shell-style');
    document.documentElement.removeAttribute('data-topbar-style');
    const service = TestBed.inject(ThemeService);
    TestBed.flushEffects();

    expect(service.availableThemes.length).toBe(24);
    expect(service.availableIconStyles.length).toBe(5);
    expect(service.availableShellStyles.length).toBe(4);
    expect(service.availableTopbarStyles.length).toBe(3);
    expect(service.iconStyle()).toBe('prism');
    expect(service.shellStyle()).toBe('freshdesk');
    expect(service.topbarStyle()).toBe('spotlight');
    expect(document.documentElement.getAttribute('data-icons')).toBe('prism');

    service.setTheme('raycast-midnight');
    TestBed.flushEffects();
    expect(service.isDarkMode()).toBe(true);
    expect(service.activeTheme().id).toBe('raycast-midnight');

    service.setTheme('midnight-sapphire-ai');
    TestBed.flushEffects();
    expect(service.isDarkMode()).toBe(true);

    service.setTheme('velvet-crimson-noir');
    TestBed.flushEffects();
    expect(service.isDarkMode()).toBe(true);

    service.setTheme('freshdesk-coral');
    TestBed.flushEffects();
    expect(service.isDarkMode()).toBe(false);

    service.setTheme('ai-crystal-light');
    TestBed.flushEffects();
    expect(service.isDarkMode()).toBe(false);
    expect(service.activeTheme().id).toBe('ai-crystal-light');

    service.setShellStyle('floating-dock');
    service.setTopbarStyle('telemetry');
    TestBed.flushEffects();
    expect(document.documentElement.getAttribute('data-shell-style')).toBe('floating-dock');
    expect(document.documentElement.getAttribute('data-topbar-style')).toBe('telemetry');
    expect(localStorage.getItem('hisaab_shell_style')).toBe('floating-dock');
    expect(localStorage.getItem('hisaab_topbar_style')).toBe('telemetry');

    service.resetStudioDefaults();
    TestBed.flushEffects();
    expect(service.currentTheme()).toBe('linear-contrast');
    expect(service.iconStyle()).toBe('prism');
    expect(service.fontFamily()).toBe('enterprise');
    expect(service.shellStyle()).toBe('freshdesk');
    expect(service.topbarStyle()).toBe('spotlight');
  });
});
