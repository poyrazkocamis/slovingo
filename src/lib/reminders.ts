/**
 * Reminders in Zlatko's voice + local notification support.
 * iOS only allows web notifications for Home-Screen PWAs served over HTTPS (iOS 16.4+),
 * so everything here is feature-detected and fails gracefully.
 */
import { MASCOT_NAME } from '../characters/names';
import { REMINDER_LINES } from './reminderLines';
const GLOSS = /\{([^|{}]+)\|[^{}]+\}/g; // {slovenian|english} markup, see components/Gloss.tsx

export { REMINDER_LINES };



export function reminderLine(seed = Date.now()): string {
  // stable for a few hours so the banner doesn't flicker between renders
  const slot = Math.floor(seed / (3 * 3600_000));
  return REMINDER_LINES[slot % REMINDER_LINES.length];
}

export type NotifySupport = 'granted' | 'denied' | 'default' | 'unsupported';

export function notifySupport(): NotifySupport {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported';
  return Notification.permission as NotifySupport;
}

export async function requestNotifications(): Promise<NotifySupport> {
  if (notifySupport() === 'unsupported') return 'unsupported';
  try {
    const res = await Notification.requestPermission();
    return res as NotifySupport;
  } catch {
    return 'unsupported';
  }
}

const LAST_KEY = 'slovingo-last-reminder';

/**
 * Called when the app goes to the background. If the learner hasn't practised today
 * and it's evening, show one local notification (max once per day).
 * Where the Notification Triggers API exists, schedule it for 19:00 instead.
 */
export async function maybeNotify(opts: { enabled: boolean; doneToday: boolean; today: string }) {
  if (!opts.enabled || opts.doneToday || notifySupport() !== 'granted') return;
  try {
    if (localStorage.getItem(LAST_KEY) === opts.today) return;
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return;
    const body = reminderLine().replace(GLOSS, '$1'); // notifications are plain text
    const at = new Date();
    at.setHours(19, 0, 0, 0);
    const Trigger = (window as unknown as { TimestampTrigger?: new (t: number) => unknown }).TimestampTrigger;
    if (Trigger && at.getTime() > Date.now()) {
      await reg.showNotification(`${MASCOT_NAME} misses you`, { body, tag: 'daily', icon: 'icon-192.png', showTrigger: new Trigger(at.getTime()) } as NotificationOptions);
    } else if (new Date().getHours() >= 17) {
      await reg.showNotification(`${MASCOT_NAME} misses you`, { body, tag: 'daily', icon: 'icon-192.png' });
    } else return;
    localStorage.setItem(LAST_KEY, opts.today);
  } catch {
    /* fail quietly: reminders are a nice-to-have */
  }
}
