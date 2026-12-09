export type NavIconType =
  | 'dashboard'
  | 'analytics'
  | 'transaction-kpi'
  | 'transactions'
  | 'business'
  | 'loans'
  | 'khata'
  | 'goals'
  | 'investments'
  | 'tradedesk'
  | 'myassistant'
  | 'marketai'
  | 'epfo'
  | 'reports'
  | 'datatransfer'
  | 'recyclebin'
  | 'settings'
  | 'profile';

export interface NavItemConfig {
  id: string;
  route: string;
  label: string;
  shortLabel?: string;
  breadcrumbCategory: string;
  iconType: NavIconType;
  moduleKey?: string;
  requiresAuth?: boolean;
  badge?: string;
  badgeVariant?: 'khata' | 'ai' | 'ai-glow';
  hasRecycleCount?: boolean;
  showInSidebar?: boolean;
}

export interface NavSectionConfig {
  id: string;
  title: string;
  menuLabel: string;
  items: NavItemConfig[];
}

export const NAV_SECTIONS: NavSectionConfig[] = [
  {
    id: 'overview',
    title: 'OVERVIEW',
    menuLabel: 'Overview',
    items: [
      {
        id: 'dashboard',
        route: '/dashboard',
        label: 'Dashboard',
        breadcrumbCategory: 'Overview',
        iconType: 'dashboard',
        moduleKey: 'Dashboard'
      },
      {
        id: 'analytics',
        route: '/analytics',
        label: 'KPI Analytics',
        shortLabel: 'Analytics',
        breadcrumbCategory: 'Overview',
        iconType: 'analytics',
        moduleKey: 'Analytics'
      }
    ]
  },
  {
    id: 'finance',
    title: 'FINANCE & LEDGERS',
    menuLabel: 'Finance & Ledgers',
    items: [
      {
        id: 'transactions',
        route: '/transactions',
        label: 'Transactions',
        breadcrumbCategory: 'Ledgers & Cash',
        iconType: 'transactions',
        moduleKey: 'Transactions'
      },
      {
        id: 'transaction-kpi',
        route: '/transaction-kpi',
        label: 'Transaction KPI',
        shortLabel: 'Txn KPI',
        breadcrumbCategory: 'Ledgers & Cash',
        iconType: 'transaction-kpi',
        moduleKey: 'TransactionKpi'
      },
      {
        id: 'business',
        route: '/business',
        label: 'Business Books',
        shortLabel: 'Business',
        breadcrumbCategory: 'Ledgers & Cash',
        iconType: 'business',
        moduleKey: 'Business'
      },
      {
        id: 'loans',
        route: '/loans',
        label: 'Loans & Debts',
        shortLabel: 'Loans',
        breadcrumbCategory: 'Ledgers & Cash',
        iconType: 'loans',
        moduleKey: 'Loans'
      },
      {
        id: 'khata',
        route: '/khata',
        label: 'Local Khata',
        shortLabel: 'Khata',
        breadcrumbCategory: 'Ledgers & Cash',
        iconType: 'khata',
        badge: 'कच्चा',
        badgeVariant: 'khata'
      }
    ]
  },
  {
    id: 'wealth',
    title: 'WEALTH & MARKETS',
    menuLabel: 'Wealth & Markets',
    items: [
      {
        id: 'goals',
        route: '/goals',
        label: 'Dreams & Goals',
        shortLabel: 'Goals',
        breadcrumbCategory: 'Wealth & Markets',
        iconType: 'goals',
        moduleKey: 'Goals'
      },
      {
        id: 'investments',
        route: '/investments',
        label: 'Investments',
        breadcrumbCategory: 'Wealth & Markets',
        iconType: 'investments',
        moduleKey: 'Investments'
      },
      {
        id: 'tradedesk',
        route: '/trade-desk',
        label: 'Trade & IPO Desk',
        shortLabel: 'Trade & IPO',
        breadcrumbCategory: 'Wealth & Markets',
        iconType: 'tradedesk',
        moduleKey: 'TradeDesk'
      }
    ]
  },
  {
    id: 'intelligence',
    title: 'AI INTELLIGENCE',
    menuLabel: 'Intelligence',
    items: [
      {
        id: 'myassistant',
        route: '/my-assistant',
        label: 'My Assistant',
        breadcrumbCategory: 'AI Intelligence',
        iconType: 'myassistant',
        moduleKey: 'MyAssistant',
        badge: 'BOT',
        badgeVariant: 'ai-glow'
      },
      {
        id: 'marketai',
        route: '/market-ai',
        label: 'AI Stocks & Hub',
        shortLabel: 'AI Stocks',
        breadcrumbCategory: 'AI Intelligence',
        iconType: 'marketai',
        moduleKey: 'MarketAi',
        badge: 'AI',
        badgeVariant: 'ai'
      }
    ]
  },
  {
    id: 'system',
    title: 'SYSTEM & TOOLS',
    menuLabel: 'System & Tools',
    items: [
      {
        id: 'epfo',
        route: '/epfo',
        label: 'EPFO Passbook',
        shortLabel: 'EPFO',
        breadcrumbCategory: 'System & Tools',
        iconType: 'epfo',
        moduleKey: 'Epfo'
      },
      {
        id: 'reports',
        route: '/reports',
        label: 'Reports',
        breadcrumbCategory: 'System & Tools',
        iconType: 'reports',
        moduleKey: 'Reports'
      },
      {
        id: 'datatransfer',
        route: '/data-transfer',
        label: 'Data Transfer',
        breadcrumbCategory: 'System & Tools',
        iconType: 'datatransfer',
        moduleKey: 'DataTransfer'
      },
      {
        id: 'recyclebin',
        route: '/recycle-bin',
        label: 'Recycle Bin',
        breadcrumbCategory: 'System & Tools',
        iconType: 'recyclebin',
        moduleKey: 'RecycleBin',
        hasRecycleCount: true
      },
      {
        id: 'settings',
        route: '/settings',
        label: 'Settings',
        breadcrumbCategory: 'System & Tools',
        iconType: 'settings',
        moduleKey: 'Settings'
      },
      {
        id: 'profile',
        route: '/profile',
        label: 'My Profile',
        shortLabel: 'Profile',
        breadcrumbCategory: 'User Account',
        iconType: 'profile',
        requiresAuth: true,
        showInSidebar: false
      }
    ]
  }
];
