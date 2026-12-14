import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';
import { AuthPortalShellComponent } from '../../../shared/components/auth-portal-shell/auth-portal-shell.component';

type LoginTab = 'password' | 'otp' | 'google' | 'forgot';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, RouterModule, AuthPortalShellComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  public readonly themeService = inject(ThemeService);

  readonly activeTab = signal<LoginTab>('password');

  // Password Form
  readonly loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
    rememberMe: [true]
  });

  readonly showPassword = signal<boolean>(false);
  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly infoMessage = signal<string | null>(null);
  readonly directActionLink = signal<string | null>(null);
  readonly captchaVerified = signal<boolean>(true);

  // OTP State
  otpContact: string = '';
  readonly otpSent = signal<boolean>(false);
  readonly otpCountdown = signal<number>(30);
  readonly otpDigits = signal<string[]>(['', '', '', '', '', '']);
  readonly rememberMeOtp = signal<boolean>(true);
  private countdownTimer: ReturnType<typeof setInterval> | null = null;

  // Google State
  googleAccountEmail: string = '';
  readonly rememberMeGoogle = signal<boolean>(true);

  // Forgot Password State
  forgotPasswordEmail: string = '';

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/dashboard';
      this.router.navigateByUrl(returnUrl);
    }
  }

  ngOnDestroy(): void {
    if (this.countdownTimer) clearInterval(this.countdownTimer);
  }

  setTab(tab: LoginTab): void {
    this.themeService.playClickSound();
    this.activeTab.set(tab);
    this.errorMessage.set(null);
    this.infoMessage.set(null);
    this.directActionLink.set(null);
  }

  togglePasswordVisibility(): void {
    this.themeService.playClickSound();
    this.showPassword.update(v => !v);
  }

  toggleCaptcha(): void {
    this.themeService.playClickSound();
    this.captchaVerified.update(v => !v);
  }

  onCancel(): void {
    this.themeService.playClickSound();
    this.loginForm.reset({ rememberMe: true });
    this.errorMessage.set(null);
  }

  isFieldInvalid(fieldName: 'email' | 'password'): boolean {
    const field = this.loginForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  onSubmitPassword(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    if (!this.captchaVerified()) {
      this.errorMessage.set('Please verify that you are not a robot.');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const { email, password, rememberMe } = this.loginForm.getRawValue();

    this.authService.login({
      email: email!,
      password: password!,
      rememberMe: rememberMe ?? true
    }).subscribe({
      next: () => {
        this.themeService.playSuccessSound();
        this.isLoading.set(false);
        const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/dashboard';
        this.router.navigateByUrl(returnUrl);
      },
      error: (err) => {
        this.isLoading.set(false);
        const detail = err.error?.errors?.[0] || err.error?.detail || err.error?.message || 'Invalid email or password.';
        this.errorMessage.set(detail);
      }
    });
  }

  // --- Real-Time OTP Flow ---
  handleSendOtp(): void {
    if (!this.otpContact.trim()) return;

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.infoMessage.set(null);

    this.authService.sendOtp(this.otpContact.trim()).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.otpSent.set(true);
        this.otpCountdown.set(30);
        this.otpDigits.set(['', '', '', '', '', '']);

        if (res.sentViaEmail) {
          this.infoMessage.set(`Passcode dispatched directly to your inbox (${this.otpContact}). Please check your email.`);
        } else if (res.codeHint) {
          this.infoMessage.set(`Passcode generated: ${res.codeHint}. (Configure SMTP in appsettings.json for direct inbox delivery)`);
        }

        if (this.countdownTimer) clearInterval(this.countdownTimer);
        this.countdownTimer = setInterval(() => {
          this.otpCountdown.update(c => {
            if (c <= 1) {
              if (this.countdownTimer) clearInterval(this.countdownTimer);
              return 0;
            }
            return c - 1;
          });
        }, 1000);

        setTimeout(() => {
          const first = document.getElementById('login-otp-0');
          if (first) first.focus();
        }, 100);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.error?.errors?.[0] || err.error?.message || 'Could not dispatch passcode.');
      }
    });
  }

  onOtpDigitInput(event: Event, index: number): void {
    const val = (event.target as HTMLInputElement).value;
    const current = [...this.otpDigits()];
    current[index] = val ? val[val.length - 1] : '';
    this.otpDigits.set(current);

    if (val && index < 5) {
      const nextInput = document.getElementById(`login-otp-${index + 1}`);
      if (nextInput) nextInput.focus();
    }
  }

  onOtpDigitKeydown(event: KeyboardEvent, index: number): void {
    if (event.key === 'Backspace' && !this.otpDigits()[index] && index > 0) {
      const prev = document.getElementById(`login-otp-${index - 1}`);
      if (prev) prev.focus();
    }
  }

  getEnteredOtp(): string {
    return this.otpDigits().join('');
  }

  handleVerifyOtp(): void {
    const code = this.getEnteredOtp();
    if (code.length !== 6) return;

    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.authService.verifyOtp(this.otpContact.trim(), code).subscribe({
      next: () => {
        this.themeService.playSuccessSound();
        this.isLoading.set(false);
        const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/dashboard';
        this.router.navigateByUrl(returnUrl);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.error?.errors?.[0] || err.error?.message || 'Invalid or expired passcode.');
      }
    });
  }

  // --- Real Google Authentication ---
  handleGoogleAuth(email: string): void {
    if (!email.trim()) return;

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const cleanEmail = email.trim();
    const fullName = cleanEmail.split('@')[0];

    this.authService.googleLogin({
      email: cleanEmail,
      fullName: fullName.charAt(0).toUpperCase() + fullName.slice(1)
    }).subscribe({
      next: () => {
        this.themeService.playSuccessSound();
        this.isLoading.set(false);
        const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/dashboard';
        this.router.navigateByUrl(returnUrl);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.error?.errors?.[0] || err.error?.message || 'Google sign-in encountered an issue.');
      }
    });
  }

  // --- Real Forgot Password ---
  handleForgotPassword(): void {
    if (!this.forgotPasswordEmail.trim()) return;

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.infoMessage.set(null);
    this.directActionLink.set(null);

    this.authService.forgotPassword(this.forgotPasswordEmail.trim()).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        if (res.sentViaEmail) {
          this.infoMessage.set(`Password reset email sent directly to ${this.forgotPasswordEmail}. Check your inbox!`);
        } else {
          this.infoMessage.set(`Reset link generated successfully. (Configure SMTP in appsettings.json for direct inbox delivery)`);
          if (res.resetLink) {
            this.directActionLink.set(res.resetLink);
          }
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.error?.errors?.[0] || err.error?.message || 'Could not request password reset.');
      }
    });
  }
}
