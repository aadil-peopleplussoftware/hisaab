import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (toastService.toasts().length > 0) {
      <div class="toast-stack no-print" role="region" aria-live="polite" aria-label="Notifications">
        @for (t of toastService.toasts(); track t.id) {
          <div class="toast-card" [class]="'variant-' + t.variant" role="status">
            <span class="toast-indicator" aria-hidden="true"></span>
            <span class="toast-message">{{ t.message }}</span>
            <button
              type="button"
              class="toast-close"
              (click)="toastService.dismiss(t.id)"
              aria-label="Dismiss notification"
            >
              ✕
            </button>
          </div>
        }
      </div>
    }
  `,
  styles: [`
    .toast-stack {
      position: fixed;
      top: 1rem;
      right: 1rem;
      z-index: var(--z-toast, 400);
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      max-width: 380px;
      width: calc(100vw - 2rem);
      pointer-events: none;
    }

    .toast-card {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 0.65rem;
      padding: 0.75rem 0.9rem;
      background: var(--color-bg-card);
      color: var(--color-text-main);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-md);
      box-shadow: var(--shadow-lg);
      font-size: var(--text-sm, 0.8125rem);
      font-family: var(--font-family-base);
      line-height: 1.4;
      animation: toastSlideIn 0.18s cubic-bezier(0.16, 1, 0.3, 1);

      &.variant-success {
        border-left: 3px solid var(--color-income);
        .toast-indicator { background: var(--color-income); }
      }
      &.variant-error {
        border-left: 3px solid var(--color-expense);
        .toast-indicator { background: var(--color-expense); }
      }
      &.variant-warning {
        border-left: 3px solid var(--color-loan);
        .toast-indicator { background: var(--color-loan); }
      }
      &.variant-info {
        border-left: 3px solid var(--color-accent-fg);
        .toast-indicator { background: var(--color-accent-fg); }
      }
    }

    .toast-indicator {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .toast-message {
      flex: 1;
      word-break: break-word;
    }

    .toast-close {
      border: none;
      background: transparent;
      color: var(--color-text-muted);
      cursor: pointer;
      padding: 2px 6px;
      border-radius: var(--radius-xs);
      font-size: 12px;
      line-height: 1;

      &:hover {
        background: var(--color-bg-hover);
        color: var(--color-text-main);
      }
    }

    @keyframes toastSlideIn {
      from { opacity: 0; transform: translateY(-6px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `]
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);
}
