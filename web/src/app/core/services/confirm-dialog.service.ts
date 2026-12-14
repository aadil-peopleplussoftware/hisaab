import { Injectable, signal } from '@angular/core';

export interface ConfirmDialogOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
}

interface ActiveConfirmState extends Required<ConfirmDialogOptions> {
  resolve: (accepted: boolean) => void;
}

@Injectable({
  providedIn: 'root'
})
export class ConfirmDialogService {
  readonly state = signal<ActiveConfirmState | null>(null);

  confirm(options: ConfirmDialogOptions | string): Promise<boolean> {
    const opts: ConfirmDialogOptions = typeof options === 'string' ? { message: options } : options;

    // Close any lingering request cleanly as cancelled
    const prev = this.state();
    if (prev) {
      prev.resolve(false);
    }

    return new Promise<boolean>((resolve) => {
      this.state.set({
        title: opts.title ?? 'Confirm Action',
        message: opts.message,
        confirmLabel: opts.confirmLabel ?? 'Confirm',
        cancelLabel: opts.cancelLabel ?? 'Cancel',
        variant: opts.variant ?? 'danger',
        resolve
      });
    });
  }

  respond(accepted: boolean): void {
    const current = this.state();
    if (!current) return;
    this.state.set(null);
    current.resolve(accepted);
  }
}
