import { Component, computed, inject, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IconStyle, ThemeService } from '../../../core/services/theme.service';
import { NavIconType } from '../../../layout/shell/navigation.config';

const PRISM_ACCENTS: Record<NavIconType, string> = {
  dashboard: '#38bdf8',
  analytics: '#6366f1',
  transactions: '#10b981',
  'transaction-kpi': '#14b8a6',
  business: '#0ea5e9',
  loans: '#f59e0b',
  khata: '#f97316',
  goals: '#ec4899',
  investments: '#8b5cf6',
  tradedesk: '#a855f7',
  myassistant: '#06b6d4',
  marketai: '#c084fc',
  epfo: '#3b82f6',
  reports: '#64748b',
  datatransfer: '#22c55e',
  recyclebin: '#ef4444',
  settings: '#94a3b8',
  profile: '#38bdf8'
};

@Component({
  selector: 'app-nav-icon',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (resolvedStyle() === 'filled') {
      <svg class="nav-icon filled-svg" [class.size-sm]="size() === 'sm'" [class.size-lg]="size() === 'lg'" viewBox="0 0 24 24" fill="currentColor">
        @switch (type()) {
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
    } @else if (resolvedStyle() === 'duotone') {
      <span class="icon-duotone-box" [class.size-sm]="size() === 'sm'" [class.size-lg]="size() === 'lg'">
        <svg class="nav-icon duotone-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          @switch (type()) {
            @case ('dashboard') {
              <rect width="7" height="9" x="3" y="3" rx="1.5" fill="currentColor" fill-opacity="0.25" />
              <rect width="7" height="5" x="14" y="3" rx="1.5" />
              <rect width="7" height="9" x="14" y="12" rx="1.5" fill="currentColor" fill-opacity="0.25" />
              <rect width="7" height="5" x="3" y="16" rx="1.5" />
            }
            @case ('analytics') {
              <rect width="18" height="18" x="3" y="3" rx="2" fill="currentColor" fill-opacity="0.2" />
              <line x1="18" y1="17" x2="18" y2="10" />
              <line x1="12" y1="17" x2="12" y2="7" />
              <line x1="6" y1="17" x2="6" y2="13" />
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
              <circle cx="12" cy="12" r="5" />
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
    } @else {
      <span
        [class.icon-prism-badge]="resolvedStyle() === 'prism'"
        [class.icon-plain-wrap]="resolvedStyle() !== 'prism'"
        [class.size-sm]="size() === 'sm'"
        [class.size-lg]="size() === 'lg'"
        [style.--prism-accent]="resolvedStyle() === 'prism' ? prismAccent() : null"
      >
        <svg
          class="nav-icon"
          [class.prism-svg]="resolvedStyle() === 'prism'"
          [class.size-sm]="size() === 'sm'"
          [class.size-lg]="size() === 'lg'"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          [attr.stroke-width]="strokeWidth()"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          @switch (type()) {
            @case ('dashboard') {
              <rect width="7" height="9" x="3" y="3" rx="1.5" />
              <rect width="7" height="5" x="14" y="3" rx="1.5" />
              <rect width="7" height="9" x="14" y="12" rx="1.5" />
              <rect width="7" height="5" x="3" y="16" rx="1.5" />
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
              <path d="M8 7h8M8 11h8M8 15h5" />
            }
            @case ('goals') {
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="12" r="5" />
              <circle cx="12" cy="12" r="1.5" />
            }
            @case ('epfo') {
              <rect width="18" height="18" x="3" y="3" rx="2" />
              <path d="M7 8h10M7 12h10M7 16h6" />
            }
            @case ('investments') {
              <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
              <polyline points="16 7 22 7 22 13" />
            }
            @case ('tradedesk') {
              <rect x="3.5" y="6" width="5" height="8" rx="1" />
              <line x1="6" y1="2" x2="6" y2="6" />
              <line x1="6" y1="14" x2="6" y2="22" />
              <rect x="15.5" y="10" width="5" height="8" rx="1" />
              <line x1="18" y1="5" x2="18" y2="10" />
              <line x1="18" y1="18" x2="18" y2="21" />
            }
            @case ('myassistant') {
              <rect x="4" y="6" width="16" height="14" rx="3" />
              <line x1="12" y1="2" x2="12" y2="6" />
              <circle cx="9" cy="11.5" r="1.25" />
              <circle cx="15" cy="11.5" r="1.25" />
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
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
            }
            @case ('profile') {
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            }
          }
        </svg>
      </span>
    }
  `,
  styles: [`
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .icon-plain-wrap {
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .nav-icon {
      width: 18px;
      height: 18px;
      display: block;
      transition: transform 0.16s cubic-bezier(0.2, 0.8, 0.2, 1), color 0.15s ease;

      &.size-sm {
        width: 15px;
        height: 15px;
      }

      &.size-lg {
        width: 21px;
        height: 21px;
      }
    }

    .icon-duotone-box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border-radius: 6px;
      background: color-mix(in srgb, currentColor 12%, transparent);
      border: 1px solid color-mix(in srgb, currentColor 16%, transparent);

      .duotone-icon {
        width: 15px;
        height: 15px;
      }

      &.size-sm {
        width: 20px;
        height: 20px;

        .duotone-icon {
          width: 13px;
          height: 13px;
        }
      }

      &.size-lg {
        width: 28px;
        height: 28px;

        .duotone-icon {
          width: 18px;
          height: 18px;
        }
      }
    }

    .icon-prism-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 25px;
      height: 25px;
      border-radius: 7px;
      background: linear-gradient(
        145deg,
        color-mix(in srgb, var(--prism-accent) 22%, transparent),
        color-mix(in srgb, var(--prism-accent) 7%, transparent)
      );
      border: 1px solid color-mix(in srgb, var(--prism-accent) 32%, transparent);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
      color: var(--prism-accent);
      transition: transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.18s ease, border-color 0.18s ease;

      .prism-svg {
        width: 14px;
        height: 14px;
      }

      &.size-sm {
        width: 21px;
        height: 21px;
        border-radius: 6px;

        .prism-svg {
          width: 12px;
          height: 12px;
        }
      }

      &.size-lg {
        width: 30px;
        height: 30px;
        border-radius: 9px;

        .prism-svg {
          width: 17px;
          height: 17px;
        }
      }
    }
  `]
})
export class NavIconComponent {
  private readonly themeService = inject(ThemeService);

  readonly type = input.required<NavIconType>();
  readonly style = input<IconStyle | null>(null);
  readonly size = input<'sm' | 'md' | 'lg'>('md');

  readonly resolvedStyle = computed<IconStyle>(() => this.style() ?? this.themeService.iconStyle());
  readonly prismAccent = computed<string>(() => PRISM_ACCENTS[this.type()] ?? '#38bdf8');
  readonly strokeWidth = computed<number>(() => {
    const s = this.resolvedStyle();
    if (s === 'monoline') return 1.25;
    if (s === 'prism') return 1.85;
    return 1.8;
  });
}
