import { Injectable, signal, computed, effect } from '@angular/core';

export type ThemeName =
  // Calm Civic Precision (New Global Design System Standard)
  | 'calm-civic'
  | 'calm-civic-dark'
  // Combination (Dual-Tone Sidebar + Topbar + Screen Canvas)
  | 'linear-contrast'
  | 'slate-executive'
  | 'emerald-prestige'
  | 'royal-plum-ivory'
  | 'monochrome-studio'
  | 'freshdesk-coral'
  | 'vercel-geist-duo'
  // Light Themes (Clean & Precision)
  | 'ai-crystal-light'
  | 'stripe-pure'
  | 'apple-snow'
  | 'nordic-frost-light'
  | 'parchment-cashmere'
  | 'apple-aurora-light'
  | 'sage-botanical'
  // Dark Themes (High-Contrast & OLED)
  | 'raycast-midnight'
  | 'obsidian-pitch'
  | 'linear-dark'
  | 'midnight-abyss'
  | 'matrix-terminal'
  | 'midnight-sapphire-ai'
  // Colorful Themes (Vibrant & Neon)
  | 'cyberpunk-neon'
  | 'aurora-borealis'
  | 'sunset-amber'
  | 'velvet-crimson-noir';
export type IconStyle = 'prism' | 'linear' | 'filled' | 'duotone' | 'monoline';
export type NavigationMode = 'sidebar' | 'menu';
export type MenuStyle = 'bar' | 'grid-strip';
export type SidebarPosition = 'left' | 'right' | 'top' | 'collapsed';
export type ShellChromeStyle = 'freshdesk' | 'floating-dock' | 'mac-capsule' | 'split-island';
export type TopbarVariant = 'spotlight' | 'zen-minimal' | 'telemetry';
export type DensityMode = 'comfortable' | 'compact';
export type DisplayCurrency = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED';
export type FontFamily = 'civic' | 'enterprise' | 'inter' | 'jakarta' | 'system';
export type RadiusPreset = 'sharp' | 'modern' | 'rounded' | 'pill';

export interface ThemeDefinition {
  id: ThemeName;
  name: string;
  category: 'light' | 'dark' | 'combination' | 'colorful';
  description: string;
  previewColors: string[];
}

export interface IconStyleOption {
  id: IconStyle;
  name: string;
  description: string;
  badge: string;
}

export interface SidebarOption {
  id: SidebarPosition;
  name: string;
  description: string;
  badge: string;
}

export interface ShellChromeOption {
  id: ShellChromeStyle;
  name: string;
  description: string;
  badge: string;
}

export interface TopbarVariantOption {
  id: TopbarVariant;
  name: string;
  description: string;
  badge: string;
}

export interface NavigationModeOption {
  id: NavigationMode;
  name: string;
  description: string;
  badge: string;
}

export interface MenuStyleOption {
  id: MenuStyle;
  name: string;
  description: string;
  badge: string;
}

export interface CurrencyOption {
  code: DisplayCurrency;
  symbol: string;
  name: string;
  rateToInr: number; // e.g. 1 INR = 0.0116 USD
}

export interface FontOption {
  id: FontFamily;
  name: string;
  description: string;
  sample: string;
}

