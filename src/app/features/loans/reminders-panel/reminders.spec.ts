import { ReminderOverview, ReminderRun } from '../../../core/models/reminder.model';
import { comingSaturday, runLabel, runPill, runSummary, scheduleText } from './reminders';

function run(overrides: Partial<ReminderRun>): ReminderRun {
  return {
    id: 1, trigger: 'SCHEDULED', status: 'DONE', startedAt: '2026-10-24T18:00:00', finishedAt: '2026-10-24T18:01:00',
    startedBy: null, sent: 13, failed: 0, noPhone: 0, optedOut: 0, toCall: 0, note: null, ...overrides,
  };
}

function overview(overrides: Partial<ReminderOverview>): ReminderOverview {
  return {
    automatic: true, paused: false, skipDate: null, nextRun: '2026-10-31T18:00:00', lastRun: null, toCall: [],
    provider: 'test', ...overrides,
  };
}

describe('comingSaturday', () => {
  it('is today on a Saturday before 18:00, else the next Saturday', () => {
    expect(comingSaturday(new Date(2026, 9, 24, 10, 0))).toBe('2026-10-24');
    expect(comingSaturday(new Date(2026, 9, 24, 19, 0))).toBe('2026-10-31');
    expect(comingSaturday(new Date(2026, 9, 21, 9, 0))).toBe('2026-10-24');
    expect(comingSaturday(new Date(2026, 9, 25, 9, 0))).toBe('2026-10-31');
  });
});

describe('scheduleText', () => {
  it('says when the next run is, or why there is none', () => {
    expect(scheduleText(overview({}))).toBe('Every Saturday at 18:00. Next: Sat 31 Oct, 18:00.');
    expect(scheduleText(overview({ paused: true, nextRun: null }))).toBe('Saturday reminders are paused.');
    expect(scheduleText(overview({ automatic: false }))).toContain('switched off');
    expect(scheduleText(overview({ skipDate: '2026-10-24' }))).toContain('This Saturday is skipped');
  });
});

describe('runSummary', () => {
  it('lists only what happened', () => {
    expect(runSummary(run({}))).toBe('Sat 24 Oct 18:00 · 13 sent');
    expect(runSummary(run({ failed: 1, noPhone: 2, toCall: 3 }))).toBe(
      'Sat 24 Oct 18:00 · 13 sent · 1 failed · 2 without a phone · 3 members to call',
    );
  });

  it('gives the reason when nothing was sent', () => {
    expect(runSummary(run({ sent: 0, note: 'Nobody to remind' }))).toBe('Sat 24 Oct 18:00 · Nobody to remind');
    expect(runSummary(run({ status: 'BLOCKED', note: 'SMS balance KES 5 is below KES 20.' }))).toContain('balance KES 5');
    expect(runSummary(run({ status: 'RUNNING' }))).toContain('sending');
  });

  it('labels and colours a run', () => {
    expect(runLabel(run({}))).toBe('Saturday run · Done');
    expect(runLabel(run({ trigger: 'MANUAL', startedBy: 'Grace' }))).toBe('Sent by Grace · Done');
    expect(runPill(run({ failed: 2 }))).toBe('pill-loan');
    expect(runPill(run({ status: 'BLOCKED' }))).toBe('pill-bad');
  });
});
