"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  GripVertical,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Smartphone,
  Square,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  useMonitoring,
  type MonitoringStatus,
} from "@/components/providers/monitoring-provider";
import type { FocusIndicatorStatus } from "@/lib/ml/types";

/** Pages where the floating monitor should appear */
const FLOAT_PAGES = ["/dashboard", "/learning", "/planner", "/progress"];

function statusBadgeVariant(status: FocusIndicatorStatus) {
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

function statusDotColor(mStatus: MonitoringStatus) {
  switch (mStatus) {
    case "active":
      return "bg-emerald-500";
    case "paused":
      return "bg-amber-500";
    default:
      return "bg-muted-foreground";
  }
}

export function FloatingMonitor() {
  const pathname = usePathname();
  const {
    status,
    aiPaused,
    telemetry,
    mirrored,
    toggleAiPause,
    togglePause,
    stopMonitoring,
    attachVideoElement,
    showFloatingPreview,
    setShowFloatingPreview,
  } = useMonitoring();

  const [showDetails, setShowDetails] = React.useState(false);
  const widgetRef = React.useRef<HTMLDivElement>(null);
  const dragOffset = React.useRef<{ x: number; y: number } | null>(null);
  const [position, setPosition] = React.useState<{ x: number; y: number } | null>(null);

  const shouldShow =
    (status === "active" || status === "paused") &&
    FLOAT_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  const clampPosition = React.useCallback((point: { x: number; y: number }) => {
    const widget = widgetRef.current;
    if (!widget) return point;
    const x = Math.max(8, Math.min(point.x, window.innerWidth - widget.offsetWidth - 8));
    const y = Math.max(8, Math.min(point.y, window.innerHeight - widget.offsetHeight - 8));
    return x === point.x && y === point.y ? point : { x, y };
  }, []);

  React.useEffect(() => {
    const widget = widgetRef.current;
    if (!shouldShow || !widget) return;
    const keepInView = () => setPosition((point) => point && clampPosition(point));
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(keepInView);
    observer?.observe(widget);
    window.addEventListener("resize", keepInView);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", keepInView);
      dragOffset.current = null;
    };
  }, [shouldShow, clampPosition]);

  function startDragging(event: React.PointerEvent<HTMLButtonElement>) {
    const bounds = widgetRef.current?.getBoundingClientRect();
    if (!bounds || event.button !== 0 || !event.isPrimary) return;
    dragOffset.current = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function drag(event: React.PointerEvent<HTMLButtonElement>) {
    const offset = dragOffset.current;
    if (!offset || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    setPosition(clampPosition({ x: event.clientX - offset.x, y: event.clientY - offset.y }));
  }

  function moveWithKeyboard(event: React.KeyboardEvent<HTMLButtonElement>) {
    const horizontal = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    const vertical = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
    if (!horizontal && !vertical) return;
    const bounds = widgetRef.current?.getBoundingClientRect();
    if (!bounds) return;
    event.preventDefault();
    setPosition(clampPosition({ x: bounds.left + horizontal * 24, y: bounds.top + vertical * 24 }));
  }

  if (!shouldShow) return null;

  // Distraction indicators to show
  const indicators: Array<{ label: string; icon: React.ReactNode }> = [];
  if (telemetry.faceEye.lookingAwayPossible) {
    indicators.push({
      label: "Looking away",
      icon: <EyeOff className="h-3 w-3" />,
    });
  }
  if (telemetry.faceEye.prolongedEyeClosureDetected) {
    indicators.push({
      label: "Eye closure",
      icon: <Eye className="h-3 w-3" />,
    });
  }
  if (telemetry.faceEye.drowsinessPossible) {
    indicators.push({
      label: "Drowsiness",
      icon: <AlertTriangle className="h-3 w-3" />,
    });
  }
  if (telemetry.handPhone.phoneDetectedPossible) {
    indicators.push({
      label: "Phone",
      icon: <Smartphone className="h-3 w-3" />,
    });
  }
  if (
    telemetry.handPhone.handNearFaceOrUpperFrame &&
    !telemetry.handPhone.phoneDetectedPossible
  ) {
    indicators.push({
      label: "Hand activity",
      icon: <span className="text-[10px]">✋</span>,
    });
  }
  if (telemetry.handPhone.gamingPostureDetected) {
    indicators.push({
      label: "Gaming posture",
      icon: <Smartphone className="h-3 w-3" />,
    });
  }

  const distractionCount =
    telemetry.sessionSummary.combinedDistractionIndicators;

  const alarmBorderClass =
    telemetry.alarmLevel === "alarm"
      ? "ring-2 ring-red-500/50"
      : telemetry.alarmLevel === "warning"
        ? "ring-2 ring-amber-500/50"
        : "";

  return (
    <div
      ref={widgetRef}
      data-floating-monitor
      data-minimized={!showFloatingPreview}
      style={position ? { left: position.x, top: position.y } : undefined}
      className={`fixed z-40 ${showFloatingPreview ? "w-72" : "w-auto"} max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-border bg-card shadow-2xl ${position ? "" : "bottom-4 right-4"} ${alarmBorderClass}`}
    >
      <div className={`flex items-center justify-between gap-1 bg-muted/30 px-2 ${showFloatingPreview ? "border-b border-border py-2" : "py-1"}`}>
        <Button
          variant="ghost"
          className="h-8 min-w-0 touch-none justify-start gap-1.5 px-1.5 text-xs cursor-grab active:cursor-grabbing"
          aria-label="Move floating camera with arrow keys"
          title="Drag to move, or use arrow keys"
          onPointerDown={startDragging}
          onPointerMove={drag}
          onLostPointerCapture={() => { dragOffset.current = null; }}
          onKeyDown={moveWithKeyboard}
        >
          <GripVertical className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className={`h-2 w-2 shrink-0 rounded-full ${statusDotColor(status)}`} aria-hidden="true" />
          {showFloatingPreview ? (
            <span className="truncate">
              {aiPaused ? "AI Paused" : status === "paused" ? "Camera Paused" : "Focus Monitor"}
            </span>
          ) : (
            <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
        </Button>
        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setShowFloatingPreview(!showFloatingPreview)}
            aria-expanded={showFloatingPreview}
            aria-label={showFloatingPreview ? "Minimize camera preview" : "Expand camera preview"}
            title={showFloatingPreview ? "Minimize camera preview" : "Expand camera preview"}
          >
            {showFloatingPreview ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </Button>
          {showFloatingPreview && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={stopMonitoring}
              aria-label="Stop monitoring"
              title="Stop monitoring"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {showFloatingPreview && (
        <>
          {/* Video Preview */}
          <div className="relative aspect-video bg-black">
            <video
              ref={attachVideoElement}
              muted
              playsInline
              className={`h-full w-full object-cover ${mirrored ? "-scale-x-100" : ""}`}
            />
            {status === "paused" && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white text-xs font-medium">
                Paused
              </div>
            )}

            {/* Status badge overlay */}
            <div className="absolute top-1.5 left-1.5">
              <Badge
                variant={statusBadgeVariant(telemetry.status)}
                className="text-[10px] px-1.5 py-0 shadow-sm"
              >
                {aiPaused ? "AI Off" : telemetry.headline}
              </Badge>
            </div>

            {/* Distraction count overlay */}
            {distractionCount > 0 && (
              <div className="absolute top-1.5 right-1.5">
                <Badge variant="warning" className="text-[10px] px-1.5 py-0 shadow-sm">
                  {distractionCount} flags
                </Badge>
              </div>
            )}
          </div>

          {/* Active Distraction Indicators */}
          {indicators.length > 0 && !aiPaused && (
            <div className="flex flex-wrap gap-1 px-3 py-1.5 border-b border-border">
              {indicators.map((ind) => (
                <span
                  key={ind.label}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 px-2 py-0.5 text-[10px] font-medium"
                >
                  {ind.icon}
                  {ind.label}
                </span>
              ))}
            </div>
          )}

          {/* Controls */}
          <div className="flex items-center justify-between px-3 py-2">
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={togglePause}
                title={status === "paused" ? "Resume camera" : "Pause camera"}
              >
                {status === "paused" ? (
                  <Play className="h-3.5 w-3.5" />
                ) : (
                  <Pause className="h-3.5 w-3.5" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={toggleAiPause}
                title={aiPaused ? "Resume AI analysis" : "Pause AI analysis"}
              >
                {aiPaused ? (
                  <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                ) : (
                  <Eye className="h-3.5 w-3.5 text-primary" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={stopMonitoring}
                title="Stop monitoring"
              >
                <Square className="h-3 w-3 text-red-500" />
              </Button>
            </div>

            <button
              type="button"
              className="inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground cursor-pointer"
              onClick={() => setShowDetails((v) => !v)}
            >
              Details
              {showDetails ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>
          </div>

          {/* Details panel (expanded) */}
          {showDetails && (
            <div className="px-3 pb-2.5 text-[10px] text-muted-foreground space-y-1 border-t border-border pt-2">
              <div className="grid grid-cols-2 gap-1.5">
                <span>
                  Blinks: {telemetry.faceEye.totalBlinks}
                </span>
                <span>
                  EAR: {telemetry.faceEye.averageEar || "—"}
                </span>
                <span>
                  Head:{" "}
                  {telemetry.faceEye.headPose
                    ? `Y${telemetry.faceEye.headPose.yawDeg}° P${telemetry.faceEye.headPose.pitchDeg}°`
                    : "n/a"}
                </span>
                <span>
                  Phone:{" "}
                  {telemetry.handPhone.phoneDetectedPossible ? "Detected" : "None"}
                </span>
              </div>
              {telemetry.sessionSummary.activeMonitoringSeconds > 0 && (
                <div className="pt-1 border-t border-border mt-1">
                  Active{" "}
                  {Math.round(telemetry.sessionSummary.activeMonitoringSeconds)}s ·
                  Away {telemetry.sessionSummary.lookingAwayEvents} ·
                  Phone {telemetry.sessionSummary.phoneDetectedEvents}
                  {telemetry.sessionSummary.alertEvents > 0 &&
                    ` · Alerts ${telemetry.sessionSummary.alertEvents}`}
                </div>
              )}
              <div className="text-[9px] opacity-60">
                {telemetry.delegateUsed !== "none" &&
                  `${telemetry.delegateUsed} · ~${telemetry.fps} FPS`}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