export interface RadiusOption {
  id: RadiusPreset;
  name: string;
  description: string;
  samplePx: string;
}

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  // Theme state (Default: Calm Civic Precision)
  readonly currentTheme = signal<ThemeName>('calm-civic');

  // Backwards-compatible isDarkMode computed signal (covers dark & colorful dark palettes)
  readonly isDarkMode = computed(() => {
    const t = this.currentTheme();
    return (
      t === 'calm-civic-dark' ||
      t === 'raycast-midnight' ||
      t === 'obsidian-pitch' ||
      t === 'linear-dark' ||
      t === 'midnight-abyss' ||
      t === 'matrix-terminal' ||
      t === 'midnight-sapphire-ai' ||
      t === 'cyberpunk-neon' ||
      t === 'aurora-borealis' ||
      t === 'sunset-amber' ||
      t === 'velvet-crimson-noir'
    );
  });

  readonly activeTheme = computed<ThemeDefinition>(() =>
    this.availableThemes.find(t => t.id === this.currentTheme()) ?? this.availableThemes[0]
  );

  // Professional SVG Icon style state (AI Glass Prism, Linear, Filled, Duotone, Monoline)
  readonly iconStyle = signal<IconStyle>('prism');

  // Navigation mode (Sidebar vs Menu) & Menu layout style (Local-only in localStorage)
  readonly navigationMode = signal<NavigationMode>('sidebar');
  readonly menuStyle = signal<MenuStyle>('bar');

  // Sidebar position & unique Shell/Topbar frame styles
  readonly sidebarPosition = signal<SidebarPosition>('left');
  readonly shellStyle = signal<ShellChromeStyle>('freshdesk');
  readonly topbarStyle = signal<TopbarVariant>('spotlight');

  // Data density state (Default: Compact picture-perfect enterprise layout)
  readonly density = signal<DensityMode>('compact');

  // Privacy Eye mode state (Mask amounts in public)
  readonly privacyMode = signal<boolean>(false);

  // Strict Salary & Income Blur mode state (Hide income/salary amounts until turned OFF in Settings)
  readonly incomeBlurMode = signal<boolean>(false);

  // Sound effects / haptic feedback
  readonly soundEffects = signal<boolean>(false);

  // Multi-currency display preference
  readonly displayCurrency = signal<DisplayCurrency>('INR');

  // Typography and Corner Radius Presets
  readonly fontFamily = signal<FontFamily>('civic');
  readonly radiusPreset = signal<RadiusPreset>('modern');

  // Modal dialog states
  readonly isCommandPaletteOpen = signal<boolean>(false);
  readonly isCustomizerOpen = signal<boolean>(false);
  readonly isShortcutsOpen = signal<boolean>(false);
  readonly isQuickAddOpen = signal<boolean>(false);

  // Audio Context (Lazy initialized on first user interaction)
  private audioCtx: AudioContext | null = null;

  readonly availableCurrencies: CurrencyOption[] = [
    { code: 'INR', symbol: '₹', name: 'Indian Rupee (Base)', rateToInr: 1.0 },
    { code: 'USD', symbol: '$', name: 'US Dollar', rateToInr: 0.0116 },
    { code: 'EUR', symbol: '€', name: 'Euro', rateToInr: 0.0108 },
    { code: 'GBP', symbol: '£', name: 'British Pound', rateToInr: 0.0092 },
    { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', rateToInr: 0.0425 }
  ];

  readonly availableThemes: ThemeDefinition[] = [
    // 0. CALM CIVIC PRECISION (Default Design System Standard)
    {
      id: 'calm-civic',
      name: 'Calm Civic Light (Default)',
      category: 'light',
      description: 'Clean civic precision: Space Grotesk & DM Sans, #FAFBFC canvas, pure white surfaces, and Ocean Blue (#3B82F6) accents',
      previewColors: ['#FAFBFC', '#FFFFFF', '#3B82F6', '#22C55E']
    },
    {
      id: 'calm-civic-dark',
      name: 'Calm Civic Dark',
      category: 'dark',
      description: 'Slate midnight precision: #0F172A canvas, #1E293B surfaces, #0B1120 sidebar, and crisp #3B82F6 accents',
      previewColors: ['#0F172A', '#1E293B', '#3B82F6', '#22C55E']
    },

    // 1. COMBINATION THEMES (Signature Dual-Tone: Rich Sidebar & Topbar + Crisp Light Canvas)
    {
      id: 'linear-contrast',
      name: 'Linear Obsidian & Alabaster',
      category: 'combination',
      description: 'Silicon Valley flagship dual-tone: Obsidian charcoal sidebar & header with crisp alabaster canvas and electric violet-indigo accents',
      previewColors: ['#0f1117', '#f4f6f8', '#5e6ad2', '#16a34a']
    },
    {
      id: 'slate-executive',
      name: 'Executive Navy & Pure Snow',
      category: 'combination',
      description: 'Institutional Wall Street dual-tone: deep midnight marine navy sidebar & header with pure snow canvas and cobalt blue accents',
      previewColors: ['#0c1427', '#f0f4f8', '#2563eb', '#059669']
    },
    {
      id: 'emerald-prestige',
      name: 'Heritage Emerald & Sand Gold',
      category: 'combination',
      description: 'Wealth heritage dual-tone: deep alpine forest emerald sidebar & header with warm sand canvas and gold leaf trim',
      previewColors: ['#07261d', '#f5f3ec', '#d4af37', '#059669']
    },
    {
      id: 'royal-plum-ivory',
      name: 'Bordeaux Wine & Champagne Ivory',
      category: 'combination',
      description: 'Ultra-luxury private banking dual-tone: deep imperial Bordeaux wine sidebar & header with warm ivory silk canvas and champagne gold trim',
      previewColors: ['#240c1a', '#faf5ee', '#e5c158', '#991b1b']
    },
    {
      id: 'monochrome-studio',
      name: 'Pitch Black & Studio Paper',
      category: 'combination',
      description: 'High-fashion editorial dual-tone: stark jet-black sidebar & header with neutral studio paper canvas and carbon accents',
      previewColors: ['#09090b', '#f4f4f5', '#18181b', '#16a34a']
    },
    {
      id: 'freshdesk-coral',
      name: 'Freshdesk Blush & Optic White',
      category: 'combination',
      description: 'Signature Freshdesk-inspired warm rose-blush chrome frame cradling an optic white inner workspace with deep burgundy accents',
      previewColors: ['#f9eef0', '#ffffff', '#9f1239', '#16a34a']
    },
    {
      id: 'vercel-geist-duo',
      name: 'Vercel Carbon & Alabaster',
      category: 'combination',
      description: 'Razor-sharp developer fintech dual-tone: true carbon-ink frame, optic white paper canvas, and electric azure telemetry',
      previewColors: ['#0a0a0c', '#fafafa', '#0070f3', '#10b981']
    },

    // 2. PRISTINE LIGHT THEMES (World Standard Clean UI)
    {
      id: 'ai-crystal-light',
      name: 'Gemini AI Crystal Light',
      category: 'light',
      description: 'Google Gemini & Workspace neural daylight: cool atmospheric ice canvas, luminous pure cards, and cobalt-iris gradients',
      previewColors: ['#f8fafe', '#ffffff', '#1a73e8', '#7c3aed']
    },
    {
      id: 'stripe-pure',
      name: 'Stripe Precision Light',
      category: 'light',
      description: 'The world benchmark for fintech dashboards: pure optic white canvas, crisp slate borders, and iconic Stripe Iris accents',
      previewColors: ['#ffffff', '#f6f9fc', '#635bff', '#00d084']
    },
    {
      id: 'apple-snow',
      name: 'Apple Cupertino Clean',
      category: 'light',
      description: 'Modern macOS / iOS clean aesthetic: seamless pure white canvas, soft neutral surfaces, and Cupertino system blue',
      previewColors: ['#ffffff', '#f5f5f7', '#0071e3', '#34c759']
    },
    {
      id: 'nordic-frost-light',
      name: 'Nordic Arctic Light',
      category: 'light',
      description: 'Crisp Scandinavian minimalism: glacial snow canvas, cool steel borders, and electric arctic cyan accents',
      previewColors: ['#ffffff', '#edf2f7', '#0284c7', '#0d9488']
    },
    {
      id: 'parchment-cashmere',
      name: 'Warm Cashmere & Paper',
      category: 'light',
      description: 'Warm editorial financial parchment: restful warm linen paper, rich espresso typography, and warm amber bronze trim',
      previewColors: ['#fdfbf7', '#f6f1e7', '#b45309', '#15803d']
    },
    {
      id: 'apple-aurora-light',
      name: 'Apple Liquid Aurora Light',
      category: 'light',
      description: 'Refined opal daylight chrome: translucent frosted sky slate, optic white cards, radiant iris-indigo and cyan aurora accents',
      previewColors: ['#eef3fb', '#ffffff', '#4f46e5', '#0ea5e9']
    },
    {
      id: 'sage-botanical',
      name: 'Fresh Mint & Sage Editorial',
      category: 'light',
      description: 'Calm botanical wealth studio: soft sage leaf chrome frame, pure daylight paper cards, and rich jade emerald accents',
      previewColors: ['#ebf5f0', '#ffffff', '#047857', '#d97706']
    },

    // 3. ELITE DARK THEMES (OLED Pitch, Deep Slate & High-Contrast)
    {
      id: 'raycast-midnight',
      name: 'Raycast AI Obsidian Glass',
      category: 'dark',
      description: 'Next-gen AI command dark mode: smoked carbon glass surfaces, hairline prism highlights, and electric cyan-violet signals',
      previewColors: ['#090a0f', '#121521', '#38bdf8', '#a855f7']
    },
    {
      id: 'obsidian-pitch',
      name: 'Obsidian True Black (OLED)',
      category: 'dark',
      description: 'True OLED pitch black: pure black backdrop, floating obsidian cards, razor-sharp hairline borders, and emerald indicators',
      previewColors: ['#000000', '#0c0c0e', '#10b981', '#60a5fa']
    },
    {
      id: 'linear-dark',
      name: 'Linear Deep Slate',
      category: 'dark',
      description: 'Linear-inspired high-contrast dark mode: deep charcoal canvas, sleek graphite cards, and luminous violet glow',
      previewColors: ['#0f1013', '#16181d', '#5e6ad2', '#22c55e']
    },
    {
      id: 'midnight-abyss',
      name: 'Midnight Oceanic Abyss',
      category: 'dark',
      description: 'Deep oceanic abyss: rich twilight navy canvas, elevated sapphire cards, and glowing ice-blue accents',
      previewColors: ['#070c18', '#0e172b', '#38bdf8', '#34d399']
    },
    {
      id: 'matrix-terminal',
      name: 'Cyber Terminal Matrix',
      category: 'dark',
      description: 'High-velocity financial command terminal: dark graphite backdrop with phosphor emerald accents and crisp telemetry',
      previewColors: ['#0a0f0b', '#111b14', '#00f076', '#00e5ff']
    },
    {
      id: 'midnight-sapphire-ai',
      name: 'Gemini Cobalt Obsidian Dark',
      category: 'dark',
      description: 'Executive night intelligence: deep space indigo chrome, frosted navy surfaces, luminous sapphire cyan and neon mint highlights',
      previewColors: ['#0a0f1f', '#111a2e', '#38bdf8', '#34d399']
    },

    // 4. VIBRANT & COLORFUL THEMES (Aesthetic Gradients & Neon Glow)
    {
      id: 'cyberpunk-neon',
      name: 'Cyberpunk Synthwave',
      category: 'colorful',
      description: 'Electric futuristic dusk: deep neon violet-slate canvas with vivid electric cyan and hot magenta/fuchsia highlights',
      previewColors: ['#0d0a1c', '#15102a', '#00f5d4', '#f72585']
    },
    {
      id: 'aurora-borealis',
      name: 'Aurora Borealis Teal & Indigo',
      category: 'colorful',
      description: 'Celestial northern lights: deep celestial indigo-teal canvas with glowing mint cyan and violet-blue accents',
      previewColors: ['#07151e', '#0d2433', '#06d6a0', '#818cf8']
    },
    {
      id: 'sunset-amber',
      name: 'Sunset Terracotta & Bronze',
      category: 'colorful',
      description: 'Warm twilight ember: rich deep espresso/terracotta canvas with burning sunset amber and warm golden brass highlights',
      previewColors: ['#19110d', '#231712', '#f97316', '#fbbf24']
    },
    {
      id: 'velvet-crimson-noir',
      name: 'Luxury Noir & Rose Gold',
      category: 'colorful',
      description: 'Private wealth evening atelier: velvety obsidian plum chrome, rich charcoal cards, rose-gold brass and ruby crimson signals',
      previewColors: ['#120d11', '#1b1319', '#f59e0b', '#f43f5e']
    }
  ];

  readonly availableFonts: FontOption[] = [
    {
      id: 'civic',
      name: 'Calm Civic (Space Grotesk + DM Sans)',
      description: 'Default design system pairing: Space Grotesk headings with DM Sans body & tabular numerals',
      sample: '₹1,45,280.00 — Hisaab Financial'
    },
    {
      id: 'enterprise',
      name: 'Enterprise Hybrid (Google + Microsoft)',
      description: 'Inter + Roboto / Segoe UI stack modeled on Google Workspace & Microsoft 365',
      sample: '₹1,45,280.00 — Hisaab Financial'
    },
    {
      id: 'inter',
      name: 'Inter Display (Google / Fintech)',
      description: 'World standard computer font designed specifically for high-clarity user interfaces',
      sample: '₹1,45,280.00 — Hisaab Financial'
    },
    {
      id: 'jakarta',
      name: 'Plus Jakarta Sans',
      description: 'Clean, modern geometric sans-serif built for fintech dashboards',
      sample: '₹1,45,280.00 — Hisaab Financial'
    },
    {
      id: 'system',
      name: 'Microsoft Fluent / Native System UI',
      description: 'Zero-latency native OS stack (Segoe UI Variable on Windows, San Francisco on macOS)',
      sample: '₹1,45,280.00 — Hisaab Financial'
    }
  ];

  readonly availableRadii: RadiusOption[] = [
    {
      id: 'sharp',
      name: 'Sharp Enterprise',
      description: '4px compact corners — financial terminal style',
      samplePx: '4px'
    },
    {
      id: 'modern',
      name: 'Modern Precision',
      description: '8px balanced corners — GitHub & Stripe standard',
      samplePx: '8px'
    },
    {
      id: 'rounded',
      name: 'Smooth Rounded',
      description: '14px soft contours — Linear & Apple design',
      samplePx: '14px'
    },
    {
      id: 'pill',
      name: 'Pill / Bubble',
      description: '22px organic capsules — Material 3 standard',
      samplePx: '22px'
    }
  ];

  readonly availableIconStyles: IconStyleOption[] = [
    {
      id: 'prism',
      name: 'AI Glass Prism',
      description: 'Luminance squircle tiles with semantic category tinting & neural depth',
      badge: 'AI PRISM'
    },
    {
      id: 'linear',
      name: 'Linear Precision Stroke',
      description: '1.75px crisp modern outline vectors (Linear / Stripe fintech standard)',
      badge: 'OUTLINE'
    },
    {
      id: 'filled',
      name: 'Solid Silhouette',
      description: 'High-contrast solid geometric shapes (GitHub / Vercel style)',
      badge: 'SOLID'
    },
    {
      id: 'duotone',
      name: 'Modern Duotone Depth',
      description: 'Two-tone layered vectors with soft translucent depth accents',
      badge: 'DUOTONE'
    },
    {
      id: 'monoline',
      name: 'Minimal Monoline Hairline',
      description: '1.25px hairline precision strokes for high-density dashboards',
      badge: 'HAIRLINE'
    }
  ];

  readonly availableNavigationModes: NavigationModeOption[] = [
    {
      id: 'sidebar',
      name: 'Sidebar Navigation',
      description: 'Persistent vertical or docked sidebar with categorized module sections',
      badge: 'SIDEBAR'
    },
    {
      id: 'menu',
      name: 'Top Menu & Modules Grid',
      description: 'Full-width workspace with a top category menu bar and icon-based All Modules launcher',
      badge: 'MENU'
    }
  ];

  readonly availableMenuStyles: MenuStyleOption[] = [
    {
      id: 'bar',
      name: 'Category Bar + All Modules Panel',
      description: 'Clean category dropdown menus with a 1-click All Modules icon grid view',
      badge: 'CLEAN BAR'
    },
    {
      id: 'grid-strip',
      name: 'Expanded All-Modules Icon Strip',
      description: 'Displays every module with its icon directly below the header without dropdowns',
      badge: 'ALL VISIBLE'
    }
  ];

  readonly availableSidebarPositions: SidebarOption[] = [
    {
      id: 'left',
      name: 'Left Sidebar',
      description: 'Standard desktop sidebar on the left',
      badge: 'LEFT'
    },
    {
      id: 'right',
      name: 'Right Sidebar',
      description: 'Right-aligned navigation bar for multi-monitor setups',
      badge: 'RIGHT'
    },
    {
      id: 'top',
      name: 'Top Navigation',
      description: 'GitHub-style horizontal header bar across the top',
      badge: 'TOP'
    },
    {
      id: 'collapsed',
      name: 'Compact Mini-Bar',
      description: 'Slim 68px icon-only bar for maximal screen room',
      badge: 'SLIM'
    }
  ];

  readonly availableShellStyles: ShellChromeOption[] = [
    {
      id: 'freshdesk',
      name: 'Freshdesk Seamless L-Frame',
      description: 'Unified borderless outer chrome with a crisp 18px curved inner workspace sheet',
      badge: 'SEAMLESS'
    },
    {
      id: 'floating-dock',
      name: 'Spatial Floating Dock',
      description: 'Arc & macOS-inspired floating glass sidebar island and detached pill topbar',
      badge: 'FLOATING'
    },
    {
      id: 'mac-capsule',
      name: 'Apple Capsule Rail',
      description: 'Elevated glowing pill capsules for active modules with compact 52px frosted topbar',
      badge: 'CAPSULE'
    },
    {
      id: 'split-island',
      name: 'Linear Command Island',
      description: 'Recessed matte rail with luminous accent border rings and high-contrast sheet',
      badge: 'COMMAND'
    }
  ];

  readonly availableTopbarStyles: TopbarVariantOption[] = [
    {
      id: 'spotlight',
      name: 'AI Spotlight Bar',
      description: 'Centered ⌘K AI search capsule, + New Entry CTA, and frosted utility dock',
      badge: 'DEFAULT'
    },
    {
      id: 'zen-minimal',
      name: 'Zen Minimal Header',
      description: 'Distraction-free clean bar with compact ⌘K button and extra chart vertical space',
      badge: 'ZEN'
    },
    {
      id: 'telemetry',
      name: 'Executive Telemetry Bar',
      description: 'Live quick-jump module pills (Dashboard, Txns, KPI Studio) right in the topbar',
      badge: 'PRO DOCK'
    }
  ];

  constructor() {
    this.initFromStorage();

    // Sync all settings with document DOM attributes and localStorage
    effect(() => {
      const theme = this.currentTheme();
      document.documentElement.setAttribute('data-theme', theme);
      localStorage.setItem('hisaab_theme', theme);
    });

    effect(() => {
      const icon = this.iconStyle();
      document.documentElement.setAttribute('data-icons', icon);
      localStorage.setItem('hisaab_icon_style', icon);
    });

    effect(() => {
      const pos = this.sidebarPosition();
      document.documentElement.setAttribute('data-sidebar', pos);
      localStorage.setItem('hisaab_sidebar_pos', pos);
    });

    effect(() => {
      const navMode = this.navigationMode();
      document.documentElement.setAttribute('data-nav-mode', navMode);
      localStorage.setItem('hisaab_nav_mode', navMode);
    });

    effect(() => {
      const style = this.menuStyle();
      document.documentElement.setAttribute('data-menu-style', style);
      localStorage.setItem('hisaab_menu_style', style);
    });

    effect(() => {
      const shell = this.shellStyle();
      document.documentElement.setAttribute('data-shell-style', shell);
      localStorage.setItem('hisaab_shell_style', shell);
    });

    effect(() => {
      const topbar = this.topbarStyle();
      document.documentElement.setAttribute('data-topbar-style', topbar);
      localStorage.setItem('hisaab_topbar_style', topbar);
    });

    effect(() => {
      const dens = this.density();
      document.documentElement.setAttribute('data-density', dens);
      localStorage.setItem('hisaab_density', dens);
    });

    effect(() => {
      const priv = this.privacyMode();
      document.documentElement.setAttribute('data-privacy', priv ? 'masked' : 'visible');
      localStorage.setItem('hisaab_privacy', priv ? 'true' : 'false');
    });

    effect(() => {
      const incomeBlur = this.incomeBlurMode();
      document.documentElement.setAttribute('data-income-blur', incomeBlur ? 'masked' : 'visible');
      localStorage.setItem('hisaab_income_blur', incomeBlur ? 'true' : 'false');
    });

    effect(() => {
      const curr = this.displayCurrency();
      document.documentElement.setAttribute('data-currency', curr);
      localStorage.setItem('hisaab_currency', curr);
    });

    effect(() => {
      const sfx = this.soundEffects();
      localStorage.setItem('hisaab_sound_effects', sfx ? 'true' : 'false');
    });

    effect(() => {
      const font = this.fontFamily();
      document.documentElement.setAttribute('data-font', font);
      localStorage.setItem('hisaab_font', font);
    });

    effect(() => {
      const rad = this.radiusPreset();
      document.documentElement.setAttribute('data-radius', rad);
      localStorage.setItem('hisaab_radius', rad);
    });

    this.initGlobalSoundListener();
  }

  private initFromStorage(): void {
    const savedTheme = localStorage.getItem('hisaab_theme') as string | null;
    if (savedTheme) {
      const legacyMap: Record<string, ThemeName> = {
        'dark': 'calm-civic-dark',
        'github-dark': 'linear-dark',
        'light': 'calm-civic',
        'github-light': 'stripe-pure',
        'google-play-light': 'apple-snow',
        'apple-cupertino': 'apple-snow',
        'linear-slate': 'linear-contrast',
        'emerald-mint': 'emerald-prestige',
        'nord-light': 'nordic-frost-light',
        'sepia-paper': 'parchment-cashmere',
        'nord': 'midnight-abyss',
        'midnight-emerald': 'matrix-terminal',
        'olive-sand': 'emerald-prestige',
        'plum-cream': 'royal-plum-ivory',
        'dusty-blue-white': 'slate-executive',
        'terracotta-beige': 'sunset-amber'
      };

      if (legacyMap[savedTheme]) {
        this.currentTheme.set(legacyMap[savedTheme]);
      } else if (this.availableThemes.some(t => t.id === savedTheme)) {
        this.currentTheme.set(savedTheme as ThemeName);
      } else {
        this.currentTheme.set('calm-civic');
      }
    } else {
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      this.currentTheme.set(prefersDark ? 'calm-civic-dark' : 'calm-civic');
    }

    const savedIcon = localStorage.getItem('hisaab_icon_style') as IconStyle | null;
    if (savedIcon) {
      // Map legacy values if present
      if ((savedIcon as string) === 'minimal-svg') this.iconStyle.set('linear');
      else if ((savedIcon as string) === 'emoji') this.iconStyle.set('filled');
      else if ((savedIcon as string) === 'classic-badge') this.iconStyle.set('monoline');
      else this.iconStyle.set(savedIcon);
    }

    const savedSidebar = localStorage.getItem('hisaab_sidebar_pos') as SidebarPosition | null;
    if (savedSidebar && savedSidebar !== 'collapsed') {
      this.sidebarPosition.set(savedSidebar);
    } else {
      this.sidebarPosition.set('left');
    }

    const savedNavMode = localStorage.getItem('hisaab_nav_mode') as NavigationMode | null;
    if (savedNavMode === 'sidebar' || savedNavMode === 'menu') {
      this.navigationMode.set(savedNavMode);
    } else {
      this.navigationMode.set('sidebar');
    }

    const savedMenuStyle = localStorage.getItem('hisaab_menu_style') as MenuStyle | null;
    if (savedMenuStyle === 'bar' || savedMenuStyle === 'grid-strip') {
      this.menuStyle.set(savedMenuStyle);
    } else {
      this.menuStyle.set('bar');
    }

    const savedShellStyle = localStorage.getItem('hisaab_shell_style') as ShellChromeStyle | null;
    if (savedShellStyle && ['freshdesk', 'floating-dock', 'mac-capsule', 'split-island'].includes(savedShellStyle)) {
      this.shellStyle.set(savedShellStyle);
    } else {
      this.shellStyle.set('freshdesk');
    }

    const savedTopbarStyle = localStorage.getItem('hisaab_topbar_style') as TopbarVariant | null;
    if (savedTopbarStyle && ['spotlight', 'zen-minimal', 'telemetry'].includes(savedTopbarStyle)) {
      this.topbarStyle.set(savedTopbarStyle);
    } else {
      this.topbarStyle.set('spotlight');
    }

    const savedDensity = localStorage.getItem('hisaab_density') as DensityMode | null;
    if (savedDensity) this.density.set(savedDensity);

    const savedPrivacy = localStorage.getItem('hisaab_privacy');
    if (savedPrivacy === 'true') this.privacyMode.set(true);

    const savedIncomeBlur = localStorage.getItem('hisaab_income_blur');
    if (savedIncomeBlur === 'true') this.incomeBlurMode.set(true);

    const savedCurr = localStorage.getItem('hisaab_currency') as DisplayCurrency | null;
    if (savedCurr) this.displayCurrency.set(savedCurr);

    const savedSfx = localStorage.getItem('hisaab_sound_effects');
    if (savedSfx === 'true') this.soundEffects.set(true);

    const savedFont = localStorage.getItem('hisaab_font') as FontFamily | null;
    if (savedFont && ['civic', 'enterprise', 'inter', 'jakarta', 'system'].includes(savedFont)) {
      this.fontFamily.set(savedFont);
    } else {
      this.fontFamily.set('civic');
    }

    const savedRadius = localStorage.getItem('hisaab_radius') as RadiusPreset | null;
    if (savedRadius) this.radiusPreset.set(savedRadius);
  }

  setTheme(theme: ThemeName): void {
    this.currentTheme.set(theme);
    this.playClickSound();
  }

  toggleTheme(): void {
    if (this.isDarkMode()) {
      this.setTheme('calm-civic');
    } else {
      this.setTheme('calm-civic-dark');
    }
  }

  setIconStyle(style: IconStyle): void {
    this.iconStyle.set(style);
    this.playClickSound();
  }

  setSidebarPosition(pos: SidebarPosition): void {
    this.sidebarPosition.set(pos);
    this.playClickSound();
  }

  setNavigationMode(mode: NavigationMode): void {
    this.navigationMode.set(mode);
    this.playClickSound();
  }

  toggleNavigationMode(): void {
    this.setNavigationMode(this.navigationMode() === 'sidebar' ? 'menu' : 'sidebar');
  }

  setMenuStyle(style: MenuStyle): void {
    this.menuStyle.set(style);
    this.playClickSound();
  }

  setShellStyle(style: ShellChromeStyle): void {
    this.shellStyle.set(style);
    this.playClickSound();
  }

  setTopbarStyle(style: TopbarVariant): void {
    this.topbarStyle.set(style);
    this.playClickSound();
  }

  toggleSidebarCollapse(): void {
    const next: SidebarPosition = this.sidebarPosition() === 'collapsed' ? 'left' : 'collapsed';
    this.setSidebarPosition(next);
  }

  toggleDensity(): void {
    this.density.update(d => (d === 'comfortable' ? 'compact' : 'comfortable'));
    this.playClickSound();
  }

  togglePrivacy(): void {
    this.privacyMode.update(p => !p);
    this.playClickSound();
  }

  setIncomeBlurMode(enabled: boolean): void {
    this.incomeBlurMode.set(enabled);
  }

  toggleIncomeBlur(): void {
    this.incomeBlurMode.update(v => !v);
    this.playClickSound();
  }

  setDisplayCurrency(curr: DisplayCurrency): void {
    this.displayCurrency.set(curr);
    this.playClickSound();
  }

  setFontFamily(font: FontFamily): void {
    this.fontFamily.set(font);
    this.playClickSound();
  }

  setRadiusPreset(rad: RadiusPreset): void {
    this.radiusPreset.set(rad);
    this.playClickSound();
  }

  resetStudioDefaults(): void {
    this.currentTheme.set('linear-contrast');
    this.iconStyle.set('prism');
    this.fontFamily.set('enterprise');
    this.radiusPreset.set('modern');
    this.navigationMode.set('sidebar');
    this.sidebarPosition.set('left');
    this.menuStyle.set('bar');
    this.shellStyle.set('freshdesk');
    this.topbarStyle.set('spotlight');
    this.density.set('compact');
    this.playSuccessSound();
  }

  convertInr(amountInr: number): { value: number; symbol: string; code: DisplayCurrency } {
    const code = this.displayCurrency();
    const curr = this.availableCurrencies.find(c => c.code === code) || this.availableCurrencies[0];
    const converted = amountInr * curr.rateToInr;
    return { value: converted, symbol: curr.symbol, code };
  }

  /**
   * Formats an INR-denominated amount into the active display currency with
   * Indian (lakh/crore) or international grouping, shared by pipes and TS chart helpers.
   */
  formatCurrency(value: number | string | null | undefined, showSymbol: boolean = true): string {
    const code = this.displayCurrency();
    const curr = this.availableCurrencies.find(c => c.code === code) || this.availableCurrencies[0];
    const sym = curr.symbol;

    if (value === null || value === undefined || value === '') {
      return showSymbol ? `${sym}0.00` : '0.00';
    }

    const num = typeof value === 'number' ? value : parseFloat(value);
    if (isNaN(num)) {
      return showSymbol ? `${sym}0.00` : '0.00';
    }

    if (code !== 'INR') {
      const converted = num * curr.rateToInr;
      const isNegative = converted < 0;
      const absVal = Math.abs(converted);
      const formatted = absVal.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      return `${isNegative ? '-' : ''}${showSymbol ? sym : ''}${formatted}`;
    }

    const isNegative = num < 0;
    const absolute = Math.abs(num);
    const [integerPart, decimalPartRaw] = absolute.toFixed(2).split('.');
    const decimalPart = decimalPartRaw || '00';

    let formattedInteger = integerPart;
    if (integerPart.length > 3) {
      const lastThree = integerPart.substring(integerPart.length - 3);
      const remaining = integerPart.substring(0, integerPart.length - 3);
      const groupedRemaining = remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
      formattedInteger = `${groupedRemaining},${lastThree}`;
    }

    return `${isNegative ? '-' : ''}${showSymbol ? '₹' : ''}${formattedInteger}.${decimalPart}`;
  }

  toggleSoundEffects(): void {
    this.soundEffects.update(s => !s);
    if (this.soundEffects()) {
      this.playChimeSound();
    }
  }

  setSoundEffects(enabled: boolean): void {
    this.soundEffects.set(enabled);
    if (enabled) {
      this.playChimeSound();
    }
  }

  /**
   * Preview a sound directly in the settings soundboard even if master audio is currently muted,
   * without toggling or altering the user's persistent soundEffects preference.
   */
  previewSound(type: 'click' | 'success' | 'delete' | 'nav'): void {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      if (type === 'click') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(820, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + 0.025);
        gain.gain.setValueAtTime(0.06, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.025);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.025);
      } else if (type === 'success') {
        const now = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.06);
          const startTime = now + idx * 0.06;
          const endTime = startTime + 0.22;
          gain.gain.setValueAtTime(0.07, startTime);
          gain.gain.exponentialRampToValueAtTime(0.001, endTime);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(startTime);
          osc.stop(endTime);
        });
      } else if (type === 'delete') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(380, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.06);
        gain.gain.setValueAtTime(0.06, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.06);
      } else if (type === 'nav') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(620, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.035);
        gain.gain.setValueAtTime(0.04, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.035);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.035);
      }
    } catch {
      // AudioContext unavailable
    }
  }

  toggleCommandPalette(): void {
    this.isCommandPaletteOpen.update(o => !o);
    if (this.isCommandPaletteOpen()) {
      this.isCustomizerOpen.set(false);
      this.isShortcutsOpen.set(false);
      this.isQuickAddOpen.set(false);
    }
  }

  closeCommandPalette(): void {
    this.isCommandPaletteOpen.set(false);
  }

  toggleCustomizer(): void {
    this.isCustomizerOpen.update(o => !o);
    if (this.isCustomizerOpen()) {
      this.isCommandPaletteOpen.set(false);
      this.isShortcutsOpen.set(false);
      this.isQuickAddOpen.set(false);
    }
  }

  closeCustomizer(): void {
    this.isCustomizerOpen.set(false);
  }

  toggleShortcuts(): void {
    this.isShortcutsOpen.update(s => !s);
    if (this.isShortcutsOpen()) {
      this.isCommandPaletteOpen.set(false);
      this.isCustomizerOpen.set(false);
      this.isQuickAddOpen.set(false);
    }
  }

  closeShortcuts(): void {
    this.isShortcutsOpen.set(false);
  }

  openQuickAdd(): void {
    this.isQuickAddOpen.set(true);
    this.isCommandPaletteOpen.set(false);
    this.isCustomizerOpen.set(false);
    this.isShortcutsOpen.set(false);
  }

  closeQuickAdd(): void {
    this.isQuickAddOpen.set(false);
  }

  // --- Tasteful Web Audio Haptic Feedback Synthesizer ---
  private lastClickTime = 0;

  /**
   * Global capture-phase click listener that guarantees audio feedback on every
   * screen, page, modal, and control, even if child components call stopPropagation().
   */
  private initGlobalSoundListener(): void {
    if (typeof window === 'undefined') return;

    window.addEventListener(
      'click',
      (event: MouseEvent) => {
        if (!this.soundEffects()) return;

        const target = event.target as HTMLElement | null;
        if (!target) return;

        // Skip typing click in standard text inputs
        if (
          (target.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'date', 'month'].includes((target as HTMLInputElement).type)) ||
          target.tagName === 'TEXTAREA'
        ) {
          return;
        }

        // Check interactive selector match
        const interactive = target.closest(
          'button, a, select, input[type="checkbox"], input[type="radio"], input[type="button"], input[type="submit"], input[type="date"], input[type="month"], [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="menuitem"], [role="option"], ' +
          '.btn, .btn-primary, .btn-outline, .btn-secondary, .btn-danger, .btn-console-pill, .btn-action, .btn-table-action, .btn-nav, .btn-icon, .btn-today-action, .btn-retry, .btn-analytics-shortcut, ' +
          '.seg-btn, .mode-btn, .module-segment-btn, .pill-btn, .status-btn, .nav-item, .bottom-nav-item, .drawer-link, .tab-item, .tab-btn, .chip, .balance-pill, ' +
          '.setting-switch-card, .toggle-pill, .badge-item, .category-filter-item, .table-row-clickable, .theme-card, .icon-style-card, .sidebar-pos-card, .sidebar-select-card, .currency-select-card, ' +
          '.menu-bar-item, .menu-dropdown-item, .modules-grid-item, .menu-strip-item, .nav-mode-card, ' +
          '.user-chip, .stepper-box, .stat-card, .command-item, .quick-action-btn, .card-clickable, .dropdown-item, .close-btn, .btn-close, .period-pill'
        );

        if (interactive) {
          this.playClickSound();
          return;
        }

        // Fallback: check if target or immediate parent has cursor pointer
        try {
          const style = window.getComputedStyle(target);
          if (style && style.cursor === 'pointer') {
            this.playClickSound();
            return;
          }
          if (target.parentElement) {
            const parentStyle = window.getComputedStyle(target.parentElement);
            if (parentStyle && parentStyle.cursor === 'pointer') {
              this.playClickSound();
            }
          }
        } catch {
          // ignore computedStyle issues
        }
      },
      { capture: true }
    );
  }

  private getAudioContext(): AudioContext | null {
    try {
      if (!this.audioCtx) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          this.audioCtx = new AudioContextClass();
        }
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  /** Subtle tactile UI click feedback for buttons, pills, toggles, and controls */
  playClickSound(): void {
    if (!this.soundEffects()) return;

    // Throttle clicks within 30ms to prevent double-firing
    const nowMs = performance.now();
    if (nowMs - this.lastClickTime < 30) return;
    this.lastClickTime = nowMs;

    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(820, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + 0.025);

      gain.gain.setValueAtTime(0.045, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.025);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.025);
    } catch {
      // AudioContext unavailable or blocked by browser policy
    }
  }

  /** Soft smooth transition tap when navigating between screens or routes */
  playNavSound(): void {
    if (!this.soundEffects()) return;
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.035);

      gain.gain.setValueAtTime(0.03, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.035);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.035);
    } catch {
      // AudioContext unavailable
    }
  }

  /** Harmonious ascending chime on successful record creation, import, or update */
  playSuccessSound(): void {
    this.playChimeSound();
  }

  playChimeSound(): void {
    if (!this.soundEffects()) return;
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 major triad

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);

        const startTime = now + idx * 0.06;
        const endTime = startTime + 0.22;

        gain.gain.setValueAtTime(0.06, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, endTime);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(startTime);
        osc.stop(endTime);
      });
    } catch {
      // AudioContext unavailable
    }
  }

  /** Low-pitch descending feedback when trashing, deleting, or canceling an item */
  playDeleteSound(): void {
    if (!this.soundEffects()) return;
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(380, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.06);

      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.06);
    } catch {
      // AudioContext unavailable
    }
  }
}
