import { DestroyRef, Injectable, inject } from '@angular/core';
import { sessionAction } from '../../utils/session-timing';
import { AuthService } from './auth.service';

const INPUT_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
const CHECK_EVERY_MS = 30_000;

/**
 * Watches for activity while someone is signed in: signs out after the idle time (the same limit the server uses),
 * and sends a keep-alive while someone is working on a page that doesn't call the server. Started by the shell.
 */
@Injectable({ providedIn: 'root' })
export class SessionActivityService {
  private readonly auth = inject(AuthService);
  private lastActivity = Date.now();
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly onInput = () => (this.lastActivity = Date.now());
  private readonly onVisible = () => document.visibilityState === 'visible' && this.check();

  /** Runs until the given component is destroyed. */
  start(destroyRef: DestroyRef): void {
    this.stop();
    this.lastActivity = Date.now();
    INPUT_EVENTS.forEach((type) => document.addEventListener(type, this.onInput, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', this.onVisible);
    this.timer = setInterval(() => this.check(), CHECK_EVERY_MS);
    destroyRef.onDestroy(() => this.stop());
  }

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    INPUT_EVENTS.forEach((type) => document.removeEventListener(type, this.onInput, { capture: true }));
    document.removeEventListener('visibilitychange', this.onVisible);
  }

  private check(): void {
    if (!this.auth.isSignedIn()) return;
    const action = sessionAction(Date.now(), this.lastActivity, this.auth.lastServerCall(), this.auth.idleMinutes() * 60_000);
    if (action === 'sign-out') {
      this.auth.signOut('IDLE');
    } else if (action === 'ping') {
      this.auth.keepAlive();
    }
  }
}
