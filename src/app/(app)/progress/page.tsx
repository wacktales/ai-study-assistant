import { Award, BarChart3, Clock, Flame, Target } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export default function ProgressPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">
          Progress & Analytics
        </h2>
        <p className="text-sm text-muted-foreground">
          Sample placeholder layout. All totals, charts, streaks, quiz scores,
          and achievements will be calculated from real user logs in Phase 5.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-primary" />
              Total Study Time
            </CardDescription>
            <CardTitle className="text-2xl">50 min</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            From sample sessions
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Flame className="h-4 w-4 text-amber-500" />
              Study Streak
            </CardDescription>
            <CardTitle className="text-2xl">3 days</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Placeholder preview
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Target className="h-4 w-4 text-emerald-500" />
              Daily Goal Rate
            </CardDescription>
            <CardTitle className="text-2xl">42%</CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={42} label="Daily goal completion rate" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Award className="h-4 w-4 text-primary" />
              Achievements
            </CardDescription>
            <CardTitle className="text-2xl">Phase 5</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Unlocked only by real recorded activity
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            Weekly & Subject Breakdown
          </CardTitle>
          <CardDescription>
            Real charts and session history will populate automatically once
            database persistence and Pomodoro session recording are active.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
