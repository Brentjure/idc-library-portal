import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiClient } from '../api/api-client.service';
import { AuthConfig, AuthUser, LoginResult, Permission } from '../models/auth.model';

interface Session {
  token: string;
  expiresAt: string;
  user: AuthUser;
  idleMinutes?: number;
}

const DEFAULT_IDLE_MINUTES = 30;

const STORAGE_KEY = 'idc.library.session';

/**
 * Staff sign-in. The token is kept in sessionStorage only, so closing the browser forgets it; the server also ends
 * the session on sign-out, after the idle time, and when the same account signs in elsewhere.
 * can() only hides buttons; the server checks the same permission on every call.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiClient);
  private readonly router = inject(Router);
  private readonly session = signal<Session | null>(readStoredSession());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly isSignedIn = computed(() => this.session() !== null);
  readonly firstName = computed(() => this.user()?.name.split(' ')[0] ?? '');
  /** When an API call last reached the server (ms); keeps the server-side session alive. */
  private lastCall = Date.now();

  /** The bearer token, or null when signed out or expired. */
  token(): string | null {
    const session = this.session();
    if (!session) {
      return null;
    }
    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      this.clear();
      return null;
    }
    return session.token;
  }

  can(permission: Permission): boolean {
    return this.user()?.permissions.includes(permission) ?? false;
  }

  /** Sign-in page settings, e.g. whether to show Turnstile. */
  config(): Promise<AuthConfig> {
    return this.api.get('/auth/config');
  }

  async signIn(email: string, password: string, turnstileToken: string | null = null): Promise<void> {
    const result = await this.api.post<LoginResult>('/auth/login', { email, password, turnstileToken });
    const session: Session = { token: result.token, expiresAt: result.expiresAt, user: result.user, idleMinutes: result.idleMinutes };
    clearStorage();
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Storage can be blocked (private mode). The session still works until the tab closes.
    }
    this.lastCall = Date.now();
    this.session.set(session);
  }

  /**
   * Ends the session on the server too, so the token stops working at once.
   * @param reason shown on the sign-in page, e.g. IDLE when the portal signed out by itself
   */
  signOut(reason: string | null = null): void {
    if (this.token()) {
      // Sent before the token is forgotten; the interceptor adds it.
      this.api.post('/auth/logout', {}).catch(() => undefined);
    }
    this.clear();
    void this.router.navigate(['/login'], reason ? { queryParams: { ended: reason.toLowerCase() } } : {});
  }

  /** Tells the server the person is still here (see SessionActivityService). */
  keepAlive(): void {
    this.api.get('/auth/me').catch(() => undefined);
  }

  idleMinutes(): number {
    return this.session()?.idleMinutes ?? DEFAULT_IDLE_MINUTES;
  }

  lastServerCall(): number {
    return this.lastCall;
  }

  /** Called by the interceptor for every API call that carried the token. */
  noteServerCall(): void {
    this.lastCall = Date.now();
  }

  /** Forgets the session without navigating, e.g. after the server answers 401. */
  clear(): void {
    clearStorage();
    this.session.set(null);
  }
}

function readStoredSession(): Session | null {
  try {
    // localStorage held "Keep me signed in" sessions before; those are ignored now and cleared at sign-in.
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const session = JSON.parse(raw) as Session;
    return new Date(session.expiresAt).getTime() > Date.now() ? session : null;
  } catch {
    return null;
  }
}

function clearStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
