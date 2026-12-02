import {
  playBreakOverJingle,
  playFocusCompleteJingle,
} from "@/lib/audio/sound-engine";

/**
 * Plays the Pomodoro completion sound. Uses a shared, re-used AudioContext so
 * the sound plays on every completion, not just the first one.
 */
export function playCompletionChime(
  kind: "focus_complete" | "break_complete" = "focus_complete",
): void {
  if (kind === "break_complete") {
    playBreakOverJingle();
  } else {
    playFocusCompleteJingle();
  }
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | "unsupported"
> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  if (Notification.permission === "granted") return "granted";
  return Notification.requestPermission();
}

export function sendBrowserNotification(title: string, body: string): void {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  try {
    new Notification(title, { body });
  } catch {
    // Some browser environments restrict Notification constructor; fail silently.
  }
}
