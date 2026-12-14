import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss'
})
export class ProfileComponent implements OnInit {
  readonly authService = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);

  readonly profileForm = this.fb.group({
    fullName: ['', [Validators.required]],
    timezone: ['Asia/Kolkata', [Validators.required]],
    locale: ['en-IN', [Validators.required]]
  });

  readonly passwordForm = this.fb.group({
    currentPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(8)]]
  });

  readonly isSavingProfile = signal<boolean>(false);
  readonly isChangingPassword = signal<boolean>(false);
  readonly successMessage = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    const user = this.authService.currentUser();
    if (user) {
      this.profileForm.patchValue({
        fullName: user.fullName,
        timezone: user.timezone || 'Asia/Kolkata',
        locale: user.locale || 'en-IN'
      });
    }
  }

  onUpdateProfile(): void {
    if (this.profileForm.invalid) return;

    this.isSavingProfile.set(true);
    this.successMessage.set(null);
    this.errorMessage.set(null);

    const val = this.profileForm.getRawValue();

    this.authService.updateProfile({
      fullName: val.fullName!,
      timezone: val.timezone!,
      locale: val.locale!
    }).subscribe({
      next: () => {
        this.isSavingProfile.set(false);
        this.successMessage.set('Profile details updated successfully.');
      },
      error: (err) => {
        this.isSavingProfile.set(false);
        this.errorMessage.set(err.error?.detail || 'Failed to update profile.');
      }
    });
  }

  onChangePassword(): void {
    if (this.passwordForm.invalid) return;

    this.isChangingPassword.set(true);
    this.successMessage.set(null);
    this.errorMessage.set(null);

    const val = this.passwordForm.getRawValue();

    this.authService.changePassword({
      currentPassword: val.currentPassword!,
      newPassword: val.newPassword!
    }).subscribe({
      next: () => {
        this.isChangingPassword.set(false);
        this.passwordForm.reset();
        this.router.navigate(['/auth/login']);
      },
      error: (err) => {
        this.isChangingPassword.set(false);
        this.errorMessage.set(err.error?.errors?.[0] || err.error?.detail || 'Failed to change password.');
      }
    });
  }

  onLogout(): void {
    this.authService.logout().subscribe({
      next: () => this.router.navigate(['/auth/login']),
      error: () => this.router.navigate(['/auth/login'])
    });
  }
}

