"use client";

import * as React from "react";
import {
  BookMarked,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  GraduationCap,
  Plus,
  Trash2,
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
import { Input, Select, Textarea } from "@/components/ui/input";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs } from "@/components/ui/tabs";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useToast } from "@/components/ui/toast";
import {
  formatCountdownLabel,
  getDaysUntilDate,
  toLocalDateKey,
} from "@/lib/analytics/basic-stats";
import { examSchema, subjectSchema, taskSchema } from "@/lib/validation/study";
import type { TaskPriority } from "@/types/study";

const SUBJECT_COLORS = [
  "#6366f1",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#06b6d4",
  "#8b5cf6",
];

export default function PlannerPage() {
  const {
    workspace,
    createSubject,
    deleteSubject,
    createTask,
    updateTask,
    deleteTask,
    createExamination,
    deleteExamination,
  } = useWorkspace();
  const { showToast } = useToast();

  const subjects = workspace?.subjects ?? [];
  const tasks = workspace?.tasks ?? [];
  const exams = workspace?.examinations ?? [];
  const materials = workspace?.studyMaterials ?? [];

  const [activeView, setActiveView] = React.useState("tasks");
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | "pending" | "completed" | "assignments"
  >("all");
  const [subjectFilter, setSubjectFilter] = React.useState<string>("all");

  // Task Modal
  const [taskModalOpen, setTaskModalOpen] = React.useState(false);
  const [taskTitle, setTaskTitle] = React.useState("");
  const [taskDescription, setTaskDescription] = React.useState("");
  const [taskSubjectId, setTaskSubjectId] = React.useState<string>("");
  const [taskPriority, setTaskPriority] =
    React.useState<TaskPriority>("medium");
  const [taskDueDate, setTaskDueDate] = React.useState("");
  const [taskIsAssignment, setTaskIsAssignment] = React.useState(false);
  const [taskMaterialId, setTaskMaterialId] = React.useState("");

  // Subject Modal
  const [subjectModalOpen, setSubjectModalOpen] = React.useState(false);
  const [subjectName, setSubjectName] = React.useState("");
  const [subjectCode, setSubjectCode] = React.useState("");
  const [subjectColor, setSubjectColor] = React.useState(SUBJECT_COLORS[0]);

  // Exam Modal
  const [examModalOpen, setExamModalOpen] = React.useState(false);
  const [examTitle, setExamTitle] = React.useState("");
  const [examSubjectId, setExamSubjectId] = React.useState("");
  const [examDate, setExamDate] = React.useState("");
  const [examLocation, setExamLocation] = React.useState("");
  const [examNotes, setExamNotes] = React.useState("");

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = React.useState<{
    kind: "task" | "subject" | "exam";
    id: string;
    label: string;
  } | null>(null);

  // Calendar state
  const [calendarMonth, setCalendarMonth] = React.useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayKey, setSelectedDayKey] = React.useState<string | null>(
    () => toLocalDateKey(),
  );

  const filteredTasks = tasks.filter((task) => {
    if (statusFilter === "pending" && task.completed) return false;
    if (statusFilter === "completed" && !task.completed) return false;
    if (statusFilter === "assignments" && !task.isAssignment) return false;
    if (subjectFilter !== "all" && task.subjectId !== subjectFilter)
      return false;
    return true;
  });

  const sortedExams = [...exams].sort((a, b) =>
    a.examDate.localeCompare(b.examDate),
  );

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    const parsed = taskSchema.safeParse({
      title: taskTitle,
      description: taskDescription,
      subjectId: taskSubjectId || null,
      priority: taskPriority,
      dueDate: taskDueDate || null,
      isAssignment: taskIsAssignment,
    });
    if (!parsed.success) {
      showToast({
        title: "Invalid task",
        description: parsed.error.issues[0]?.message,
        type: "error",
      });
      return;
    }
    await createTask({
      ...parsed.data,
      completed: false,
      sourceMaterialId: taskMaterialId || null,
    });
    setTaskTitle("");
    setTaskDescription("");
    setTaskDueDate("");
    setTaskIsAssignment(false);
    setTaskMaterialId("");
    setTaskModalOpen(false);
    showToast({ title: "Task added", type: "success" });
  }

  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    const parsed = subjectSchema.safeParse({
      name: subjectName,
      code: subjectCode,
      color: subjectColor,
    });
    if (!parsed.success) {
      showToast({
        title: "Invalid subject",
        description: parsed.error.issues[0]?.message,
        type: "error",
      });
      return;
    }
    await createSubject(parsed.data);
    setSubjectName("");
    setSubjectCode("");
    setSubjectModalOpen(false);
    showToast({ title: "Subject created", type: "success" });
  }

  async function handleCreateExam(e: React.FormEvent) {
    e.preventDefault();
    const parsed = examSchema.safeParse({
      title: examTitle,
      subjectId: examSubjectId || null,
      examDate,
      location: examLocation,
      notes: examNotes,
    });
    if (!parsed.success) {
      showToast({
        title: "Invalid exam details",
        description: parsed.error.issues[0]?.message,
        type: "error",
      });
      return;
    }
    await createExamination(parsed.data);
    setExamTitle("");
    setExamDate("");
    setExamLocation("");
    setExamNotes("");
    setExamModalOpen(false);
    showToast({ title: "Exam countdown added", type: "success" });
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    if (deleteTarget.kind === "task") await deleteTask(deleteTarget.id);
    if (deleteTarget.kind === "subject") await deleteSubject(deleteTarget.id);
    if (deleteTarget.kind === "exam") await deleteExamination(deleteTarget.id);
    showToast({ title: `Deleted "${deleteTarget.label}"`, type: "info" });
    setDeleteTarget(null);
  }

  // Calendar grid computation
  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const calendarCells: Array<{ day: number | null; key: string | null }> = [];
  for (let i = 0; i < firstWeekday; i++) {
    calendarCells.push({ day: null, key: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    calendarCells.push({ day: d, key });
  }

  const dayTasks = selectedDayKey
    ? tasks.filter((t) => t.dueDate === selectedDayKey)
    : [];
  const dayExams = selectedDayKey
    ? exams.filter((e) => e.examDate === selectedDayKey)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-tight">
            Academic Planner
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage subjects, assignments, due dates, calendar schedules, and
            examination countdowns.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setSubjectModalOpen(true)}>
            <BookMarked className="h-4 w-4" />
            Add Subject
          </Button>
          <Button variant="outline" onClick={() => setExamModalOpen(true)}>
            <GraduationCap className="h-4 w-4" />
            Add Exam
          </Button>
          <Button onClick={() => setTaskModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Task
          </Button>
        </div>
      </div>

      {/* Subjects Ribbon */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">
            Your Subjects ({subjects.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {subjects.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No subjects yet. Add subjects (e.g., Biology, Calculus II) to
              organize your tasks, notes, and focus sessions.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {subjects.map((subject) => (
                <div
                  key={subject.id}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: subject.color }}
                  />
                  <span>{subject.name}</span>
                  {subject.code && (
                    <span className="text-muted-foreground">
                      ({subject.code})
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label={`Delete subject ${subject.name}`}
                    onClick={() =>
                      setDeleteTarget({
                        kind: "subject",
                        id: subject.id,
                        label: subject.name,
                      })
                    }
                    className="text-muted-foreground hover:text-destructive cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Tabs
        activeTab={activeView}
        onChange={setActiveView}
        items={[
          { id: "tasks", label: "Tasks & Assignments", badge: tasks.length },
          { id: "calendar", label: "Calendar View" },
          { id: "exams", label: "Exam Countdowns", badge: exams.length },
        ]}
      />

      {activeView === "tasks" && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Tasks & Assignments</CardTitle>
              <CardDescription>
                Filter by completion status or subject
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Select
                aria-label="Filter tasks by status"
                className="w-40"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as
                      | "all"
                      | "pending"
                      | "completed"
                      | "assignments",
                  )
                }
              >
                <option value="all">All Tasks</option>
                <option value="pending">Pending</option>
                <option value="completed">Completed</option>
                <option value="assignments">Assignments Only</option>
              </Select>
              <Select
                aria-label="Filter tasks by subject"
                className="w-44"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
              >
                <option value="all">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            {filteredTasks.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="h-6 w-6" />}
                title="No matching tasks"
                description="Add a new task or assignment to track deadlines and link it to your Pomodoro focus sessions."
                action={
                  <Button onClick={() => setTaskModalOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Create Task
                  </Button>
                }
              />
            ) : (
              <div className="space-y-2.5">
                {filteredTasks.map((task) => {
                  const subj = subjects.find((s) => s.id === task.subjectId);
                  return (
                    <div
                      key={task.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-border p-3.5"
                    >
                      <button
                        type="button"
                        aria-label={
                          task.completed
                            ? `Mark ${task.title} incomplete`
                            : `Mark ${task.title} complete`
                        }
                        onClick={() =>
                          void updateTask(task.id, {
                            completed: !task.completed,
                          })
                        }
                        className="mt-0.5 text-primary cursor-pointer"
                      >
                        {task.completed ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        ) : (
                          <Circle className="h-5 w-5 text-muted-foreground" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-sm font-medium ${
                              task.completed
                                ? "line-through text-muted-foreground"
                                : ""
                            }`}
                          >
                            {task.title}
                          </span>
                          {task.linkedExamId && exams.some((exam) => exam.id === task.linkedExamId) && (
                            <Badge variant="outline">
                              Exam: {exams.find((exam) => exam.id === task.linkedExamId)?.title}
                            </Badge>
                          )}
                          {task.isAssignment && (
                            <Badge variant="outline">Assignment</Badge>
                          )}
                          {task.sourceMaterialId && (
                            <Badge variant="outline">
                              Material:{" "}
                              {materials.find(
                                (m) => m.id === task.sourceMaterialId,
                              )?.title ?? "Uploaded File"}
                            </Badge>
                          )}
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
                        {task.description && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {task.description}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-muted-foreground">
                          {subj?.name ?? "General"} · Due{" "}
                          {task.dueDate ?? "No due date"}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete task ${task.title}`}
                        onClick={() =>
                          setDeleteTarget({
                            kind: "task",
                            id: task.id,
                            label: task.title,
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeView === "calendar" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-primary" />
                {calendarMonth.toLocaleString("en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </CardTitle>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Previous month"
                  onClick={() =>
                    setCalendarMonth(new Date(year, month - 1, 1))
                  }
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Next month"
                  onClick={() =>
                    setCalendarMonth(new Date(year, month + 1, 1))
                  }
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground mb-2">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((cell, idx) => {
                  if (!cell.day || !cell.key) {
                    return <div key={`empty-${idx}`} className="h-16" />;
                  }
                  const hasTasks = tasks.some((t) => t.dueDate === cell.key);
                  const hasExams = exams.some((e) => e.examDate === cell.key);
                  const isSelected = selectedDayKey === cell.key;
                  const isToday = toLocalDateKey() === cell.key;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() => setSelectedDayKey(cell.key)}
                      className={`h-16 rounded-lg border p-1.5 text-left transition-colors cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? "border-primary bg-primary/10"
                          : "border-border hover:bg-muted/60"
                      }`}
                    >
                      <span
                        className={`text-xs font-medium ${
                          isToday ? "text-primary font-bold" : ""
                        }`}
                      >
                        {cell.day}
                      </span>
                      <div className="flex gap-1">
                        {hasTasks && (
                          <span className="h-2 w-2 rounded-full bg-indigo-500" />
                        )}
                        {hasExams && (
                          <span className="h-2 w-2 rounded-full bg-amber-500" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Schedule for {selectedDayKey ?? "Selected Day"}
              </CardTitle>
              <CardDescription>
                Tasks and exams due on this date
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {dayTasks.length === 0 && dayExams.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No tasks or exams scheduled for this date.
                </p>
              ) : (
                <>
                  {dayExams.map((exam) => (
                    <div
                      key={exam.id}
                      className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs"
                    >
                      <p className="font-semibold">Exam: {exam.title}</p>
                      {exam.location && (
                        <p className="text-muted-foreground">{exam.location}</p>
                      )}
                    </div>
                  ))}
                  {dayTasks.map((task) => (
                    <div
                      key={task.id}
                      className="rounded-lg border border-border p-2.5 text-xs"
                    >
                      <p className="font-medium">{task.title}</p>
                      <p className="text-muted-foreground">
                        Priority: {task.priority} ·{" "}
                        {task.completed ? "Completed" : "Pending"}
                      </p>
                    </div>
                  ))}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeView === "exams" && (
        <Card>
          <CardHeader>
            <CardTitle>Examination Countdowns</CardTitle>
            <CardDescription>
              Keep upcoming test dates visible so you can plan revision early
            </CardDescription>
          </CardHeader>
          <CardContent>
            {sortedExams.length === 0 ? (
              <EmptyState
                icon={<GraduationCap className="h-6 w-6" />}
                title="No examinations scheduled"
                description="Add your upcoming quizzes, midterms, or final exams to track countdowns automatically."
                action={
                  <Button onClick={() => setExamModalOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Add Examination
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {sortedExams.map((exam) => {
                  const days = getDaysUntilDate(exam.examDate);
                  const subj = subjects.find((s) => s.id === exam.subjectId);
                  return (
                    <div
                      key={exam.id}
                      className="rounded-xl border border-border p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-sm">{exam.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {subj?.name ?? "General"} · {exam.examDate}
                          </p>
                        </div>
                        <Badge
                          variant={
                            days < 0
                              ? "secondary"
                              : days <= 3
                                ? "destructive"
                                : "default"
                          }
                        >
                          {formatCountdownLabel(days)}
                        </Badge>
                      </div>
                      {exam.location && (
                        <p className="text-xs text-muted-foreground">
                          Location: {exam.location}
                        </p>
                      )}
                      {exam.notes && (
                        <p className="text-xs text-muted-foreground">
                          {exam.notes}
                        </p>
                      )}
                      <div className="flex justify-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setDeleteTarget({
                              kind: "exam",
                              id: exam.id,
                              label: exam.title,
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Add Task Dialog */}
      <Dialog
        open={taskModalOpen}
        onOpenChange={setTaskModalOpen}
        title="Add Task or Assignment"
      >
        <form onSubmit={handleCreateTask} className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="task-title" className="text-xs font-medium">
              Title
            </label>
            <Input
              id="task-title"
              placeholder="Complete Chapter 5 practice problems"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="task-desc" className="text-xs font-medium">
              Notes / Description
            </label>
            <Textarea
              id="task-desc"
              placeholder="Optional details..."
              value={taskDescription}
              onChange={(e) => setTaskDescription(e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="task-subject" className="text-xs font-medium">
                Subject
              </label>
              <Select
                id="task-subject"
                value={taskSubjectId}
                onChange={(e) => setTaskSubjectId(e.target.value)}
              >
                <option value="">General</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="task-priority" className="text-xs font-medium">
                Priority
              </label>
              <Select
                id="task-priority"
                value={taskPriority}
                onChange={(e) =>
                  setTaskPriority(e.target.value as TaskPriority)
                }
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="task-due" className="text-xs font-medium">
                Due Date
              </label>
              <Input
                id="task-due"
                type="date"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={taskIsAssignment}
              onChange={(e) => setTaskIsAssignment(e.target.checked)}
            />
            Mark as graded assignment
          </label>
          {materials.length > 0 && (
            <div className="space-y-1">
              <label htmlFor="task-material" className="text-xs font-medium">
                Link Study Material (Optional)
              </label>
              <Select
                id="task-material"
                value={taskMaterialId}
                onChange={(e) => setTaskMaterialId(e.target.value)}
              >
                <option value="">No linked material</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setTaskModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Task</Button>
          </div>
        </form>
      </Dialog>

      {/* Add Subject Dialog */}
      <Dialog
        open={subjectModalOpen}
        onOpenChange={setSubjectModalOpen}
        title="Add Subject"
      >
        <form onSubmit={handleCreateSubject} className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="subj-name" className="text-xs font-medium">
              Subject Name
            </label>
            <Input
              id="subj-name"
              placeholder="AP Biology"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="subj-code" className="text-xs font-medium">
              Course Code (Optional)
            </label>
            <Input
              id="subj-code"
              placeholder="BIO-201"
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <span className="text-xs font-medium">Color Tag</span>
            <div className="flex gap-2">
              {SUBJECT_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Select color ${color}`}
                  onClick={() => setSubjectColor(color)}
                  className={`h-7 w-7 rounded-full cursor-pointer border-2 ${
                    subjectColor === color
                      ? "border-foreground scale-110"
                      : "border-transparent"
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setSubjectModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Create Subject</Button>
          </div>
        </form>
      </Dialog>

      {/* Add Exam Dialog */}
      <Dialog
        open={examModalOpen}
        onOpenChange={setExamModalOpen}
        title="Add Examination Countdown"
      >
        <form onSubmit={handleCreateExam} className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="exam-title" className="text-xs font-medium">
              Exam Title
            </label>
            <Input
              id="exam-title"
              placeholder="Calculus II Midterm"
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="exam-subject" className="text-xs font-medium">
                Subject
              </label>
              <Select
                id="exam-subject"
                value={examSubjectId}
                onChange={(e) => setExamSubjectId(e.target.value)}
              >
                <option value="">General</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="exam-date" className="text-xs font-medium">
                Exam Date
              </label>
              <Input
                id="exam-date"
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="exam-loc" className="text-xs font-medium">
              Location (Optional)
            </label>
            <Input
              id="exam-loc"
              placeholder="Room 204"
              value={examLocation}
              onChange={(e) => setExamLocation(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="exam-notes" className="text-xs font-medium">
              Study Scope / Notes
            </label>
            <Textarea
              id="exam-notes"
              placeholder="Chapters 1-4..."
              value={examNotes}
              onChange={(e) => setExamNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setExamModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Exam</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete ${deleteTarget?.kind ?? "item"}?`}
        description={`Are you sure you want to remove "${deleteTarget?.label ?? ""}"?`}
        confirmLabel="Delete"
        destructive
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
