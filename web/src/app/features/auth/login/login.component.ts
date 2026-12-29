import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';

type AuthMode = 'login' | 'signup';
type LoginTab = 'password' | 'otp' | 'google' | 'forgot';

const LAMP_HUES = [45, 182, 345, 150, 220] as const;
const MAX_DRAG_PX = 68;
const PULL_THRESHOLD_PX = 24;

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, RouterModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  public readonly themeService = inject(ThemeService);

  // --- Lamp Animation State ---
  readonly hues = LAMP_HUES;
  readonly step = signal<number>(-1);
  readonly isLightOn = computed(() => this.step() >= 0 && this.step() < this.hues.length);
  readonly activeHue = computed(() => {
    const idx = this.step();
    if (idx < 0 || idx >= this.hues.length) return this.hues[0];
    return this.hues[idx];
  });
  readonly cordPullY = signal<number>(0);
  readonly isDraggingCord = signal<boolean>(false);
  readonly isCordPulling = signal<boolean>(false);
  readonly hasInteractedOnce = signal<boolean>(false);

  private dragStartY = 0;
  private dragMoved = false;
  private pullResetTimer: ReturnType<typeof setTimeout> | null = null;

  // --- Auth Mode & Tab State ---
  readonly authMode = signal<AuthMode>('login');
  readonly activeTab = signal<LoginTab>('password');

  // Password Login Form
  readonly loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
    rememberMe: [true]
  });

  // Sign Up Form
  readonly registerForm = this.fb.group({
    fullName: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  readonly showPassword = signal<boolean>(false);
  readonly showRegisterPassword = signal<boolean>(false);
  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly infoMessage = signal<string | null>(null);
  readonly directActionLink = signal<string | null>(null);

  // OTP State
  otpContact = '';
  readonly otpSent = signal<boolean>(false);
  readonly otpCountdown = signal<number>(30);
  readonly otpDigits = signal<string[]>(['', '', '', '', '', '']);
  private countdownTimer: ReturnType<typeof setInterval> | null = null;

  // Google State
  googleAccountEmail = '';

  // Forgot Password State
  forgotPasswordEmail = '';

  // Ambient dust motes inside light cone
  readonly dustMotes = [
    { left: '34%', top: '32%', size: '3px', delay: '0s', dur: '5.6s' },
    { left: '52%', top: '44%', size: '2px', delay: '1.1s', dur: '6.4s' },
    { left: '26%', top: '58%', size: '2.5px', delay: '2.3s', dur: '5.2s' },
    { left: '46%', top: '68%', size: '2px', delay: '0.6s', dur: '7.1s' },
    { left: '61%', top: '38%', size: '3px', delay: '3.1s', dur: '6.0s' },
    { left: '38%', top: '76%', size: '2px', delay: '1.9s', dur: '6.8s' },
    { left: '55%', top: '56%', size: '2.5px', delay: '2.7s', dur: '5.8s' }
  ];

  readonly cardHeading = computed(() => {
    if (this.authMode() === 'signup') return 'Create account';
    switch (this.activeTab()) {
      case 'forgot':
        return 'Reset password';
      case 'otp':
        return 'Passcode login';
      case 'google':
        return 'Google sign in';
      default:
        return 'Welcome';
    }
  });

  readonly cardSubtitle = computed(() => {
    if (this.authMode() === 'signup') return 'Start managing your finances clearly';
    switch (this.activeTab()) {
      case 'forgot':
        return 'We will send a recovery link to your inbox';
      case 'otp':
        return 'Sign in securely with a one-time code';
      case 'google':
        return 'Continue with your verified Google account';
      default:
        return 'Log in to continue to your account';
    }
  });

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/dashboard';
      this.router.navigateByUrl(returnUrl);
    }
  }

  ngOnDestroy(): void {
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    if (this.pullResetTimer) clearTimeout(this.pullResetTimer);
  }

  // --- Lamp Cord Pull Interactions ---
  onCordPointerDown(event: PointerEvent): void {
    event.preventDefault();
    const target = event.currentTarget as Element | null;
    try {
      target?.setPointerCapture(event.pointerId);
    } catch {
      // Ignore pointer capture issues on unsupported elements
    }
    this.isDraggingCord.set(true);
    this.dragStartY = event.clientY;
    this.dragMoved = false;
  }

  onCordPointerMove(event: PointerEvent): void {
    if (!this.isDraggingCord()) return;
    const delta = event.clientY - this.dragStartY;
    if (delta > 3) {
      this.dragMoved = true;
    }
    const clamped = Math.max(0, Math.min(MAX_DRAG_PX, delta));
    this.cordPullY.set(clamped);
  }

  onCordPointerUp(event: PointerEvent): void {
    if (!this.isDraggingCord()) return;
    const target = event.currentTarget as Element | null;
    try {
      target?.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore
    }
    const pulled = this.cordPullY();
    this.isDraggingCord.set(false);
    this.cordPullY.set(0);

    // Trigger on either a deliberate downward pull OR a simple click/tap
    if (!this.dragMoved || pulled >= PULL_THRESHOLD_PX) {
      this.triggerCordPull(false);
    }
  }

  onCordKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.triggerCordPull(true);
    }
  }

  private triggerCordPull(animateSnap: boolean): void {
    this.themeService.playClickSound();
    this.hasInteractedOnce.set(true);

    const next = this.step() + 1;
    if (next >= this.hues.length) {
      this.step.set(-1);
    } else {
      this.step.set(next);
    }

    if (animateSnap || !this.dragMoved) {
      this.isCordPulling.set(true);
      this.cordPullY.set(42);
      if (this.pullResetTimer) clearTimeout(this.pullResetTimer);
      this.pullResetTimer = setTimeout(() => {
        this.cordPullY.set(0);
        this.isCordPulling.set(false);
      }, 210);
    }
  }

  selectHue(index: number): void {
    this.themeService.playClickSound();
    this.hasInteractedOnce.set(true);
    this.step.set(index);
  }

  // --- Auth Navigation ---
  setAuthMode(mode: AuthMode): void {
    this.themeService.playClickSound();
    this.authMode.set(mode);
    this.activeTab.set('password');
    this.clearMessages();
  }

  setTab(tab: LoginTab): void {
    this.themeService.playClickSound();
    this.authMode.set('login');
    this.activeTab.set(tab);
    this.clearMessages();
  }

  private clearMessages(): void {
    this.errorMessage.set(null);
    this.infoMessage.set(null);
    this.directActionLink.set(null);
  }

  togglePasswordVisibility(): void {
    this.themeService.playClickSound();
    this.showPassword.update(v => !v);
  }

  toggleRegisterPasswordVisibility(): void {
    this.themeService.playClickSound();
    this.showRegisterPassword.update(v => !v);
  }

  isFieldInvalid(fieldName: 'email' | 'password'): boolean {
    const field = this.loginForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  isRegisterFieldInvalid(fieldName: 'fullName' | 'email' | 'password'): boolean {
    const field = this.registerForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  // --- Password Login ---
  onSubmitPassword(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.clearMessages();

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

  // --- Sign Up ---
  onSubmitRegister(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.clearMessages();

    const { fullName, email, password } = this.registerForm.getRawValue();

    this.authService.register({
      fullName: fullName!,
      email: email!,
      password: password!
    }).subscribe({
      next: () => {
        this.themeService.playSuccessSound();
        this.isLoading.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.isLoading.set(false);
        const detail = err.error?.errors?.[0] || err.error?.detail || err.error?.message || 'Failed to create account.';
        this.errorMessage.set(detail);
      }
    });
  }

  // --- OTP Flow ---
  handleSendOtp(): void {
    if (!this.otpContact.trim()) return;

    this.isLoading.set(true);
    this.clearMessages();

    this.authService.sendOtp(this.otpContact.trim()).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.otpSent.set(true);
        this.otpCountdown.set(30);
        this.otpDigits.set(['', '', '', '', '', '']);

        if (res.sentViaEmail) {
          this.infoMessage.set(`Passcode sent to ${this.otpContact}. Check your inbox.`);
        } else if (res.codeHint) {
          this.infoMessage.set(`Passcode generated: ${res.codeHint}`);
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

  // --- Google Auth ---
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

  // --- Forgot Password ---
  handleForgotPassword(): void {
    if (!this.forgotPasswordEmail.trim()) return;

    this.isLoading.set(true);
    this.clearMessages();

    this.authService.forgotPassword(this.forgotPasswordEmail.trim()).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        if (res.sentViaEmail) {
          this.infoMessage.set(`Password reset email sent to ${this.forgotPasswordEmail}. Check your inbox!`);
        } else {
          this.infoMessage.set('Reset link generated successfully.');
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
