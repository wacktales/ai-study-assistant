"use client";

import * as React from "react";
import {
  CheckCircle2,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Settings,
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
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { Progress } from "@/components/ui/progress";
import { FocusMonitoringPanel } from "@/components/focus/focus-monitoring-panel";
import { useTimer } from "@/components/providers/timer-provider";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { formatSecondsMMSS } from "@/lib/timer/pomodoro";
import { getTodayFocusMinutes, toLocalDateKey } from "@/lib/analytics/basic-stats";
import type { SessionType } from "@/types/study";

const SESSION_LABELS: Record<SessionType, string> = {
  focus: "Focus Session",
  short_break: "Short Break",
  long_break: "Long Break",
};

const TIMER_FIELDS = [
  { name: "focusMinutes", label: "Focus (minutes)", fallback: 25, max: 180 },
  { name: "shortBreakMinutes", label: "Short break (minutes)", fallback: 5, max: 60 },
  { name: "longBreakMinutes", label: "Long break (minutes)", fallback: 15, max: 90 },
] as const;

export default function FocusRoomPage() {
  const { workspace, loading, updatePreferences } = useWorkspace();
  const { showToast } = useToast();
  const [durationDialogOpen, setDurationDialogOpen] = React.useState(false);
  const [savingDurations, setSavingDurations] = React.useState(false);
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

  async function saveDurations(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const durations = new FormData(event.currentTarget);
    setSavingDurations(true);
    try {
      await updatePreferences({
        focusMinutes: Number(durations.get("focusMinutes")),
        shortBreakMinutes: Number(durations.get("shortBreakMinutes")),
        longBreakMinutes: Number(durations.get("longBreakMinutes")),
      });
      setDurationDialogOpen(false);
      showToast({ title: "Timer durations saved", type: "success" });
    } catch {
      showToast({ title: "Could not save timer durations", type: "error" });
    } finally {
      setSavingDurations(false);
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
            {workspace?.preferences.focusMinutes ?? 25}m Focus ·{" "}
            {workspace?.preferences.shortBreakMinutes ?? 5}m Break
          </Badge>
          <Button
            variant="outline"
            size="sm"
            disabled={loading || !workspace}
            onClick={() => setDurationDialogOpen(true)}
          >
            <Settings className="h-3.5 w-3.5" />
            Edit durations
          </Button>
        </div>
      </div>

      <Dialog
        title="Pomodoro durations"
        description="Changes apply to the next timer you start. A running or paused timer keeps its current duration."
        open={durationDialogOpen}
        onOpenChange={(open) => {
          if (!savingDurations) setDurationDialogOpen(open);
        }}
      >
        <form onSubmit={saveDurations} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {TIMER_FIELDS.map(({ name, label, fallback, max }) => (
              <div key={name} className="space-y-1">
                <label htmlFor={name} className="text-xs font-medium">{label}</label>
                <Input
                  id={name}
                  name={name}
                  type="number"
                  min={1}
                  max={max}
                  step={1}
                  required
                  defaultValue={workspace?.preferences[name] ?? fallback}
                  disabled={savingDurations}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={savingDurations} onClick={() => setDurationDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingDurations}>
              {savingDurations ? "Saving..." : "Save durations"}
            </Button>
          </div>
        </form>
      </Dialog>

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
                      disabled={state.status === "running"}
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
              <div
                aria-live="off"
                className="font-mono text-6xl font-bold tracking-tight sm:text-7xl"
              >
                {formatSecondsMMSS(displaySeconds)}
              </div>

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
                  <Button size="lg" onClick={start}>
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
