"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Flame,
  FolderOpen,
  Play,
  Plus,
  Timer,
  Trophy,
} from "lucide-react";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/components/providers/workspace-provider";
import {
  formatCountdownLabel,
  getDaysUntilDate,
  toLocalDateKey,
} from "@/lib/analytics/basic-stats";
import { computeProgressMetrics } from "@/lib/analytics/progress-metrics";
import * as React from "react";

/* ── SVG Subject Artwork (matching Dribbble illustrated cards) ────────── */
function SubjectArtwork({ variant }: { variant: "rocket" | "design" | "default" }) {
  if (variant === "rocket") {
    return (
      <svg viewBox="0 0 320 140" className="w-full h-full object-cover" aria-hidden="true">
        <rect width="320" height="140" rx="0" fill="none" />
        <g transform="translate(160,70)">
          <path d="M0 -42 C-18 -20, -20 8, -14 26 L14 26 C20 8, 18 -20, 0 -42 Z" fill="#8B5CF6" />
          <path d="M0 -42 C8 -26, 12 -8, 10 26 L0 26 Z" fill="#A78BFA" opacity="0.45" />
          <circle cx="0" cy="-10" r="9" fill="#DDD6FE" />
          <circle cx="0" cy="-10" r="5" fill="#3B2B73" />
          <path d="M-15 12 L-26 28 L-12 24 Z" fill="#C084FC" />
          <path d="M15 12 L26 28 L12 24 Z" fill="#7C3AED" />
          <path d="M-8 26 L0 44 L8 26 Z" fill="#F59E0B" opacity="0.9" />
        </g>
        <circle cx="70" cy="132" r="28" fill="#312561" opacity="0.6" />
        <circle cx="220" cy="134" r="30" fill="#312561" opacity="0.6" />
      </svg>
    );
  }
  if (variant === "design") {
    return (
      <svg viewBox="0 0 320 140" className="w-full h-full object-cover" aria-hidden="true">
        <rect x="64" y="30" width="128" height="86" rx="8" fill="#4B2F1D" stroke="#F59E0B" strokeOpacity="0.25" />
        <rect x="76" y="42" width="52" height="6" rx="3" fill="#FBBF24" opacity="0.7" />
        <rect x="76" y="56" width="84" height="4" rx="2" fill="#FDE68A" opacity="0.3" />
        <rect x="136" y="18" width="114" height="94" rx="10" fill="#F59E0B" fillOpacity="0.16" stroke="#FBBF24" strokeOpacity="0.55" strokeWidth="1.5" />
        <rect x="150" y="34" width="86" height="62" rx="6" fill="#FEF3C7" fillOpacity="0.9" />
        <path d="M193 44 L208 68 L193 84 L178 68 Z" fill="#D97706" />
        <circle cx="193" cy="64" r="4" fill="#FEF3C7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 320 140" className="w-full h-full object-cover" aria-hidden="true">
      <path d="M40 96 Q 95 28, 160 72 T 280 42" fill="none" stroke="#818CF8" strokeWidth="2.5" strokeOpacity="0.7" />
      <circle cx="95" cy="54" r="6" fill="#6366F1" />
      <circle cx="160" cy="72" r="8" fill="#A5B4FC" />
      <circle cx="230" cy="58" r="5" fill="#818CF8" />
      <line x1="95" y1="54" x2="160" y2="72" stroke="#6366F1" strokeOpacity="0.4" />
      <line x1="160" y1="72" x2="230" y2="58" stroke="#6366F1" strokeOpacity="0.4" />
    </svg>
  );
}

/* ── Daily Goal Illustration ──────────────────────────────────────────── */
function DailyGoalIllustration() {
  return (
    <svg viewBox="0 0 240 120" className="w-48 h-24 sm:w-56 sm:h-28 shrink-0 select-none" aria-hidden="true">
      <rect x="26" y="22" width="54" height="32" rx="14" fill="#4C42D6" />
      <circle cx="43" cy="38" r="3" fill="#C7D2FE" />
      <circle cx="53" cy="38" r="3" fill="#C7D2FE" />
      <circle cx="63" cy="38" r="3" fill="#C7D2FE" />
      <rect x="196" y="76" width="22" height="34" rx="4" fill="#312E81" />
      <path d="M207 76 C198 56, 186 52, 186 52 C196 48, 206 60, 207 76 Z" fill="#14B8A6" />
      <path d="M207 76 C214 52, 228 46, 228 46 C224 58, 214 68, 207 76 Z" fill="#2DD4BF" />
      <circle cx="136" cy="38" r="14" fill="#F1C2A5" />
      <path d="M122 36 C122 23, 150 23, 150 37 C144 30, 128 30, 122 36 Z" fill="#1E1B4B" />
      <path d="M112 96 C112 64, 122 54, 136 54 C150 54, 160 64, 160 96 Z" fill="#E11D48" opacity="0.88" />
      <rect x="64" y="96" width="122" height="14" rx="4" fill="#3730A3" />
      <polygon points="84,96 122,96 116,66 78,66" fill="#CBD5E1" />
      <rect x="52" y="82" width="14" height="14" rx="3" fill="#FDE68A" />
    </svg>
  );
}

/* ── Weekly Activity Mini Chart (SVG, no dependencies) ────────────────── */
function WeeklyActivityChart({ data }: { data: { day: string; minutes: number }[] }) {
  const height = 160;
  const width = 400;
  const padLeft = 32;
  const padRight = 16;
  const padTop = 24;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const maxMin = Math.max(60, ...data.map((d) => d.minutes));

  const points = data.map((d, i) => ({
    x: padLeft + (i / Math.max(1, data.length - 1)) * plotW,
    y: padTop + plotH - (d.minutes / maxMin) * plotH,
    ...d,
  }));

  const linePath = points.reduce((acc, pt, idx) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`;
    const prev = points[idx - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, "");

  const areaPath = `${linePath} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`;

  const peakIdx = data.reduce((best, cur, i, arr) => (cur.minutes > arr[best].minutes ? i : best), 0);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" aria-label="Weekly study activity chart">
      <defs>
        <linearGradient id="weeklyArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5B4DF0" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#5B4DF0" stopOpacity="0.0" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((f, i) => {
        const y = padTop + plotH - f * plotH;
        return (
          <line key={i} x1={padLeft} y1={y} x2={width - padRight} y2={y} className="stroke-border" strokeWidth="1" />
        );
      })}
      <path d={areaPath} fill="url(#weeklyArea)" />
      <path d={linePath} fill="none" stroke="#6366F1" strokeWidth="2.4" strokeLinecap="round" />
      {points.map((pt, i) => (
        <g key={pt.day}>
          <circle cx={pt.x} cy={pt.y} r={i === peakIdx ? 5 : 3} fill={i === peakIdx ? "#818CF8" : "#E2E6F3"} stroke="#4F46E5" strokeWidth={i === peakIdx ? 2.5 : 1.5} />
          {i === peakIdx && (
            <g>
              <rect x={pt.x - 22} y={pt.y - 26} width="44" height="20" rx="8" fill="#1A1346" />
              <text x={pt.x} y={pt.y - 13} textAnchor="middle" className="fill-white text-[10px] font-semibold">
                {Math.round(pt.minutes / 60)}h {pt.minutes % 60}m
              </text>
            </g>
          )}
          <text x={pt.x} y={height - 6} textAnchor="middle" className="fill-muted-foreground text-[10px] font-medium">
            {pt.day}
          </text>
        </g>
      ))}
    </svg>
  );
}

/* ── Dashboard Page ───────────────────────────────────────────────────── */
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function buildCalendarDays(calYear: number, calMonth: number) {
  const firstOfMonth = new Date(calYear, calMonth, 1);
  const startWeekday = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(calYear, calMonth, 0).getDate();
  const cells: { dayNum: number; dateStr: string; inCurrentMonth: boolean }[] = [];
  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = daysInPrevMonth - i;
    const prevM = calMonth === 0 ? 11 : calMonth - 1;
    const prevY = calMonth === 0 ? calYear - 1 : calYear;
    cells.push({ dayNum: d, dateStr: `${prevY}-${String(prevM + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, inCurrentMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ dayNum: d, dateStr: `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, inCurrentMonth: true });
  }
  const remaining = (7 - (cells.length % 7)) % 7;
  for (let d = 1; d <= remaining; d++) {
    const nextM = calMonth === 11 ? 0 : calMonth + 1;
    const nextY = calMonth === 11 ? calYear + 1 : calYear;
    cells.push({ dayNum: d, dateStr: `${nextY}-${String(nextM + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, inCurrentMonth: false });
  }
  return cells;
}

export default function DashboardPage() {
  const { workspace, loading, updateTask } = useWorkspace();
  const [calMonth, setCalMonth] = React.useState(() => new Date().getMonth());
  const [calYear, setCalYear] = React.useState(() => new Date().getFullYear());

  const calendarDays = React.useMemo(
    () => buildCalendarDays(calYear, calMonth),
    [calYear, calMonth],
  );

  if (loading || !workspace) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
        </div>
      </div>
    );
  }

  const metrics = computeProgressMetrics(workspace);
  const dailyGoalMinutes = metrics.dailyGoalMinutes;
  const completedTodayMinutes = metrics.todayFocusMinutes;
  const goalPct = metrics.todayGoalPercentage;

  const pendingTasks = workspace.tasks.filter((t) => !t.completed);
  const focusDaysCount = metrics.currentStreakDays;

  const upcomingExams = [...workspace.examinations]
    .filter((e) => getDaysUntilDate(e.examDate) >= 0)
    .sort((a, b) => a.examDate.localeCompare(b.examDate));

  // Build subject cards for "Continue Learning"
  const subjectCards = workspace.subjects.slice(0, 3).map((subject, idx) => {
    const subjectSessions = workspace.studySessions.filter(
      (s) => s.subjectId === subject.id,
    );
    const totalMin = subjectSessions.reduce(
      (sum, s) => sum + Math.round(s.actualDurationSeconds / 60),
      0,
    );
    const subjectNotes = workspace.notes.filter(
      (n) => n.subjectId === subject.id,
    );
    const variants: ("rocket" | "design" | "default")[] = [
      "rocket",
      "default",
      "design",
    ];
    return {
      subject,
      totalMin,
      noteCount: subjectNotes.length,
      variant: variants[idx % 3],
      pct: Math.min(100, Math.round((totalMin / Math.max(1, dailyGoalMinutes * 7)) * 100)),
    };
  });

  // Weekly activity data from daily chart
  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const weeklyData = metrics.dailyChart.slice(-7).map((d, i) => ({
    day: dayNames[i] ?? d.label,
    minutes: d.minutes,
  }));
  const totalWeeklyMin = weeklyData.reduce((s, d) => s + d.minutes, 0);
  const totalWeeklySessions = workspace.studySessions.length;

  const todayKey = toLocalDateKey();

  // Days with exams or tasks
  const examDates = new Set(workspace.examinations.map((e) => e.examDate));
  const taskDates = new Set(workspace.tasks.filter((t) => t.dueDate).map((t) => t.dueDate!));
  const sessionDates = new Set(workspace.studySessions.map((s) => toLocalDateKey(new Date(s.startedAt))));

  function formatDuration(minutes: number): string {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  return (
    <div className="space-y-6">
      {/* ═══ Row 1: Continue Learning + Calendar ═══ */}
      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        {/* Continue Learning */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold tracking-tight">Continue Learning</h2>
            <Link href="/learning" className="text-xs font-medium text-primary hover:text-primary/80 inline-flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {subjectCards.length > 0 ? (
              subjectCards.map((card) => (
                <Card key={card.subject.id} className="overflow-hidden group">
                  <div className="relative h-[120px] overflow-hidden bg-gradient-to-br from-[#1B2252] via-[#161B42] to-[#0F132E]">
                    <SubjectArtwork variant={card.variant} />
                    <div className="absolute top-3 left-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/90 px-2.5 py-1 text-[11px] font-bold text-white tabular-nums">
                        {card.pct}%
                      </span>
                    </div>
                  </div>
                  <CardContent className="p-4 pt-3">
                    <p className="text-[11px] font-semibold text-primary uppercase tracking-wide mb-0.5">
                      {card.subject.code || card.subject.name}
                    </p>
                    <p className="text-sm font-semibold text-foreground leading-snug line-clamp-2">
                      {card.subject.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-1.5">
                      {card.noteCount} notes · {formatDuration(card.totalMin)} studied
                    </p>
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card className="col-span-full p-6 text-center">
                <p className="text-sm text-muted-foreground">
                  Add subjects in the Planner to see them here.
                </p>
                <Link href="/planner" className="mt-2 inline-block">
                  <Button size="sm">
                    <Plus className="h-3.5 w-3.5" /> Add Subject
                  </Button>
                </Link>
              </Card>
            )}
          </div>
        </div>

        {/* Calendar Widget */}
        <Card className="p-4 h-fit">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold">
              {MONTH_NAMES[calMonth]} {calYear}
            </h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (calMonth === 0) { setCalMonth(11); setCalYear((y) => y - 1); }
                  else setCalMonth((m) => m - 1);
                }}
                className="p-1 rounded-lg hover:bg-muted text-muted-foreground cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (calMonth === 11) { setCalMonth(0); setCalYear((y) => y + 1); }
                  else setCalMonth((m) => m + 1);
                }}
                className="p-1 rounded-lg hover:bg-muted text-muted-foreground cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] font-medium text-muted-foreground mb-1">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <span key={d} className="py-1">{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-1 text-center text-[12px]">
            {calendarDays.map((cell, i) => {
              const isToday = cell.dateStr === todayKey;
              const hasExam = examDates.has(cell.dateStr);
              const hasTask = taskDates.has(cell.dateStr);
              const hasSession = sessionDates.has(cell.dateStr);
              return (
                <div
                  key={i}
                  className={`relative py-1.5 rounded-lg ${
                    isToday
                      ? "bg-primary text-primary-foreground font-bold"
                      : cell.inCurrentMonth
                        ? "text-foreground"
                        : "text-muted-foreground/40"
                  }`}
                >
                  {cell.dayNum}
                  {(hasExam || hasTask || hasSession) && (
                    <div className="absolute bottom-0.5 left-1/2 -translate-x-1/2 flex gap-0.5">
                      {hasSession && <span className="h-1 w-1 rounded-full bg-primary" />}
                      {hasExam && <span className="h-1 w-1 rounded-full bg-destructive" />}
                      {hasTask && <span className="h-1 w-1 rounded-full bg-amber-500" />}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-3 mt-3 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-primary" /> Session</span>
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-destructive" /> Exam</span>
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Deadline</span>
          </div>
        </Card>
      </div>

      {/* ═══ Row 2: Weekly Activity + Achievements + Upcoming ═══ */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Weekly Activity */}
        <Card className="lg:col-span-5 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold">Weekly Activity</h3>
            <Badge variant="secondary" className="text-[10px]">This Week</Badge>
          </div>
          <WeeklyActivityChart data={weeklyData} />
          <div className="grid grid-cols-4 gap-3 mt-4 pt-4 border-t border-border">
            <div className="text-center">
              <p className="text-base font-bold tabular-nums">{formatDuration(totalWeeklyMin)}</p>
              <p className="text-[10px] text-muted-foreground">Total Time</p>
            </div>
            <div className="text-center">
              <p className="text-base font-bold tabular-nums">{workspace.subjects.length}</p>
              <p className="text-[10px] text-muted-foreground">Subjects</p>
            </div>
            <div className="text-center">
              <p className="text-base font-bold tabular-nums">{totalWeeklySessions}</p>
              <p className="text-[10px] text-muted-foreground">Sessions</p>
            </div>
            <div className="text-center">
              <p className="text-base font-bold tabular-nums flex items-center justify-center gap-1">
                <Flame className="h-3.5 w-3.5 text-amber-500" />
                {focusDaysCount} Days
              </p>
              <p className="text-[10px] text-muted-foreground">Streak</p>
            </div>
          </div>
        </Card>

        {/* Achievements */}
        <Card className="lg:col-span-3 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold">Achievements</h3>
            <Link href="/progress" className="text-[11px] font-medium text-primary hover:text-primary/80 inline-flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="flex-1 flex flex-col items-center justify-center text-center py-4">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
              <Trophy className="h-7 w-7 text-primary" />
            </div>
            <p className="text-sm font-bold">
              {metrics.achievements.filter((a) => a.unlocked).length > 0 ? "Keep it up!" : "Start studying!"}
            </p>
            <p className="text-xs text-muted-foreground mt-1 max-w-[200px]">
              {metrics.achievements.filter((a) => a.unlocked).length > 0
                ? "You're doing great and reaching your goals."
                : "Complete sessions to unlock achievements."}
            </p>
            <div className="w-full mt-3">
              <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                <span>Progress</span>
                <span>{Math.round((metrics.achievements.filter((a) => a.unlocked).length / Math.max(1, metrics.achievements.length)) * 100)}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.round((metrics.achievements.filter((a) => a.unlocked).length / Math.max(1, metrics.achievements.length)) * 100)}%` }} />
              </div>
            </div>
          </div>
        </Card>

        {/* Upcoming */}
        <Card className="lg:col-span-4 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold">Upcoming</h3>
            <Link href="/planner" className="text-[11px] font-medium text-primary hover:text-primary/80 inline-flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-3">
            {pendingTasks.length === 0 && upcomingExams.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                No upcoming tasks or exams. Add them in the Planner.
              </p>
            ) : (
              <>
                {pendingTasks.slice(0, 3).map((task) => {
                  const subject = workspace.subjects.find((s) => s.id === task.subjectId);
                  return (
                    <div key={task.id} className="flex items-start gap-3 p-3 rounded-xl bg-muted/40 border border-border">
                      <button
                        type="button"
                        className="mt-0.5 cursor-pointer text-muted-foreground hover:text-primary"
                        aria-label={`Toggle task: ${task.title}`}
                        onClick={() => void updateTask(task.id, { completed: !task.completed })}
                      >
                        {task.completed ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <Circle className="h-4 w-4" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium truncate">{task.title}</p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {subject?.name ?? "General"} {task.dueDate ? `· Due ${task.dueDate}` : ""}
                        </p>
                      </div>
                      <Badge variant={task.priority === "high" ? "destructive" : task.priority === "medium" ? "warning" : "secondary"}>
                        {task.priority}
                      </Badge>
                    </div>
                  );
                })}
                {upcomingExams.slice(0, 2).map((exam) => (
                  <div key={exam.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/40 border border-border">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-destructive/10 shrink-0">
                      <CalendarDays className="h-4 w-4 text-destructive" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">{exam.title}</p>
                      <p className="text-[11px] text-muted-foreground truncate">{exam.examDate}{exam.location ? ` · ${exam.location}` : ""}</p>
                    </div>
                    <Badge>{formatCountdownLabel(getDaysUntilDate(exam.examDate))}</Badge>
                  </div>
                ))}
              </>
            )}
          </div>
        </Card>
      </div>

      {/* ═══ Row 3: Daily Goal Banner ═══ */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#231F82] via-[#2D27A3] to-[#3C2FC9] p-5 md:p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex-1 space-y-2">
            <p className="text-xs font-semibold text-indigo-300">Daily Goal</p>
            <h2 className="text-lg font-bold text-white">Learn a little every day</h2>
            <p className="text-xs text-indigo-200/80">
              You&apos;re on a {focusDaysCount}-day streak. Keep momentum steady.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <Link href="/focus">
                <Button size="sm" className="bg-white text-[#231F82] hover:bg-indigo-50">
                  <Play className="w-3 h-3 fill-current" /> Start Focus Session
                </Button>
              </Link>
              <Link href="/settings" className="text-xs font-medium text-indigo-200 hover:text-white">
                Adjust goal
              </Link>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <p className="text-xs text-indigo-200/80">Today&apos;s Progress</p>
            <p className="text-sm font-semibold tabular-nums text-white">
              {formatDuration(completedTodayMinutes)} / {formatDuration(dailyGoalMinutes)}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <div className="w-32 h-2 rounded-full bg-indigo-950/60 overflow-hidden">
                <div className="h-full rounded-full bg-teal-400 transition-all" style={{ width: `${goalPct}%` }} />
              </div>
              <span className="text-xs tabular-nums font-semibold text-white">{goalPct}%</span>
            </div>
          </div>
          <div className="hidden md:block shrink-0">
            <DailyGoalIllustration />
          </div>
        </div>
      </div>

      {/* ═══ Row 4: Recent Sessions + Quick Actions ═══ */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold">Recent Study Sessions</h3>
            <Link href="/progress" className="text-[11px] font-medium text-primary hover:text-primary/80 inline-flex items-center gap-1">
              Analytics <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-2.5">
            {workspace.studySessions.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">
                No completed sessions yet. Launch the Focus Room to log your first study block.
              </p>
            ) : (
              workspace.studySessions.slice(0, 4).map((session) => {
                const subj = workspace.subjects.find((s) => s.id === session.subjectId);
                return (
                  <div key={session.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-muted/40 border border-border">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 shrink-0">
                        <Clock className="h-4 w-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">{subj?.name ?? "General Study"}</p>
                        <p className="text-[11px] text-muted-foreground truncate capitalize">{session.sessionType.replace("_", " ")}</p>
                      </div>
                    </div>
                    <Badge variant="success">{Math.max(1, Math.round(session.actualDurationSeconds / 60))} min</Badge>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold mb-3">Quick Actions</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Link href="/focus">
              <Button variant="outline" className="w-full justify-start h-auto py-3">
                <Timer className="h-5 w-5 text-primary shrink-0" />
                <div className="text-left">
                  <p className="text-xs font-semibold">Focus Session</p>
                  <p className="text-[11px] text-muted-foreground">Start a Pomodoro timer</p>
                </div>
              </Button>
            </Link>
            <Link href="/learning">
              <Button variant="outline" className="w-full justify-start h-auto py-3">
                <BookOpen className="h-5 w-5 text-primary shrink-0" />
                <div className="text-left">
                  <p className="text-xs font-semibold">My Learning</p>
                  <p className="text-[11px] text-muted-foreground">Notes, flashcards, quizzes</p>
                </div>
              </Button>
            </Link>
            <Link href="/planner">
              <Button variant="outline" className="w-full justify-start h-auto py-3">
                <CalendarDays className="h-5 w-5 text-primary shrink-0" />
                <div className="text-left">
                  <p className="text-xs font-semibold">Planner</p>
                  <p className="text-[11px] text-muted-foreground">Tasks and exam schedule</p>
                </div>
              </Button>
            </Link>
            <Link href="/learning?tab=materials">
              <Button variant="outline" className="w-full justify-start h-auto py-3">
                <FolderOpen className="h-5 w-5 text-primary shrink-0" />
                <div className="text-left">
                  <p className="text-xs font-semibold">Study Materials</p>
                  <p className="text-[11px] text-muted-foreground">
                    {(workspace.studyMaterials ?? []).length} uploaded file(s)
                  </p>
                </div>
              </Button>
            </Link>
          </div>
        </Card>
      </div>

      {/* ═══ Row 5: Study Materials Library Highlights ═══ */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-semibold">Study Materials & Suggested Review</h3>
            <p className="text-xs text-muted-foreground">
              {(workspace.studyMaterials ?? []).length} uploaded material(s) ·{" "}
              {(workspace.studyMaterials ?? []).filter((m) => !m.lastStudiedAt).length}{" "}
              not studied yet
            </p>
          </div>
          <Link
            href="/learning?tab=materials"
            className="text-[11px] font-medium text-primary hover:text-primary/80 inline-flex items-center gap-1"
          >
            Open Materials <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {(workspace.studyMaterials ?? []).length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/40 border border-border px-4 py-3 text-xs">
            <span className="text-muted-foreground">
              Upload a PDF, Word (.docx), PowerPoint (.pptx), TXT, or Markdown file to generate notes, flashcards, quizzes, and study tasks.
            </span>
            <Link href="/learning?tab=materials">
              <Button size="sm">Upload Material</Button>
            </Link>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {(workspace.studyMaterials ?? []).slice(0, 3).map((mat) => (
              <Link
                key={mat.id}
                href={`/learning?tab=materials&materialId=${mat.id}`}
                className="rounded-xl bg-muted/40 border border-border p-3 text-xs hover:bg-muted/70 transition-colors space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold truncate">{mat.title}</span>
                  <Badge variant={mat.lastStudiedAt ? "success" : "warning"}>
                    {mat.lastStudiedAt ? "Studied" : "Unread"}
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                  {mat.keyTopics.slice(0, 3).join(", ") || mat.fileName}
                </p>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
