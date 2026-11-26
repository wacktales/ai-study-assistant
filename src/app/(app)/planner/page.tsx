import { CalendarDays, CheckSquare, GraduationCap } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  SAMPLE_EXAMINATIONS,
  SAMPLE_SUBJECTS,
  SAMPLE_TASKS,
} from "@/lib/placeholder-data";

export default function PlannerPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Academic Planner</h2>
        <p className="text-sm text-muted-foreground">
          Tasks, assignments, calendar schedule, and examination countdowns.
          Full CRUD, calendar filtering, and reminders arrive in Phase 3.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckSquare className="h-5 w-5 text-primary" />
              Tasks & Assignments
            </CardTitle>
            <CardDescription>
              Prioritized coursework across your subjects
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {SAMPLE_TASKS.map((task) => {
              const subject = SAMPLE_SUBJECTS.find(
                (s) => s.id === task.subjectId,
              );
              return (
                <div
                  key={task.id}
                  className="flex items-center justify-between rounded-xl border border-border p-3.5"
                >
                  <div>
                    <p
                      className={`text-sm font-medium ${
                        task.completed ? "line-through text-muted-foreground" : ""
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {subject?.name ?? "General"} · Due {task.dueDate ?? "TBD"}
                    </p>
                  </div>
                  <Badge variant={task.completed ? "success" : "secondary"}>
                    {task.completed ? "Done" : task.priority}
                  </Badge>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="h-5 w-5 text-primary" />
                Exam Countdowns
              </CardTitle>
              <CardDescription>Upcoming test dates</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {SAMPLE_EXAMINATIONS.map((exam) => (
                <div
                  key={exam.id}
                  className="rounded-xl border border-border p-3 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{exam.title}</span>
                    <Badge>{exam.examDate}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{exam.notes}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-primary" />
                Calendar View
              </CardTitle>
              <CardDescription>
                Interactive monthly/weekly planner arrives in Phase 3.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>
    </div>
  );
}
