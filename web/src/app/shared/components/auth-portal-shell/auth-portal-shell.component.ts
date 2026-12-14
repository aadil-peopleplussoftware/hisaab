import { Component, inject, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ThemeService } from '../../../core/services/theme.service';

@Component({
  selector: 'app-auth-portal-shell',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './auth-portal-shell.component.html',
  styleUrl: './auth-portal-shell.component.scss'
})
export class AuthPortalShellComponent {
  readonly themeService = inject(ThemeService);
  readonly activePage = input<'login' | 'register' | 'reset'>('login');
}
