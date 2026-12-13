import { ReminderOverview, ReminderRun } from '../../../core/models/reminder.model';
import { formatShort, formatTime, isoDate } from '../../../utils/dates';
import { plural } from '../../../utils/format';

/**
 * The Saturday a "Skip this Saturday" applies to: today if it is Saturday before the 18:00 run, else the next one.
 * Works on the browser's clock; the desk is in Nairobi.
 */
export function comingSaturday(now: Date): string {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysAhead = (6 - day.getDay() + 7) % 7;
  if (daysAhead === 0 && now.getHours() >= 18) day.setDate(day.getDate() + 7);
  else day.setDate(day.getDate() + daysAhead);
  return isoDate(day);
}

/** The line under the panel heading: when the Saturday reminders go out, or why they don't. */
export function scheduleText(overview: ReminderOverview): string {
  if (!overview.automatic) return 'Saturday reminders are switched off on the server. You can still send them now.';
  if (overview.paused) return 'Saturday reminders are paused.';
  if (!overview.nextRun) return 'Every Saturday at 18:00.';
  const next = `${formatShort(overview.nextRun)}, ${formatTime(overview.nextRun)}`;
  return overview.skipDate ? `This Saturday is skipped. Next: ${next}.` : `Every Saturday at 18:00. Next: ${next}.`;
}

/** "Sat 24 Oct 18:00 · 13 sent · 1 failed · 2 without a phone · 3 to call" */
export function runSummary(run: ReminderRun): string {
  const when = `${formatShort(run.startedAt)} ${formatTime(run.startedAt)}`;
  if (run.status === 'RUNNING') return `${when} · sending…`;
  if (run.status === 'SKIPPED' || run.status === 'BLOCKED' || run.status === 'FAILED') {
    return `${when} · ${run.note ?? run.status.toLowerCase()}`;
  }
  if (run.sent === 0 && run.failed === 0 && run.note) return `${when} · ${run.note}`;
  const parts = [`${run.sent} sent`];
  if (run.failed) parts.push(`${run.failed} failed`);
  if (run.noPhone) parts.push(`${run.noPhone} without a phone`);
  if (run.optedOut) parts.push(`${run.optedOut} opted out`);
  if (run.toCall) parts.push(`${plural(run.toCall, 'member')} to call`);
  return `${when} · ${parts.join(' · ')}`;
}

export function runPill(run: ReminderRun): 'pill-ok' | 'pill-loan' | 'pill-bad' | 'pill-gold' {
  switch (run.status) {
    case 'DONE':
      return run.failed ? 'pill-loan' : 'pill-ok';
    case 'RUNNING':
      return 'pill-gold';
    case 'SKIPPED':
      return 'pill-loan';
    default:
      return 'pill-bad';
  }
}

export function runLabel(run: ReminderRun): string {
  const who = run.trigger === 'SCHEDULED' ? 'Saturday run' : `Sent by ${run.startedBy ?? 'staff'}`;
  const state = { RUNNING: 'Sending', DONE: 'Done', SKIPPED: 'Skipped', BLOCKED: 'Not sent', FAILED: 'Failed' }[run.status];
  return `${who} · ${state}`;
}
