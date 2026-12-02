"use client";

import * as React from "react";
import {
  computeRemainingSeconds,
  createInitialPomodoroState,
  getDurationForSessionType,
  getNextSessionType,
  pauseTimer,
  resetTimer,
  startOrResumeTimer,
  type PomodoroState,
} from "@/lib/timer/pomodoro";
import {
  playCompletionChime,
  sendBrowserNotification,
} from "@/lib/timer/notifications";
import { installAudioUnlock, unlockAudio } from "@/lib/audio/sound-engine";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useToast } from "@/components/ui/toast";
import type { MonitoringSessionSummary, SessionType } from "@/types/study";

interface TimerContextValue {
  state: PomodoroState;
  displaySeconds: number;
  plannedSeconds: number;
  start: () => void;
  pause: () => void;
  reset: () => void;
  switchSessionType: (type: SessionType) => void;
  setSubjectId: (id: string | null) => void;
  setTaskId: (id: string | null) => void;
  completeEarly: () => Promise<void>;
  setMonitoringReporter: (
    reporter: (() => {
      enabled: boolean;
      summary: MonitoringSessionSummary | null;
    }) | null,
  ) => void;
}

const TimerContext = React.createContext<TimerContextValue | null>(null);

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const { workspace, recordStudySession } = useWorkspace();
  const { showToast } = useToast();

  const prefs = React.useMemo(
    () =>
      workspace?.preferences ?? {
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        longBreakInterval: 4,
        soundNotifications: true,
        browserNotifications: false,
      },
    [workspace?.preferences],
  );

  const [state, setState] = React.useState<PomodoroState>(() =>
    createInitialPomodoroState(prefs),
  );
  const [runningSeconds, setRunningSeconds] = React.useState<number>(
    prefs.focusMinutes * 60,
  );

  const idleDurationSeconds = getDurationForSessionType(
    state.sessionType,
    prefs,
  );
  const displaySeconds =
    state.status === "idle"
      ? idleDurationSeconds
      : state.status === "paused"
        ? state.remainingSeconds
        : runningSeconds;
  const plannedSeconds =
    state.status === "idle"
      ? idleDurationSeconds
      : state.plannedDurationSeconds;

  const monitoringReporterRef = React.useRef<
    (() => { enabled: boolean; summary: MonitoringSessionSummary | null }) | null
  >(null);

  // Let the browser allow our sounds after the user's first click/keypress.
  React.useEffect(() => {
    installAudioUnlock();
  }, []);

  const prefsRef = React.useRef(prefs);
  React.useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);

  const finalizeSession = React.useCallback(
    async (completedState: PomodoroState, completedNaturally: boolean) => {
      const nowMs = Date.now();
      const elapsedSeconds = completedNaturally
        ? completedState.plannedDurationSeconds
        : Math.max(
            1,
            completedState.plannedDurationSeconds -
              computeRemainingSeconds(completedState, nowMs),
          );

      const startedAtIso = new Date(
        completedState.startedAtMs ?? nowMs - elapsedSeconds * 1000,
      ).toISOString();

      const monitoringInfo = monitoringReporterRef.current?.() ?? {
        enabled: false,
        summary: null,
      };

      try {
        await recordStudySession({
          subjectId: completedState.subjectId,
          taskId: completedState.taskId,
          sessionType: completedState.sessionType,
          plannedDurationSeconds: completedState.plannedDurationSeconds,
          actualDurationSeconds: elapsedSeconds,
          startedAt: startedAtIso,
          endedAt: new Date(nowMs).toISOString(),
          completed: completedNaturally,
          monitoringEnabled: monitoringInfo.enabled,
          monitoringSummary: monitoringInfo.summary,
        });
      } catch {
        // Keep timer operational even if offline persistence fails
      }

      const currentPrefs = prefsRef.current;
      if (currentPrefs.soundNotifications) {
        playCompletionChime(
          completedState.sessionType === "focus"
            ? "focus_complete"
            : "break_complete",
        );
      }

      const nextType = getNextSessionType(
        completedState.sessionType,
        completedState.completedFocusCount,
        currentPrefs.longBreakInterval,
      );

      if (completedState.sessionType === "focus") {
        const msg =
          nextType === "long_break"
            ? "Great focus block! Time for a long break."
            : "Focus session recorded! Take a short break.";
        showToast({ title: "Focus Complete", description: msg, type: "success" });
        if (currentPrefs.browserNotifications) {
          sendBrowserNotification("Aqedivo — Focus Complete", msg);
        }
      } else {
        const msg = "Break finished! Ready for your next focus session.";
        showToast({ title: "Break Complete", description: msg, type: "info" });
        if (currentPrefs.browserNotifications) {
          sendBrowserNotification("Aqedivo — Break Over", msg);
        }
      }

      const nextDuration = getDurationForSessionType(nextType, currentPrefs);
      const nextCompletedFocus =
        completedState.sessionType === "focus"
          ? completedState.completedFocusCount + 1
          : completedState.completedFocusCount;

      setState({
        ...completedState,
        sessionType: nextType,
        status: "idle",
        plannedDurationSeconds: nextDuration,
        remainingSeconds: nextDuration,
        startedAtMs: null,
        targetEndAtMs: null,
        completedFocusCount: nextCompletedFocus,
      });
      setRunningSeconds(nextDuration);
    },
    [recordStudySession, showToast],
  );

  const finalizingRef = React.useRef(false);
  React.useEffect(() => {
    if (state.status !== "running") return;
    finalizingRef.current = false;

    const interval = window.setInterval(() => {
      const remaining = computeRemainingSeconds(state, Date.now());
      setRunningSeconds(remaining);
      if (remaining <= 0 && !finalizingRef.current) {
        finalizingRef.current = true;
        window.clearInterval(interval);
        void finalizeSession(state, true);
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [state, finalizeSession]);

  const value: TimerContextValue = {
    state,
    displaySeconds,
    plannedSeconds,

    start() {
      // Clicking Start is a user gesture: wake audio now so the end-of-session
      // sound is allowed to play later, even if the tab is in the background.
      unlockAudio();
      setState((prev) => {
        const synced =
          prev.status === "idle"
            ? {
                ...prev,
                plannedDurationSeconds: getDurationForSessionType(
                  prev.sessionType,
                  prefsRef.current,
                ),
                remainingSeconds: getDurationForSessionType(
                  prev.sessionType,
                  prefsRef.current,
                ),
              }
            : prev;
        const next = startOrResumeTimer(synced, Date.now());
        setRunningSeconds(next.remainingSeconds);
        return next;
      });
    },

    pause() {
      setState((prev) => {
        const next = pauseTimer(prev, Date.now());
        setRunningSeconds(next.remainingSeconds);
        return next;
      });
    },

    reset() {
      setState((prev) => {
        const next = resetTimer(prev, prefsRef.current);
        setRunningSeconds(next.remainingSeconds);
        return next;
      });
    },

    switchSessionType(type) {
      const duration = getDurationForSessionType(type, prefsRef.current);
      setState((prev) => ({
        ...prev,
        sessionType: type,
        status: "idle",
        plannedDurationSeconds: duration,
        remainingSeconds: duration,
        startedAtMs: null,
        targetEndAtMs: null,
      }));
      setRunningSeconds(duration);
    },

    setSubjectId(id) {
      setState((prev) => ({ ...prev, subjectId: id }));
    },

    setTaskId(id) {
      setState((prev) => ({ ...prev, taskId: id }));
    },

    async completeEarly() {
      if (state.status === "idle" && state.startedAtMs === null) return;
      await finalizeSession(state, false);
    },

    setMonitoringReporter(reporter) {
      monitoringReporterRef.current = reporter;
    },
  };

  return (
    <TimerContext.Provider value={value}>{children}</TimerContext.Provider>
  );
}

export function useTimer() {
  const ctx = React.useContext(TimerContext);
  if (!ctx) {
    throw new Error("useTimer must be used inside TimerProvider");
  }
  return ctx;
}
