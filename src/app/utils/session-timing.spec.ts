import { PING_EVERY_MS, sessionAction, sessionEndedMessage } from './session-timing';

const MIN = 60_000;
const IDLE = 30 * MIN;

describe('sessionAction', () => {
  it('signs out after the idle time without any input', () => {
    expect(sessionAction(31 * MIN, 0, 0, IDLE)).toBe('sign-out');
    expect(sessionAction(29 * MIN, 0, 0, IDLE)).toBe('none');
  });

  it('pings while someone is active but nothing has called the server for a while', () => {
    // Active at minute 6, last call at 0: time for a keep-alive.
    expect(sessionAction(6 * MIN, 6 * MIN, 0, IDLE)).toBe('ping');
    // Active, but a call went out 2 minutes ago.
    expect(sessionAction(6 * MIN, 6 * MIN, 4 * MIN, IDLE)).toBe('none');
  });

  it("doesn't ping when nobody has touched anything since the last call", () => {
    expect(sessionAction(10 * MIN, 2 * MIN, 3 * MIN, IDLE)).toBe('none');
    expect(PING_EVERY_MS).toBe(5 * MIN);
  });
});

describe('sessionEndedMessage', () => {
  it('explains each reason', () => {
    expect(sessionEndedMessage('replaced')).toContain('another device');
    expect(sessionEndedMessage('IDLE')).toContain('without activity');
    expect(sessionEndedMessage('ADMIN')).toContain('administrator');
    expect(sessionEndedMessage('EXPIRED')).toBe('Your session ended. Please sign in again.');
  });

  it('says nothing after an ordinary sign-out', () => {
    expect(sessionEndedMessage('SIGNED_OUT')).toBe('');
    expect(sessionEndedMessage(null)).toBe('');
  });
});
