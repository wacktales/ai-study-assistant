"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Plus,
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
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/components/providers/workspace-provider";
import {
  formatCountdownLabel,
  getDaysUntilDate,
  getTodayFocusMinutes,
  toLocalDateKey,
} from "@/lib/analytics/basic-stats";

export default function DashboardPage() {
  const { workspace, loading, updateTask } = useWorkspace();

  if (loading || !workspace) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    );
  }

  const dailyGoalMinutes = workspace.preferences.dailyGoalMinutes;
  const completedTodayMinutes = getTodayFocusMinutes(workspace.studySessions);
  const goalPct =
    dailyGoalMinutes > 0
      ? Math.min(100, Math.round((completedTodayMinutes / dailyGoalMinutes) * 100))
      : 0;

  const pendingTasks = workspace.tasks.filter((t) => !t.completed);
  const completedTasksCount = workspace.tasks.filter((t) => t.completed).length;

  const upcomingExams = [...workspace.examinations]
    .filter((e) => getDaysUntilDate(e.examDate) >= 0)
    .sort((a, b) => a.examDate.localeCompare(b.examDate));

  const todayKey = toLocalDateKey();
  const focusDaysCount = new Set(
    workspace.studySessions
      .filter((s) => s.sessionType === "focus")
      .map((s) => toLocalDateKey(new Date(s.startedAt))),
  ).size;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            Welcome back, {workspace.profile.fullName}
          </h2>
          <p className="text-sm text-muted-foreground">
            {todayKey} · Your live study overview across focus sessions, tasks,
            and upcoming exams.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/focus">
            <Button>
              <Timer className="h-4 w-4" />
              Start Focus Session
            </Button>
          </Link>
          <Link href="/planner">
            <Button variant="outline">
              <Plus className="h-4 w-4" />
              Manage Planner
            </Button>
          </Link>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Daily Study Goal</CardDescription>
            <CardTitle className="text-2xl">
              {completedTodayMinutes} / {dailyGoalMinutes} min
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress
              value={completedTodayMinutes}
              max={dailyGoalMinutes}
              label="Daily study goal progress"
            />
            <p className="text-xs text-muted-foreground">
              {goalPct}% of today&apos;s target completed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending Tasks</CardDescription>
            <CardTitle className="text-2xl">{pendingTasks.length}</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-2 text-xs text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            <span>{completedTasksCount} completed total</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Upcoming Exams</CardDescription>
            <CardTitle className="text-2xl">{upcomingExams.length}</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-2 text-xs text-muted-foreground">
            <CalendarClock className="h-4 w-4 text-primary" />
            <span className="truncate">
              {upcomingExams[0]
                ? `Next: ${upcomingExams[0].title}`
                : "No upcoming exams"}
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Study Days</CardDescription>
            <CardTitle className="text-2xl flex items-center gap-2">
              <Flame className="h-5 w-5 text-amber-500" />
              {focusDaysCount} day{focusDaysCount === 1 ? "" : "s"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Based on recorded focus sessions
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Tasks List */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Current & Upcoming Tasks</CardTitle>
              <CardDescription>
                Check off completed work directly from your dashboard
              </CardDescription>
            </div>
            <Link href="/planner">
              <Button variant="ghost" size="sm">
                View All
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {workspace.tasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No tasks added yet. Visit the{" "}
                <Link href="/planner" className="text-primary hover:underline">
                  Planner
                </Link>{" "}
                to add assignments and study tasks.
              </div>
            ) : (
              workspace.tasks.slice(0, 6).map((task) => {
                const subject = workspace.subjects.find(
                  (s) => s.id === task.subjectId,
                );
                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border p-3.5"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        aria-label={`Toggle ${task.title}`}
                        onClick={() =>
                          void updateTask(task.id, {
                            completed: !task.completed,
                          })
                        }
                        className="cursor-pointer shrink-0"
                      >
                        {task.completed ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        ) : (
                          <Circle className="h-5 w-5 text-muted-foreground" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-sm font-medium truncate ${
                              task.completed
                                ? "line-through text-muted-foreground"
                                : ""
                            }`}
                          >
                            {task.title}
                          </span>
                          {task.isAssignment && (
                            <Badge variant="outline">Assignment</Badge>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground truncate">
                          {subject ? subject.name : "General"} · Due{" "}
                          {task.dueDate ?? "No date"}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={
                        task.priority === "high"
                          ? "destructive"
                          : task.priority === "medium"
                            ? "warning"
                            : "secondary"
                      }
                    >
                      {task.priority}
                    </Badge>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Right Column */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Exam Countdowns</CardTitle>
              <CardDescription>Upcoming test dates</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {upcomingExams.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No upcoming exams scheduled.
                </p>
              ) : (
                upcomingExams.slice(0, 4).map((exam) => (
                  <div
                    key={exam.id}
                    className="rounded-xl border border-border p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">
                        {exam.title}
                      </span>
                      <Badge>
                        {formatCountdownLabel(getDaysUntilDate(exam.examDate))}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {exam.examDate}
                      {exam.location ? ` · ${exam.location}` : ""}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Study Sessions</CardTitle>
              <CardDescription>Latest recorded blocks</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {workspace.studySessions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No completed sessions yet. Launch the Focus Room to log your
                  first study block.
                </p>
              ) : (
                workspace.studySessions.slice(0, 4).map((session) => {
                  const subject = workspace.subjects.find(
                    (s) => s.id === session.subjectId,
                  );
                  return (
                    <div
                      key={session.id}
                      className="flex items-center justify-between text-sm"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span className="truncate">
                          {subject?.name ?? "General Study"}
                        </span>
                      </div>
                      <Badge variant="success">
                        {Math.max(
                          1,
                          Math.round(session.actualDurationSeconds / 60),
                        )}{" "}
                        min
                      </Badge>
                    </div>
                  );
                })
              )}
              <Link href="/learning" className="block pt-1">
                <Button variant="outline" size="sm" className="w-full">
                  <BookOpen className="h-3.5 w-3.5" />
                  Open My Learning
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
