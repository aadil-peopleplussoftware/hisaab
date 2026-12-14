import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { RoleRightsService } from '../../core/services/role-rights.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-access-denied',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './access-denied.component.html',
  styleUrl: './access-denied.component.scss'
})
export class AccessDeniedComponent implements OnInit {
  private route = inject(ActivatedRoute);
  public roleRightsService = inject(RoleRightsService);
  public authService = inject(AuthService);

  public moduleName = signal<string>('');

  get fallbackRoute(): string {
    if (this.roleRightsService.canView('Dashboard')) return '/dashboard';
    if (this.roleRightsService.canView('Transactions')) return '/transactions';
    if (this.roleRightsService.canView('Investments')) return '/investments';
    if (this.roleRightsService.canView('Loans')) return '/loans';
    if (this.roleRightsService.canView('Goals')) return '/goals';
    if (this.roleRightsService.canView('Epfo')) return '/epfo';
    if (this.roleRightsService.canView('Business')) return '/business';
    if (this.roleRightsService.canView('Reports')) return '/reports';
    if (this.roleRightsService.canView('Settings')) return '/settings';
    return '/profile';
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      if (params['module']) {
        this.moduleName.set(params['module']);
      }
    });
  }
}

