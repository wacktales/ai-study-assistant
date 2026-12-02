"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Eye,
  Info,
  PauseCircle,
  PlayCircle,
  Smartphone,
  Volume2,
  VolumeX,
} from "lucide-react";
import { WebcamPanel } from "./webcam-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useMonitoring } from "@/components/providers/monitoring-provider";
import {
  ML_CAPABILITY_DOCS,
  type FocusIndicatorStatus,
} from "@/lib/ml/types";
import { formatContributors } from "@/lib/ml/distraction-alarm";

function badgeVariantForStatus(status: FocusIndicatorStatus) {
  switch (status) {
    case "focused_likely":
      return "success" as const;
    case "looking_away_possible":
    case "no_face_detected":
    case "low_confidence":
      return "secondary" as const;
    case "drowsiness_possible":
    case "phone_present_possible":
      return "warning" as const;
    default:
      return "outline" as const;
  }
}

export function FocusMonitoringPanel() {
  const { updatePreferences } = useWorkspace();
  const {
    status: monitoringStatus,
    aiPaused,
    telemetry,
    toggleAiPause,
    showFloatingPreview,
    setShowFloatingPreview,
  } = useMonitoring();

  const [showLimitations, setShowLimitations] = React.useState(false);

  // Read soundEnabled from workspace for the mute toggle
  const { workspace } = useWorkspace();
  const soundEnabled =
    workspace?.preferences.distractionAlarmSoundEnabled ?? true;

  const cameraStatus = monitoringStatus;

  // Determine alarm border styling
  const alarmBorderClass =
    telemetry.alarmLevel === "alarm"
      ? "border-red-500 dark:border-red-500 ring-1 ring-red-500/30"
      : telemetry.alarmLevel === "warning"
        ? "border-amber-500 dark:border-amber-500 ring-1 ring-amber-500/30"
        : "border-border";

  return (
    <WebcamPanel>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={showFloatingPreview}
          onChange={(event) => setShowFloatingPreview(event.target.checked)}
        />
        Show floating camera preview outside Focus Room
      </label>
      <p className="text-xs text-muted-foreground">
        Turn off the preview to start with a small, draggable camera tab. Alerts stay active.
      </p>
      {/* Live AI Indicators Section */}
      <div className="space-y-3 border-t border-border pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold">
            <Activity className="h-3.5 w-3.5 text-primary" />
            Focus Indicators (Estimates)
          </span>
          {cameraStatus === "active" && (
            <Button
              size="sm"
              variant="outline"
              onClick={toggleAiPause}
            >
              {aiPaused ? (
                <>
                  <PlayCircle className="h-3.5 w-3.5" />
                  Resume AI
                </>
              ) : (
                <>
                  <PauseCircle className="h-3.5 w-3.5" />
                  Pause AI
                </>
              )}
            </Button>
          )}
        </div>

        <div className={`rounded-xl border bg-muted/30 p-3 space-y-2 transition-colors ${alarmBorderClass}`}>
          <div className="flex items-center justify-between gap-2">
            <Badge variant={badgeVariantForStatus(telemetry.status)}>
              {aiPaused ? "AI Monitoring Paused" : telemetry.headline}
            </Badge>
            {telemetry.delegateUsed !== "none" && !aiPaused && (
              <span className="text-[11px] text-muted-foreground">
                {telemetry.delegateUsed} · ~{telemetry.fps} FPS
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {aiPaused
              ? "Focus indicators are paused. Your Pomodoro timer and camera preview remain unaffected."
              : telemetry.guidance}
          </p>

          {cameraStatus === "active" && !aiPaused && (
            <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-muted-foreground">
              <div className="rounded-lg bg-card px-2.5 py-1.5 border border-border">
                <span className="flex items-center gap-1 font-medium text-foreground">
                  <Eye className="h-3 w-3 text-primary" />
                  Blinks / EAR
                </span>
                <span>
                  {telemetry.faceEye.totalBlinks} blinks ·{" "}
                  {telemetry.faceEye.averageEar || "—"}
                </span>
              </div>
              <div className="rounded-lg bg-card px-2.5 py-1.5 border border-border">
                <span className="flex items-center gap-1 font-medium text-foreground">
                  <Smartphone className="h-3 w-3 text-primary" />
                  Head / Phone
                </span>
                <span>
                  {telemetry.faceEye.headPose
                    ? `Yaw ${telemetry.faceEye.headPose.yawDeg}°`
                    : "Pose n/a"}{" "}
                  ·{" "}
                  {telemetry.handPhone.phoneDetectedPossible
                    ? "Phone seen"
                    : "No phone"}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Distraction Alarm Warning Banner */}
        {telemetry.alarmLevel !== "none" && cameraStatus === "active" && !aiPaused && (
          <div
            className={`rounded-xl p-3 text-xs space-y-1.5 ${
              telemetry.alarmLevel === "alarm"
                ? "bg-red-500/10 border border-red-500/40 text-red-700 dark:text-red-300"
                : "bg-amber-500/10 border border-amber-500/40 text-amber-700 dark:text-amber-300"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-3.5 w-3.5" />
                {telemetry.alarmLevel === "alarm"
                  ? "Distraction Alert"
                  : "Focus Check"}
              </span>
              <button
                type="button"
                className="inline-flex items-center gap-1 opacity-70 hover:opacity-100 cursor-pointer"
                onClick={() => {
                  void updatePreferences({
                    distractionAlarmSoundEnabled: !soundEnabled,
                  });
                }}
                title={soundEnabled ? "Mute alarm sound" : "Enable alarm sound"}
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <p>{formatContributors(telemetry.alarmContributors)}</p>
            <p className="opacity-70">
              {telemetry.alarmLevel === "alarm"
                ? "Consider putting distractions aside and returning your attention to your study material."
                : "Some distraction signals are accumulating. Try to stay focused."}
            </p>
          </div>
        )}

        {/* Session Summary Counters */}
        {telemetry.sessionSummary.activeMonitoringSeconds > 0 && (
          <div className="rounded-xl border border-border p-3 text-xs space-y-1">
            <p className="font-medium">Current Session Monitoring Summary</p>
            <p className="text-muted-foreground">
              Active: {Math.round(telemetry.sessionSummary.activeMonitoringSeconds)}
              s · Looking away: {telemetry.sessionSummary.lookingAwayEvents} ·
              Fatigue prompts: {telemetry.sessionSummary.drowsinessIndicators} ·
              Phone notices: {telemetry.sessionSummary.phoneDetectedEvents}
              {telemetry.sessionSummary.alertEvents > 0 &&
                ` · Alerts: ${telemetry.sessionSummary.alertEvents}`}
            </p>
          </div>
        )}

        {/* Limitations & Settings Link */}
        <div className="flex items-center justify-between text-[11px]">
          <button
            type="button"
            onClick={() => setShowLimitations((v) => !v)}
            className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <Info className="h-3.5 w-3.5" />
            Model accuracy & limitations
            {showLimitations ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
          </button>
          <Link href="/settings" className="text-primary hover:underline">
            Toggle detectors
          </Link>
        </div>

        {showLimitations && (
          <div className="rounded-xl border border-border bg-card p-3 space-y-2 text-[11px] text-muted-foreground">
            {ML_CAPABILITY_DOCS.map((doc) => (
              <div key={doc.id}>
                <p className="font-semibold text-foreground">{doc.title}</p>
                <p>
                  {doc.model} — {doc.limitation}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </WebcamPanel>
  );
}
