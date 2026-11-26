import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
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
import {
  SAMPLE_EXAMINATIONS,
  SAMPLE_SESSIONS,
  SAMPLE_SUBJECTS,
  SAMPLE_TASKS,
} from "@/lib/placeholder-data";

export default function DashboardPage() {
  const dailyGoalMinutes = 120;
  const completedTodayMinutes = 50;
  const pendingTasks = SAMPLE_TASKS.filter((t) => !t.completed);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            Welcome back, Student
          </h2>
          <p className="text-sm text-muted-foreground">
            Phase 1 preview layout — live database sync arrives in Phase 2 and live
            session tracking in Phase 3.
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
              Add Task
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
              {Math.round((completedTodayMinutes / dailyGoalMinutes) * 100)}% of
              today&apos;s target completed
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
            <span>
              {SAMPLE_TASKS.filter((t) => t.completed).length} completed recently
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Upcoming Exams</CardDescription>
            <CardTitle className="text-2xl">
              {SAMPLE_EXAMINATIONS.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-2 text-xs text-muted-foreground">
            <CalendarClock className="h-4 w-4 text-primary" />
            <span>Next: {SAMPLE_EXAMINATIONS[1]?.title}</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Study Streak</CardDescription>
            <CardTitle className="text-2xl flex items-center gap-2">
              <Flame className="h-5 w-5 text-amber-500" />
              3 days
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Sample placeholder streak (computed from real logs in Phase 5)
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Upcoming Tasks */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Current & Upcoming Tasks</CardTitle>
              <CardDescription>
                Stay on top of assignments and revision items
              </CardDescription>
            </div>
            <Link href="/planner">
              <Button variant="ghost" size="sm">
                View Planner
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {SAMPLE_TASKS.map((task) => {
              const subject = SAMPLE_SUBJECTS.find(
                (s) => s.id === task.subjectId,
              );
              return (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-border p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-medium ${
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
            })}
          </CardContent>
        </Card>

        {/* Upcoming Exams & Recent Sessions */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Exam Countdowns</CardTitle>
              <CardDescription>Scheduled assessments</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {SAMPLE_EXAMINATIONS.map((exam) => (
                <div
                  key={exam.id}
                  className="rounded-xl border border-border p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{exam.title}</span>
                    <Badge>{exam.examDate}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {exam.location}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Study Sessions</CardTitle>
              <CardDescription>Sample activity log</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {SAMPLE_SESSIONS.map((session) => {
                const subject = SAMPLE_SUBJECTS.find(
                  (s) => s.id === session.subjectId,
                );
                return (
                  <div
                    key={session.id}
                    className="flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <span>{subject?.name ?? "Study Session"}</span>
                    </div>
                    <Badge variant="success">
                      {Math.round(session.actualDurationSeconds / 60)} min
                    </Badge>
                  </div>
                );
              })}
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
