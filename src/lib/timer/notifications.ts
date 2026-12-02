let notificationAudioContext: AudioContext | undefined;

function getNotificationAudioContext() {
  if (typeof window === "undefined") return;
  const AudioContextClass =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (AudioContextClass && (!notificationAudioContext || notificationAudioContext.state === "closed")) {
    notificationAudioContext = new AudioContextClass();
  }
  return notificationAudioContext;
}

/** Unlock shared audio during a Start or Resume click. */
export function prepareNotificationAudio(): void {
  try {
    const context = getNotificationAudioContext();
    if (context && context.state !== "running") {
      void context.resume().catch(() => undefined);
    }
  } catch {
    // The browser may restrict Web Audio.
  }
}

type AlertTone = { frequency: number; delay: number; length: number };

async function playAlert(tones: AlertTone[], volume: number): Promise<void> {
  try {
    const context = getNotificationAudioContext();
    if (!context) return;
    if (context.state !== "running") await context.resume();

    const start = context.currentTime;
    for (const { frequency, delay, length } of tones) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      const onset = start + delay;
      oscillator.type = "triangle";
      oscillator.frequency.value = frequency;
      envelope.gain.setValueAtTime(0.001, onset);
      envelope.gain.exponentialRampToValueAtTime(volume, onset + 0.025);
      envelope.gain.exponentialRampToValueAtTime(0.001, onset + length);
      oscillator.connect(envelope);
      envelope.connect(context.destination);
      oscillator.onended = () => {
        oscillator.disconnect();
        envelope.disconnect();
      };
      oscillator.start(onset);
      oscillator.stop(onset + length);
    }
  } catch {
    // A browser policy or audio device may prevent playback.
  }
}

export function playCompletionChime(): Promise<void> {
  return playAlert([
    { frequency: 523.25, delay: 0, length: 0.14 },
    { frequency: 659.25, delay: 0.14, length: 0.14 },
    { frequency: 783.99, delay: 0.28, length: 0.17 },
    { frequency: 1046.5, delay: 0.48, length: 0.38 },
  ], 0.30);
}

export function playDistractionAlarm(): Promise<void> {
  return playAlert([
    { frequency: 880, delay: 0, length: 0.12 },
    { frequency: 880, delay: 0.20, length: 0.12 },
    { frequency: 1046.5, delay: 0.42, length: 0.18 },
  ], 0.22);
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
