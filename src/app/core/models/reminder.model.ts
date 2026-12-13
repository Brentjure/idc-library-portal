/** A member staff should call: their overdue book was already reminded the most times. */
export interface ReminderToCall {
  memberId: number;
  memberName: string;
  phone: string | null;
  title: string;
  dueDate: string;
  daysOverdue: number;
  remindersSent: number;
}

export type ReminderRunStatus = 'RUNNING' | 'DONE' | 'SKIPPED' | 'BLOCKED' | 'FAILED';

/** One reminder run: the Saturday job or "Send reminders now". */
export interface ReminderRun {
  id: number;
  trigger: 'SCHEDULED' | 'MANUAL';
  status: ReminderRunStatus;
  startedAt: string;
  finishedAt: string | null;
  /** Who pressed "Send reminders now"; null for the Saturday run. */
  startedBy: string | null;
  sent: number;
  failed: number;
  noPhone: number;
  optedOut: number;
  toCall: number;
  note: string | null;
}

/** The reminders panel on the Overdue tab (GET /reminders). */
export interface ReminderOverview {
  /** The Saturday run is switched on (server setting). */
  automatic: boolean;
  paused: boolean;
  /** A Saturday staff chose to skip (yyyy-MM-dd). */
  skipDate: string | null;
  /** Next Saturday run, Nairobi time; null when off or paused. */
  nextRun: string | null;
  lastRun: ReminderRun | null;
  toCall: ReminderToCall[];
  /** e.g. "Africa's Talking (sandbox)" or "log only (nothing sent)". */
  provider: string;
}

/** What "Send reminders now" would do (GET /reminders/preview). */
export interface ReminderPreview {
  members: number;
  books: number;
  sms: number;
  estimatedCost: number;
  noPhone: string[];
  optedOut: string[];
  toCall: ReminderToCall[];
  /** KES; null when the provider can't tell. */
  balance: number | null;
  provider: string;
  /** More members than one run may send; the rest wait for the next run. */
  overCap: boolean;
  cap: number;
}

export interface ReminderSettings {
  paused: boolean;
  skipDate: string | null;
}
