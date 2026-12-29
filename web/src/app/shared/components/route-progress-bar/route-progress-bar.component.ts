import { Component, OnDestroy, inject, signal } from '@angular/core';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router
} from '@angular/router';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-route-progress-bar',
  standalone: true,
  template: `
    @if (visible()) {
      <div
        class="route-progress-track"
        role="progressbar"
        aria-label="Page loading"
        [attr.aria-valuenow]="progress()"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div class="route-progress-fill" [style.width.%]="progress()"></div>
      </div>
    }
  `,
  styles: [`
    .route-progress-track {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 2.5px;
      z-index: 9999;
      pointer-events: none;
      background: transparent;
      overflow: hidden;
    }

    .route-progress-fill {
      height: 100%;
      background: var(--color-primary, #3B82F6);
      box-shadow: 0 0 8px color-mix(in srgb, var(--color-primary, #3B82F6) 55%, transparent);
      transition: width 220ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    @media (prefers-reduced-motion: reduce) {
      .route-progress-fill {
        transition: none;
      }
    }
  `]
})
export class RouteProgressBarComponent implements OnDestroy {
  private readonly router = inject(Router);
  private readonly sub: Subscription;
  private trickleTimer: ReturnType<typeof setInterval> | null = null;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;

  readonly visible = signal(false);
  readonly progress = signal(0);

  constructor() {
    this.sub = this.router.events.subscribe(event => {
      if (event instanceof NavigationStart) {
        this.start();
      } else if (
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError
      ) {
        this.finish();
      }
    });
  }

  private start(): void {
    this.clearTimers();
    this.visible.set(true);
    this.progress.set(18);
    this.trickleTimer = setInterval(() => {
      this.progress.update(p => (p < 88 ? p + Math.max(2, (90 - p) * 0.14) : p));
    }, 180);
  }

  private finish(): void {
    this.clearTimers();
    if (!this.visible()) return;
    this.progress.set(100);
    this.hideTimer = setTimeout(() => {
      this.visible.set(false);
      this.progress.set(0);
    }, 180);
  }

  private clearTimers(): void {
    if (this.trickleTimer) {
      clearInterval(this.trickleTimer);
      this.trickleTimer = null;
    }
    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
  }

  ngOnDestroy(): void {
    this.clearTimers();
    this.sub.unsubscribe();
  }
}
