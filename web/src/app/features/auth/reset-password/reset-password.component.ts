import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { AuthPortalShellComponent } from '../../../shared/components/auth-portal-shell/auth-portal-shell.component';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, AuthPortalShellComponent],
  templateUrl: './reset-password.component.html',
  styleUrl: './reset-password.component.scss'
})
export class ResetPasswordComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  readonly resetForm = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', [Validators.required]]
  });

  readonly showPassword = signal<boolean>(false);
  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly targetEmail = signal<string>('your account');

  private resetToken: string = '';

  ngOnInit(): void {
    this.resetToken = this.route.snapshot.queryParams['token'] || '';
    const emailParam = this.route.snapshot.queryParams['email'];
    if (emailParam) this.targetEmail.set(emailParam);
  }

  togglePasswordVisibility(): void {
    this.showPassword.update(v => !v);
  }

  updatePasswordChecks(): void {}

  isFieldInvalid(fieldName: 'password' | 'confirmPassword'): boolean {
    const field = this.resetForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  isMismatch(): boolean {
    const pw = this.resetForm.get('password')?.value;
    const cpw = this.resetForm.get('confirmPassword')?.value;
    return !!(pw && cpw && pw !== cpw);
  }

  onSubmit(): void {
    if (this.resetForm.invalid || this.isMismatch()) {
      this.resetForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const newPassword = this.resetForm.get('password')?.value!;

    this.authService.resetPassword({
      email: this.targetEmail(),
      token: this.resetToken,
      newPassword: newPassword
    }).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.successMessage.set('Your password has been reset successfully. You can now log in.');
      },
      error: (err) => {
        this.isLoading.set(false);
        const detail = err.error?.errors?.[0] || err.error?.detail || err.error?.message || 'Invalid or expired password reset link.';
        this.errorMessage.set(detail);
      }
    });
  }
}
