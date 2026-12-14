import { Component, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (dialogService.state(); as s) {
      <div class="confirm-backdrop no-print" (click)="dialogService.respond(false)">
        <div
          class="confirm-card"
          role="alertdialog"
          aria-modal="true"
          [attr.aria-label]="s.title"
          (click)="$event.stopPropagation()"
        >
          <div class="confirm-header">
            <h3>{{ s.title }}</h3>
            <button
              type="button"
              class="btn-close-dialog"
              (click)="dialogService.respond(false)"
              aria-label="Close confirmation dialog"
            >
              ✕
            </button>
          </div>
          <div class="confirm-body">
            <p>{{ s.message }}</p>
          </div>
          <div class="confirm-footer">
            <button type="button" class="btn-outline" (click)="dialogService.respond(false)">
              {{ s.cancelLabel }}
            </button>
            <button
              type="button"
              [class]="s.variant === 'danger' ? 'btn-danger' : 'btn-primary'"
              (click)="dialogService.respond(true)"
              autofocus
            >
              {{ s.confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .confirm-backdrop {
      position: fixed;
      inset: 0;
      z-index: var(--z-confirm, 300);
      background: var(--color-overlay-backdrop, rgba(15, 23, 42, 0.52));
      backdrop-filter: blur(3px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1rem;
    }

    .confirm-card {
      width: 100%;
      max-width: 420px;
      background: var(--color-bg-card);
      color: var(--color-text-main);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-lg);
      overflow: hidden;
      font-family: var(--font-family-base);
    }

    .confirm-header {
      padding: 0.9rem 1.15rem;
      background: var(--color-canvas-subtle);
      border-bottom: 1px solid var(--color-border-default);
      display: flex;
      align-items: center;
      justify-content: space-between;

      h3 {
        margin: 0;
        font-size: var(--text-md, 1rem);
        font-weight: 600;
        color: var(--color-text-main);
      }
    }

    .btn-close-dialog {
      background: transparent;
      border: none;
      color: var(--color-text-muted);
      cursor: pointer;
      padding: 4px 8px;
      border-radius: var(--radius-sm);
      font-size: 14px;

      &:hover {
        background: var(--color-bg-hover);
        color: var(--color-text-main);
      }
    }

    .confirm-body {
      padding: 1.1rem 1.15rem;

      p {
        margin: 0;
        font-size: var(--text-sm, 0.8125rem);
        line-height: 1.5;
        color: var(--color-text-secondary);
        white-space: pre-line;
      }
    }

    .confirm-footer {
      padding: 0.8rem 1.15rem;
      background: var(--color-canvas-subtle);
      border-top: 1px solid var(--color-border-default);
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
    }
  `]
})
export class ConfirmDialogComponent {
  readonly dialogService = inject(ConfirmDialogService);

  @HostListener('window:keydown.escape')
  onEscape(): void {
    if (this.dialogService.state()) {
      this.dialogService.respond(false);
    }
  }
}
