import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, output, signal } from '@angular/core';
import { AlertComponent } from '../../../components/alert/alert.component';
import { ConfirmDialogComponent } from '../../../components/confirm-dialog/confirm-dialog.component';
import { IconComponent } from '../../../components/icon/icon.component';
import { ToastService } from '../../../components/toast/toast.service';
import { errorMessage } from '../../../core/api/api-client.service';
import { RemindersApi } from '../../../core/api/reminders.api';
import { AuthService } from '../../../core/auth/auth.service';
import { ReminderOverview, ReminderPreview, ReminderRun } from '../../../core/models/reminder.model';
import { formatShort } from '../../../utils/dates';
import { formatPhone, plural } from '../../../utils/format';
import { comingSaturday, runLabel, runPill, runSummary, scheduleText } from './reminders';

const POLL_MS = 2000;
const POLL_LIMIT = 90;

/**
 * SMS reminders on the Overdue tab: when the Saturday run goes out, how the last run went, who to call, and, with
 * reminders.send, "Send reminders now" (after a preview), pause and skip.
 */
@Component({
  selector: 'app-reminders-panel',
  imports: [AlertComponent, ConfirmDialogComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reminders-panel.component.html',
})
export class RemindersPanelComponent implements OnDestroy {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(RemindersApi);
  private readonly toast = inject(ToastService);

  /** Reminders were sent: the register should reload. */
  readonly sent = output<void>();

  protected readonly overview = signal<ReminderOverview | null>(null);
  protected readonly preview = signal<ReminderPreview | null>(null);
  protected readonly confirmOpen = signal(false);
  protected readonly busy = signal(false);
  protected readonly running = signal(false);
  protected readonly error = signal('');
  protected readonly showCalls = signal(false);

  protected readonly canSend = computed(() => this.auth.can('reminders.send'));
  protected readonly schedule = computed(() => (this.overview() ? scheduleText(this.overview()!) : ''));
  protected readonly skippingThisWeek = computed(() => this.overview()?.skipDate === comingSaturday(new Date()));
  protected readonly confirmLabel = computed(() => {
    const p = this.preview();
    return p && p.sms > 0 ? `Send ${plural(p.sms, 'SMS', 'SMS')}` : '';
  });

  protected readonly runSummary = runSummary;
  protected readonly runLabel = runLabel;
  protected readonly runPill = runPill;
  protected readonly formatPhone = formatPhone;
  protected readonly formatShort = formatShort;
  protected readonly plural = plural;

  private pollTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    void this.load();
  }

  ngOnDestroy(): void {
    if (this.pollTimer) clearTimeout(this.pollTimer);
  }

  protected async load(): Promise<void> {
    try {
      const overview = await this.api.overview();
      this.overview.set(overview);
      this.error.set('');
      if (overview.lastRun?.status === 'RUNNING' && !this.running()) this.follow(overview.lastRun.id, 0);
    } catch (err) {
      this.error.set(errorMessage(err, 'Couldn’t load the reminders.'));
    }
  }

  /** Opens the preview: what would be sent, to whom, at what cost. */
  protected async openPreview(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      this.preview.set(await this.api.preview());
      this.confirmOpen.set(true);
    } catch (err) {
      this.toast.show(errorMessage(err, 'Couldn’t prepare the reminders. Please try again.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async send(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const run = await this.api.send();
      this.confirmOpen.set(false);
      this.running.set(true);
      this.overview.update((o) => (o ? { ...o, lastRun: run } : o));
      this.follow(run.id, 0);
    } catch (err) {
      this.confirmOpen.set(false);
      this.toast.show(errorMessage(err, 'Couldn’t start sending. Please try again.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async togglePause(): Promise<void> {
    const o = this.overview();
    if (!o) return;
    await this.saveSettings(!o.paused, o.skipDate, o.paused ? 'Saturday reminders are back on.' : 'Saturday reminders paused.');
  }

  protected async toggleSkip(): Promise<void> {
    const o = this.overview();
    if (!o) return;
    const saturday = comingSaturday(new Date());
    const skip = this.skippingThisWeek() ? null : saturday;
    await this.saveSettings(o.paused, skip, skip ? `No reminders on ${formatShort(saturday)}.` : 'This Saturday’s reminders are back on.');
  }

  private async saveSettings(paused: boolean, skipDate: string | null, done: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      this.overview.set(await this.api.saveSettings({ paused, skipDate }));
      this.toast.show(done);
    } catch (err) {
      this.toast.show(errorMessage(err, 'Couldn’t save. Please try again.'));
    } finally {
      this.busy.set(false);
    }
  }

  /** Checks the run every 2 seconds until it has finished, then says how it went. */
  private follow(runId: number, attempt: number): void {
    this.running.set(true);
    this.pollTimer = setTimeout(async () => {
      try {
        const run = (await this.api.runs(1)).find((r) => r.id === runId);
        if (run && run.status !== 'RUNNING') {
          this.finished(run);
          return;
        }
      } catch {
        // Try again on the next tick.
      }
      if (attempt < POLL_LIMIT) this.follow(runId, attempt + 1);
      else this.running.set(false);
    }, POLL_MS);
  }

  private finished(run: ReminderRun): void {
    this.running.set(false);
    this.toast.show(run.status === 'DONE' ? `Reminders: ${runSummary(run).split(' · ').slice(1).join(', ')}.` : runSummary(run));
    this.sent.emit();
    void this.load();
  }
}
