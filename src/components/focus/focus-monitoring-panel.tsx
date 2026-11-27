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
import { WebcamPanel, type CameraStatus } from "./webcam-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useTimer } from "@/components/providers/timer-provider";
import { useToast } from "@/components/ui/toast";
import {
  createIdleTelemetrySnapshot,
  FocusVisionEngine,
} from "@/lib/ml/focus-vision-engine";
import {
  ML_CAPABILITY_DOCS,
  type FocusIndicatorStatus,
  type MLTelemetrySnapshot,
} from "@/lib/ml/types";
import {
  formatContributors,
  playDistractionAlarm,
} from "@/lib/ml/distraction-alarm";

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
  const { workspace, updatePreferences } = useWorkspace();
  const { setMonitoringReporter } = useTimer();
  const { showToast } = useToast();

  const mlFlags = React.useMemo(
    () =>
      workspace?.preferences.mlFeatureFlags ?? {
        faceDetection: true,
        eyeTracking: true,
        blinkDetection: true,
        headPose: true,
        drowsinessIndicator: true,
        handDetection: true,
        phoneDetection: true,
      },
    [workspace?.preferences.mlFeatureFlags],
  );

  const alarmPrefs = React.useMemo(
    () => ({
      enabled: workspace?.preferences.distractionAlarmEnabled ?? true,
      soundEnabled: workspace?.preferences.distractionAlarmSoundEnabled ?? true,
      sensitivity: workspace?.preferences.distractionAlarmSensitivity ?? "medium" as const,
    }),
    [
      workspace?.preferences.distractionAlarmEnabled,
      workspace?.preferences.distractionAlarmSoundEnabled,
      workspace?.preferences.distractionAlarmSensitivity,
    ],
  );

  const [cameraStatus, setCameraStatus] = React.useState<CameraStatus>("off");
  const [aiPaused, setAiPaused] = React.useState(false);
  const [showLimitations, setShowLimitations] = React.useState(false);
  const [telemetry, setTelemetry] = React.useState<MLTelemetrySnapshot>(() =>
    createIdleTelemetrySnapshot(),
  );

  const videoElRef = React.useRef<HTMLVideoElement | null>(null);
  const engineRef = React.useRef<FocusVisionEngine | null>(null);

  // Register aggregate monitoring reporter with TimerProvider (zero raw images stored)
  React.useEffect(() => {
    setMonitoringReporter(() => {
      const active = cameraStatus === "active" && !aiPaused;
      const summary = engineRef.current?.getSessionSummary() ?? null;
      return {
        enabled: active || (summary?.activeMonitoringSeconds ?? 0) > 0,
        summary:
          summary && summary.activeMonitoringSeconds > 0 ? summary : null,
      };
    });
    return () => setMonitoringReporter(null);
  }, [cameraStatus, aiPaused, setMonitoringReporter]);

  // Keep flags and alarm prefs synced with live engine
  React.useEffect(() => {
    engineRef.current?.updateFlags(mlFlags);
  }, [mlFlags]);

  React.useEffect(() => {
    engineRef.current?.updateAlarmPrefs(alarmPrefs);
  }, [alarmPrefs]);

  // Handle alarm sound playback from telemetry updates
  const prevAlarmLevelRef = React.useRef<string>("none");
  React.useEffect(() => {
    const prevLevel = prevAlarmLevelRef.current;
    const currentLevel = telemetry.alarmLevel;
    prevAlarmLevelRef.current = currentLevel;

    if (currentLevel === "alarm" && prevLevel !== "alarm") {
      // Show warning toast
      const contributorText = formatContributors(telemetry.alarmContributors);
      showToast({
        title: "⚠️ Distraction alert",
        description: `Multiple distraction signals detected: ${contributorText}. Consider refocusing.`,
        type: "error",
      });

      // Play alarm sound if enabled
      if (alarmPrefs.soundEnabled && alarmPrefs.enabled) {
        playDistractionAlarm();
      }
    } else if (currentLevel === "warning" && prevLevel === "none") {
      showToast({
        title: "Focus check",
        description:
          "Several distraction indicators building up. Try to refocus on your task.",
        type: "info",
      });
    }
  }, [telemetry.alarmLevel, telemetry.alarmContributors, alarmPrefs.soundEnabled, alarmPrefs.enabled, showToast]);

  // Start / stop local MediaPipe loop when camera becomes active or monitoring is paused
  React.useEffect(() => {
    const shouldRun = cameraStatus === "active" && !aiPaused;
    if (!shouldRun || !videoElRef.current) {
      engineRef.current?.stop();
      return;
    }

    const engine = new FocusVisionEngine(mlFlags, alarmPrefs, (snapshot) => {
      setTelemetry(snapshot);
    });

    engineRef.current = engine;
    void engine.start(videoElRef.current);

    return () => {
      engine.stop();
    };
  }, [cameraStatus, aiPaused, mlFlags, alarmPrefs]);

  // Determine alarm border styling
  const alarmBorderClass =
    telemetry.alarmLevel === "alarm"
      ? "border-red-500 dark:border-red-500 ring-1 ring-red-500/30"
      : telemetry.alarmLevel === "warning"
        ? "border-amber-500 dark:border-amber-500 ring-1 ring-amber-500/30"
        : "border-border";

  return (
    <WebcamPanel
      onVideoElementChange={(el) => {
        videoElRef.current = el;
      }}
      onStatusChange={(next) => {
        setCameraStatus(next);
        if (next === "off") {
          engineRef.current?.stop();
          setTelemetry(createIdleTelemetrySnapshot());
        }
      }}
    >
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
              onClick={() => setAiPaused((p) => !p)}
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
                    distractionAlarmSoundEnabled: !alarmPrefs.soundEnabled,
                  });
                }}
                title={alarmPrefs.soundEnabled ? "Mute alarm sound" : "Enable alarm sound"}
              >
                {alarmPrefs.soundEnabled ? (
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
