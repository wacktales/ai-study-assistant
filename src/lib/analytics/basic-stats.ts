import type { StudySession } from "@/types/study";

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTodayFocusMinutes(
  sessions: StudySession[],
  todayKey: string = toLocalDateKey(),
): number {
  const totalSeconds = sessions
    .filter(
      (s) =>
        s.sessionType === "focus" &&
        toLocalDateKey(new Date(s.startedAt)) === todayKey,
    )
    .reduce((acc, s) => acc + s.actualDurationSeconds, 0);
  return Math.round(totalSeconds / 60);
}

export function getDaysUntilDate(
  isoDateStr: string,
  fromDate: Date = new Date(),
): number {
  const [y, m, d] = isoDateStr.split("-").map(Number);
  if (!y || !m || !d) return 0;
  const target = new Date(y, m - 1, d);
  const start = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate(),
  );
  return Math.round((target.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatCountdownLabel(days: number): string {
  if (days < 0) return `${Math.abs(days)}d ago`;
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}
