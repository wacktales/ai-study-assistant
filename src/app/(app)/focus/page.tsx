"use client";

import * as React from "react";
import {
  CheckCircle2,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Pencil,
  Timer,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { Progress } from "@/components/ui/progress";
import { FocusMonitoringPanel } from "@/components/focus/focus-monitoring-panel";
import { useTimer } from "@/components/providers/timer-provider";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { formatSecondsMMSS, getDurationForSessionType } from "@/lib/timer/pomodoro";
import { getTodayFocusMinutes, toLocalDateKey } from "@/lib/analytics/basic-stats";
import type { SessionType } from "@/types/study";

const SESSION_LABELS: Record<SessionType, string> = {
  focus: "Focus Session",
  short_break: "Short Break",
  long_break: "Long Break",
};

const TIMER_FIELDS = {
  focus: { secondsKey: "focusDurationSeconds", minutesKey: "focusMinutes", max: 180 },
  short_break: { secondsKey: "shortBreakDurationSeconds", minutesKey: "shortBreakMinutes", max: 60 },
  long_break: { secondsKey: "longBreakDurationSeconds", minutesKey: "longBreakMinutes", max: 90 },
} as const;

export default function FocusRoomPage() {
  const { workspace, loading, updatePreferences } = useWorkspace();
  const { showToast } = useToast();
  const [editingDuration, setEditingDuration] = React.useState(false);
  const [savingDuration, setSavingDuration] = React.useState(false);
  const {
    state,
    displaySeconds,
    plannedSeconds,
    start,
    pause,
    reset,
    switchSessionType,
    setSubjectId,
    setTaskId,
    completeEarly,
  } = useTimer();

  const subjects = workspace?.subjects ?? [];
  const tasks = (workspace?.tasks ?? []).filter((t) => !t.completed);
  const sessions = workspace?.studySessions ?? [];
  const dailyGoalMinutes = workspace?.preferences.dailyGoalMinutes ?? 120;
  const todayMinutes = getTodayFocusMinutes(sessions);
  const todayKey = toLocalDateKey();
  const todaySessions = sessions.filter(
    (s) => toLocalDateKey(new Date(s.startedAt)) === todayKey,
  );

  const elapsedSeconds = Math.max(0, plannedSeconds - displaySeconds);

  const durationField = TIMER_FIELDS[state.sessionType];
  const canEditDuration = state.status === "idle" && !loading && Boolean(workspace);
  const timerText = "font-mono text-6xl font-bold tracking-tight sm:text-7xl";

  async function saveDuration(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingDuration || !canEditDuration) return;

    const form = new FormData(event.currentTarget);
    const minutes = Number(form.get("minutes"));
    const seconds = Number(form.get("seconds"));
    const total = minutes * 60 + seconds;
    if (!Number.isInteger(minutes) || minutes < 0 ||
        !Number.isInteger(seconds) || seconds < 0 || seconds > 59 ||
        total < 1 || total > durationField.max * 60) {
      showToast({
        title: `Enter a duration from 00:01 to ${formatSecondsMMSS(durationField.max * 60)}`,
        type: "error",
      });
      return;
    }

    setSavingDuration(true);
    try {
      await updatePreferences({
        [durationField.minutesKey]: Math.max(1, Math.ceil(total / 60)),
        ...(seconds !== 0 || workspace?.preferences[durationField.secondsKey] != null
          ? { [durationField.secondsKey]: seconds === 0 ? null : total }
          : {}),
      });
      setEditingDuration(false);
      showToast({ title: "Timer duration saved", type: "success" });
    } catch {
      showToast({ title: "Could not save timer duration", type: "error" });
    } finally {
      setSavingDuration(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-tight">Focus Room</h2>
          <p className="text-sm text-muted-foreground">
            Drift-free Pomodoro workspace. Completed sessions save automatically
            and count toward your daily study goal.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">
            {formatSecondsMMSS(workspace ? getDurationForSessionType("focus", workspace.preferences) : 1500)} Focus ·{" "}
            {formatSecondsMMSS(workspace ? getDurationForSessionType("short_break", workspace.preferences) : 300)} Break
          </Badge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Pomodoro Timer */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Timer className="h-5 w-5 text-primary" />
                {SESSION_LABELS[state.sessionType]}
              </CardTitle>
              <div className="flex gap-1.5">
                {(["focus", "short_break", "long_break"] as const).map(
                  (mode) => (
                    <Button
                      key={mode}
                      size="sm"
                      variant={state.sessionType === mode ? "default" : "outline"}
                      disabled={state.status === "running" || editingDuration}
                      onClick={() => switchSessionType(mode)}
                    >
                      {SESSION_LABELS[mode]}
                    </Button>
                  ),
                )}
              </div>
            </div>
            <CardDescription>
              The study timer always operates independently of webcam monitoring.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Subject & Task Association */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="focus-subject"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Subject (Optional)
                </label>
                <Select
                  id="focus-subject"
                  value={state.subjectId ?? ""}
                  onChange={(e) => setSubjectId(e.target.value || null)}
                >
                  <option value="">General Study</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="focus-task"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Linked Task (Optional)
                </label>
                <Select
                  id="focus-task"
                  value={state.taskId ?? ""}
                  onChange={(e) => setTaskId(e.target.value || null)}
                >
                  <option value="">No specific task</option>
                  {tasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {/* Timer Clock & Progress */}
            <div className="flex flex-col items-center py-4 space-y-5">
              {editingDuration ? (
                <form
                  className="flex w-full max-w-xs flex-col items-center gap-3"
                  onSubmit={saveDuration}
                  onKeyDown={(event) => {
                    if (event.key === "Escape" && !savingDuration) setEditingDuration(false);
                  }}
                >
                  <fieldset className="grid w-full grid-cols-2 gap-2 text-center">
                    <legend className="mb-2 w-full text-sm font-medium">
                      {SESSION_LABELS[state.sessionType]} duration
                    </legend>
                    <label className="space-y-1 text-xs font-medium">
                      Minutes
                      <Input
                        name="minutes"
                        type="number"
                        min={0}
                        max={durationField.max}
                        step={1}
                        required
                        autoFocus
                        onFocus={(event) => event.currentTarget.select()}
                        defaultValue={Math.floor(plannedSeconds / 60)}
                        disabled={savingDuration}
                        className="h-auto px-2 py-2 text-center font-mono text-3xl font-bold"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-medium">
                      Seconds
                      <Input
                        name="seconds"
                        type="number"
                        min={0}
                        max={59}
                        step={1}
                        required
                        onFocus={(event) => event.currentTarget.select()}
                        defaultValue={plannedSeconds % 60}
                        disabled={savingDuration}
                        className="h-auto px-2 py-2 text-center font-mono text-3xl font-bold"
                      />
                    </label>
                  </fieldset>
                  <div className="flex gap-2">
                    <Button variant="outline" disabled={savingDuration} onClick={() => setEditingDuration(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={savingDuration || !canEditDuration}>
                      {savingDuration ? "Saving…" : "Save"}
                    </Button>
                  </div>
                </form>
              ) : canEditDuration ? (
                <button
                  type="button"
                  className="flex flex-col items-center gap-2 rounded-xl border border-border px-6 py-3 transition-colors hover:bg-muted"
                  onClick={() => setEditingDuration(true)}
                  aria-label={`Edit ${SESSION_LABELS[state.sessionType]} duration, currently ${formatSecondsMMSS(plannedSeconds)}`}
                >
                  <span className={timerText}>{formatSecondsMMSS(displaySeconds)}</span>
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    Edit time
                  </span>
                </button>
              ) : (
                <div aria-live="off" className={timerText}>{formatSecondsMMSS(displaySeconds)}</div>
              )}

              <div className="w-full max-w-md space-y-2">
                <Progress
                  value={elapsedSeconds}
                  max={plannedSeconds}
                  label="Current Pomodoro progress"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>
                    Completed focus blocks: {state.completedFocusCount}
                  </span>
                  <span>
                    Today: {todayMinutes} / {dailyGoalMinutes} min
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-3">
                {state.status !== "running" ? (
                  <Button size="lg" onClick={start} disabled={editingDuration}>
                    <Play className="h-4 w-4" />
                    {state.status === "paused" ? "Resume" : "Start"}
                  </Button>
                ) : (
                  <Button size="lg" variant="secondary" onClick={pause}>
                    <Pause className="h-4 w-4" />
                    Pause
                  </Button>
                )}

                <Button
                  size="lg"
                  variant="outline"
                  onClick={reset}
                  disabled={state.status === "idle"}
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset
                </Button>

                {state.status !== "idle" && (
                  <Button
                    size="lg"
                    variant="ghost"
                    onClick={() => void completeEarly()}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Finish & Save Now
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right Column: Live Focus Monitoring Dashboard (Phase 8) + Today's Sessions */}
        <div className="space-y-6">
          <FocusMonitoringPanel />

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Today&apos;s Recorded Sessions</CardTitle>
              <CardDescription>
                {todaySessions.length} session(s) logged today
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {todaySessions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Start a Pomodoro session to record your first study block today.
                </p>
              ) : (
                todaySessions.slice(0, 5).map((session) => {
                  const subj = subjects.find((s) => s.id === session.subjectId);
                  return (
                    <div
                      key={session.id}
                      className="flex items-center justify-between rounded-xl bg-muted/40 border border-border px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>
                          {subj?.name ?? "General"} (
                          {SESSION_LABELS[session.sessionType]})
                        </span>
                      </div>
                      <Badge variant="success">
                        {Math.max(1, Math.round(session.actualDurationSeconds / 60))}{" "}
                        min
                      </Badge>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
