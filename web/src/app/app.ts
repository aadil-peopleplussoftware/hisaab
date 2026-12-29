import { Component, OnInit, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs/operators';
import { ThemeService } from './core/services/theme.service';
import { ToastContainerComponent } from './shared/components/toast-container/toast-container.component';
import { ConfirmDialogComponent } from './shared/components/confirm-dialog/confirm-dialog.component';
import { RouteProgressBarComponent } from './shared/components/route-progress-bar/route-progress-bar.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouteProgressBarComponent, ToastContainerComponent, ConfirmDialogComponent],
  templateUrl: './app.html'
})
export class App implements OnInit {
  protected readonly title = signal('web');
  private readonly router = inject(Router);
  public readonly themeService = inject(ThemeService);

  ngOnInit(): void {
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe(() => {
      if (this.themeService.soundEffects()) {
        this.themeService.playNavSound();
      }
    });
  }
}
