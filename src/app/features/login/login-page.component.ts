import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertComponent } from '../../components/alert/alert.component';
import { IconComponent } from '../../components/icon/icon.component';
import { TurnstileComponent } from '../../components/turnstile/turnstile.component';
import { errorMessage } from '../../core/api/api-client.service';
import { AuthService } from '../../core/auth/auth.service';
import { sessionEndedMessage } from '../../utils/session-timing';

/** Book spines drawn at the bottom of the navy panel: [colour, height in px]. Light enough to stand out on navy. */
const SHELF: [string, number][] = [
  ['#F5B700', 88], ['#E8DCC0', 72], ['#C0533A', 96], ['#5E8FC9', 80], ['#FFD966', 92], ['#3E9C8A', 70],
  ['#F2EBDD', 86], ['#D9822B', 78], ['#8FA8D6', 94], ['#F5B700', 74], ['#B5473E', 90], ['#DCCB9C', 82],
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Staff sign-in: navy brand panel on the left, sign-in card on the right. */
@Component({
  selector: 'app-login-page',
  imports: [IconComponent, AlertComponent, TurnstileComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login-page.component.html',
  styleUrl: './login-page.component.css',
  host: { class: 'grid min-h-dvh bg-bg min-[861px]:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]' },
})
export class LoginPageComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly shelf = SHELF;
  /** Prefilled after setting up an account: /login?email=… */
  protected readonly email = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('email') ?? '');
  protected readonly password = signal('');
  protected readonly showPassword = signal(false);
  protected readonly busy = signal(false);
  protected readonly emailError = signal('');
  protected readonly passwordError = signal('');
  /** Why they're here: ?ended=replaced|idle|admin|… from the server, or ?expired for an old or broken token. */
  protected readonly error = signal(endedMessage(inject(ActivatedRoute).snapshot.queryParamMap));
  /** Cloudflare Turnstile, when the server has it switched on. */
  protected readonly turnstileKey = signal<string | null>(null);
  protected readonly turnstileToken = signal<string | null>(null);
  private readonly turnstile = viewChild(TurnstileComponent);

  constructor() {
    // Without the settings the form still works; the server refuses sign-in if a check was needed.
    this.auth.config().then(
      (config) => this.turnstileKey.set(config.turnstileSiteKey),
      () => this.turnstileKey.set(null),
    );
  }

  protected async submit(): Promise<void> {
    const email = this.email().trim();
    this.error.set('');
    this.emailError.set(EMAIL_PATTERN.test(email) ? '' : 'Enter a valid email address.');
    this.passwordError.set(this.password() ? '' : 'Enter your password.');
    if (this.emailError() || this.passwordError()) {
      return;
    }
    if (this.turnstileKey() && !this.turnstileToken()) {
      this.error.set('Please complete the security check below the password.');
      return;
    }

    this.busy.set(true);
    try {
      await this.auth.signIn(email, this.password(), this.turnstileToken());
      await this.router.navigate(['/']);
    } catch (err) {
      this.error.set(errorMessage(err, 'Could not sign in. Please try again.'));
      this.password.set('');
      // Each token works once.
      this.turnstile()?.reset();
    } finally {
      this.busy.set(false);
    }
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

}

function endedMessage(params: { get(name: string): string | null; has(name: string): boolean }): string {
  if (params.has('ended')) return sessionEndedMessage(params.get('ended'));
  return params.has('expired') ? 'Your session ended. Please sign in again.' : '';
}
