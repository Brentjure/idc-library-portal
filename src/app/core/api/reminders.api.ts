import { Injectable, inject } from '@angular/core';
import { ReminderOverview, ReminderPreview, ReminderRun, ReminderSettings } from '../models/reminder.model';
import { ApiClient } from './api-client.service';

/** /api/v1/reminders: SMS reminders to members with overdue books. */
@Injectable({ providedIn: 'root' })
export class RemindersApi {
  private readonly api = inject(ApiClient);

  overview(): Promise<ReminderOverview> {
    return this.api.get('/reminders');
  }

  /** What sending now would do. Sends nothing. */
  preview(): Promise<ReminderPreview> {
    return this.api.get('/reminders/preview');
  }

  /** Starts sending in the background; poll runs() for the outcome. 409 while a run is going. */
  send(): Promise<ReminderRun> {
    return this.api.post('/reminders/send', {});
  }

  runs(limit = 5): Promise<ReminderRun[]> {
    return this.api.get('/reminders/runs', { limit });
  }

  saveSettings(settings: ReminderSettings): Promise<ReminderOverview> {
    return this.api.put('/reminders/settings', settings);
  }
}
