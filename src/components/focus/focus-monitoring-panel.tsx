"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Eye,
  Info,
  PauseCircle,
  PlayCircle,
  Smartphone,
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
  const { workspace } = useWorkspace();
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

  const [cameraStatus, setCameraStatus] = React.useState<CameraStatus>("off");
  const [aiPaused, setAiPaused] = React.useState(false);
  const [showLimitations, setShowLimitations] = React.useState(false);
  const [telemetry, setTelemetry] = React.useState<MLTelemetrySnapshot>(() =>
    createIdleTelemetrySnapshot(),
  );

  const videoElRef = React.useRef<HTMLVideoElement | null>(null);
  const engineRef = React.useRef<FocusVisionEngine | null>(null);
  const lastAlertAtRef = React.useRef<Record<string, number>>({});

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

  // Keep flags synced with live engine
  React.useEffect(() => {
    engineRef.current?.updateFlags(mlFlags);
  }, [mlFlags]);

  // Start / stop local MediaPipe loop when camera becomes active or monitoring is paused
  React.useEffect(() => {
    const shouldRun = cameraStatus === "active" && !aiPaused;
    if (!shouldRun || !videoElRef.current) {
      engineRef.current?.stop();
      return;
    }

    const engine = new FocusVisionEngine(mlFlags, (snapshot) => {
      setTelemetry(snapshot);

      // Gentle, cooldown-gated non-intrusive reminders (at most once per 45s per type)
      const now = Date.now();
      if (
        snapshot.status === "phone_present_possible" &&
        now - (lastAlertAtRef.current.phone ?? 0) > 45_000
      ) {
        lastAlertAtRef.current.phone = now;
        showToast({
          title: "Phone noticed in camera view",
          description:
            "If it's a calculator or reference, carry on. Otherwise you can set it aside until break.",
          type: "info",
        });
      } else if (
        snapshot.status === "drowsiness_possible" &&
        now - (lastAlertAtRef.current.drowsy ?? 0) > 60_000
      ) {
        lastAlertAtRef.current.drowsy = now;
        showToast({
          title: "Possible fatigue detected",
          description:
            "Consider resting your eyes or taking a short stretch break.",
          type: "info",
        });
      }
    });

    engineRef.current = engine;
    void engine.start(videoElRef.current);

    return () => {
      engine.stop();
    };
  }, [cameraStatus, aiPaused, mlFlags, showToast]);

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

        <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-2">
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

        {/* Session Summary Counters */}
        {telemetry.sessionSummary.activeMonitoringSeconds > 0 && (
          <div className="rounded-xl border border-border p-3 text-xs space-y-1">
            <p className="font-medium">Current Session Monitoring Summary</p>
            <p className="text-muted-foreground">
              Active: {Math.round(telemetry.sessionSummary.activeMonitoringSeconds)}
              s · Looking away: {telemetry.sessionSummary.lookingAwayEvents} ·
              Fatigue prompts: {telemetry.sessionSummary.drowsinessIndicators} ·
              Phone notices: {telemetry.sessionSummary.phoneDetectedEvents}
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
