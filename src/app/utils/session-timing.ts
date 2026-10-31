/** What the portal should do about the sign-in right now. */
export type SessionAction = 'sign-out' | 'ping' | 'none';

/** A keep-alive is sent at most this often, and only after real activity. */
export const PING_EVERY_MS = 5 * 60_000;

/**
 * Decides whether to sign out for inactivity, or tell the server the person is still here.
 * The server ends a session after the same idle time without requests; pings cover time spent reading a page
 * without loading anything.
 *
 * @param lastActivity last mouse, keyboard or touch input (ms)
 * @param lastPing     last keep-alive or API call (ms)
 */
export function sessionAction(now: number, lastActivity: number, lastPing: number, idleMs: number): SessionAction {
  if (now - lastActivity >= idleMs) return 'sign-out';
  if (lastActivity > lastPing && now - lastPing >= PING_EVERY_MS) return 'ping';
  return 'none';
}

/** Sign-in page text for why a session ended (the server's X-Session-Ended header, or the portal's own idle sign-out). */
export function sessionEndedMessage(reason: string | null): string {
  switch ((reason ?? '').toUpperCase()) {
    case 'REPLACED':
      return 'You signed in on another device or browser tab, so you were signed out here.';
    case 'IDLE':
      return 'You were signed out after a while without activity.';
    case 'ADMIN':
      return 'An administrator signed you out.';
    case 'DISABLED':
      return 'Your account was disabled. Ask an administrator if this is a mistake.';
    case 'PASSWORD_CHANGED':
      return 'Your password changed. Please sign in again.';
    case 'SIGNED_OUT':
    case '':
      return '';
    default:
      return 'Your session ended. Please sign in again.';
  }
}
