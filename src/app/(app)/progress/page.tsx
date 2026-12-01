"use client";

import {
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  Target,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { computeProgressMetrics } from "@/lib/analytics/progress-metrics";

export default function ProgressPage() {
  const { workspace, loading } = useWorkspace();

  if (loading || !workspace) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      </div>
    );
  }

  const metrics = computeProgressMetrics(workspace);
  const maxDailyMinutes = Math.max(
    metrics.dailyGoalMinutes,
    ...metrics.dailyChart.map((d) => d.minutes),
    1,
  );
  const unlockedCount = metrics.achievements.filter((a) => a.unlocked).length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold tracking-tight">
          Progress & Analytics
        </h2>
        <p className="text-sm text-muted-foreground">
          Real statistics computed strictly from your recorded study sessions,
          completed tasks, flashcards, and quiz attempts.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-primary" />
              Total Focus Time
            </CardDescription>
            <CardTitle className="text-2xl">
              {metrics.totalFocusMinutes} min
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {metrics.weeklyFocusMinutes} min in the last 7 days
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Flame className="h-4 w-4 text-amber-500" />
              Study Streak
            </CardDescription>
            <CardTitle className="text-2xl">
              {metrics.currentStreakDays} day
              {metrics.currentStreakDays === 1 ? "" : "s"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Longest streak: {metrics.longestStreakDays} day
            {metrics.longestStreakDays === 1 ? "" : "s"}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Target className="h-4 w-4 text-emerald-500" />
              Today&apos;s Daily Goal
            </CardDescription>
            <CardTitle className="text-2xl">
              {metrics.todayGoalPercentage}%
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <Progress
              value={metrics.todayFocusMinutes}
              max={metrics.dailyGoalMinutes}
              label="Today's goal progress"
            />
            <p className="text-xs text-muted-foreground">
              {metrics.todayFocusMinutes} / {metrics.dailyGoalMinutes} min
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <GraduationCap className="h-4 w-4 text-primary" />
              Quiz Performance
            </CardDescription>
            <CardTitle className="text-2xl">
              {metrics.quizAveragePercentage !== null
                ? `${metrics.quizAveragePercentage}%`
                : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {metrics.quizAttemptsCount} attempt(s) · Tasks done:{" "}
            {metrics.completedTasksCount}/{metrics.totalTasksCount}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              Last 7 Days Study Time
            </CardTitle>
            <CardDescription>
              Daily recorded focus minutes compared against your{" "}
              {metrics.dailyGoalMinutes} min goal
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex h-52 items-end gap-3 pt-4">
              {metrics.dailyChart.map((point) => {
                const heightPct = Math.round(
                  (point.minutes / maxDailyMinutes) * 100,
                );
                return (
                  <div
                    key={point.dateKey}
                    className="flex flex-1 flex-col items-center gap-2 h-full justify-end"
                  >
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {point.minutes}m
                    </span>
                    <div className="w-full max-w-[44px] flex-1 flex items-end rounded-lg bg-muted/50 overflow-hidden">
                      <div
                        className="w-full rounded-t-lg bg-primary transition-all duration-300"
                        style={{
                          height: `${point.minutes > 0 ? Math.max(6, heightPct) : 0}%`,
                        }}
                        title={`${point.dateKey}: ${point.minutes} min`}
                      />
                    </div>
                    <span className="text-xs font-medium">{point.label}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Time by Subject</CardTitle>
            <CardDescription>Breakdown of recorded focus blocks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {metrics.subjectBreakdown.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Complete a Focus Room session to view subject-based statistics.
              </p>
            ) : (
              metrics.subjectBreakdown.map((item) => (
                <div key={item.subjectId ?? "general"} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="text-muted-foreground">
                      {item.minutes} min ({item.percentage}%)
                    </span>
                  </div>
                  <Progress value={item.percentage} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Study Materials Mastery & Revision */}
      {(metrics.materialsCount > 0 || metrics.topicsNeedingRevision.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" />
                Study Materials Mastery
              </CardTitle>
              <CardDescription>
                Materials studied: {metrics.materialsStudiedCount} /{" "}
                {metrics.materialsCount} · Topics studied:{" "}
                {metrics.topicsStudiedCount} / {metrics.totalTopicsCount}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {metrics.materialQuizStats.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Upload study materials to track topic completion and quiz performance.
                </p>
              ) : (
                metrics.materialQuizStats.map((stat) => (
                  <div
                    key={stat.materialId}
                    className="flex items-center justify-between rounded-xl bg-muted/40 border border-border px-3 py-2 text-xs"
                  >
                    <span className="font-medium truncate">{stat.title}</span>
                    <Badge
                      variant={
                        stat.averagePercentage !== null &&
                        stat.averagePercentage >= 75
                          ? "success"
                          : "secondary"
                      }
                    >
                      {stat.averagePercentage !== null
                        ? `${stat.averagePercentage}% avg (${stat.attemptsCount} quiz)`
                        : "No quiz yet"}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Topics Needing Revision
              </CardTitle>
              <CardDescription>
                Unstudied exam-relevant topics and low-recall flashcard decks
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {metrics.topicsNeedingRevision.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Great job — no urgent revision gaps flagged right now.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {metrics.topicsNeedingRevision.map((topic) => (
                    <Badge key={topic} variant="warning">
                      {topic}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Achievements & Session History */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-primary" />
              Achievements ({unlockedCount} / {metrics.achievements.length})
            </CardTitle>
            <CardDescription>
              Unlocked strictly from verified study milestones
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {metrics.achievements.map((ach) => (
              <div
                key={ach.id}
                className={`rounded-2xl border p-3.5 space-y-1 ${
                  ach.unlocked
                    ? "border-emerald-500/40 bg-emerald-500/5"
                    : "border-border opacity-80"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{ach.title}</span>
                  <Badge variant={ach.unlocked ? "success" : "secondary"}>
                    {ach.unlocked ? "Unlocked" : "Locked"}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {ach.description}
                </p>
                <p className="text-[11px] font-medium text-primary">
                  {ach.progressText}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              Study Session History
            </CardTitle>
            <CardDescription>
              Most recent {Math.min(10, workspace.studySessions.length)} logged
              sessions
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {workspace.studySessions.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No study sessions recorded yet.
              </p>
            ) : (
              workspace.studySessions.slice(0, 10).map((session) => {
                const subj = workspace.subjects.find(
                  (s) => s.id === session.subjectId,
                );
                return (
                  <div
                    key={session.id}
                    className="flex items-center justify-between rounded-xl bg-muted/40 border border-border px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-medium">
                        {subj?.name ?? "General Study"} ·{" "}
                        <span className="capitalize">
                          {session.sessionType.replace("_", " ")}
                        </span>
                      </p>
                      <p className="text-muted-foreground">
                        {new Date(session.startedAt).toLocaleString()}
                        {session.monitoringEnabled && session.monitoringSummary
                          ? ` · Monitored (${Math.round(session.monitoringSummary.activeMonitoringSeconds)}s, ${session.monitoringSummary.combinedDistractionIndicators} indicator(s))`
                          : ""}
                      </p>
                    </div>
                    <Badge variant={session.completed ? "success" : "secondary"}>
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
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
