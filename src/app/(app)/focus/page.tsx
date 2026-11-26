import { Camera, Pause, Play, RotateCcw, ShieldCheck, Timer } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function FocusRoomPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Focus Room</h2>
          <p className="text-sm text-muted-foreground">
            Distraction-free Pomodoro workspace. Live timer engine arrives in
            Phase 3; webcam and ML monitoring arrive in Phases 6–8.
          </p>
        </div>
        <Badge variant="secondary">25 min Focus · 5 min Break</Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Pomodoro Timer Panel */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Timer className="h-5 w-5 text-primary" />
              Pomodoro Timer (Preview)
            </CardTitle>
            <CardDescription>
              The study timer always operates independently of webcam monitoring.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center py-8 space-y-6">
            <div className="flex gap-2">
              <Badge>Focus Session</Badge>
              <Badge variant="secondary">Short Break</Badge>
              <Badge variant="secondary">Long Break</Badge>
            </div>
            <div className="font-mono text-6xl font-bold tracking-tight sm:text-7xl">
              25:00
            </div>
            <p className="text-sm text-muted-foreground">
              Selected Subject: AP Biology · Daily Goal: 50 / 120 min
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button size="lg" disabled title="Interactive timer enabled in Phase 3">
                <Play className="h-4 w-4" />
                Start (Phase 3)
              </Button>
              <Button size="lg" variant="outline" disabled>
                <Pause className="h-4 w-4" />
                Pause
              </Button>
              <Button size="lg" variant="ghost" disabled>
                <RotateCcw className="h-4 w-4" />
                Reset
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Privacy-First Webcam Monitoring Placeholder */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5 text-primary" />
              Focus Monitoring
            </CardTitle>
            <CardDescription>
              Optional on-device camera indicators (Phases 6–8)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex aspect-video items-center justify-center rounded-xl border border-dashed border-border bg-muted/40 p-4 text-center">
              <div className="space-y-2">
                <Camera className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">
                  Camera off by default. Webcam integration will be added in Phase
                  6 and local MediaPipe indicators in Phase 7.
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground space-y-1.5">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                Local-Only Privacy Guarantee
              </div>
              <p>
                Video frames stay inside your browser and are never uploaded or
                stored. You can pause monitoring anytime without stopping your timer.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
