import cron from 'node-cron';
import { processAlertsByFrequency } from './alertService';

const TZ = 'Asia/Dubai';

/**
 * Registers the saved-search alert cron jobs. Times are UAE local:
 *   - instant : every 15 minutes
 *   - daily   : 08:00 every day
 *   - weekly  : 08:00 every Monday
 * Each run is best-effort; failures are logged inside the service, never thrown.
 */
export function startAlertScheduler() {
  cron.schedule(
    '*/15 * * * *',
    () => void processAlertsByFrequency('instant'),
    { timezone: TZ }
  );

  cron.schedule(
    '0 8 * * *',
    () => void processAlertsByFrequency('daily'),
    { timezone: TZ }
  );

  cron.schedule(
    '0 8 * * 1',
    () => void processAlertsByFrequency('weekly'),
    { timezone: TZ }
  );

  console.log('🔔 Alert scheduler started (instant/15min, daily 08:00, weekly Mon 08:00 — Asia/Dubai).');
}
