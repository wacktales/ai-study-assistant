"use client";

import * as React from "react";
import {
  isCameraSupported,
  listVideoInputDevices,
  mapCameraError,
  stopMediaStream,
  type CameraDeviceOption,
} from "@/lib/webcam/camera-utils";
import {
  createIdleTelemetrySnapshot,
  FocusVisionEngine,
  type AlarmPreferences,
} from "@/lib/ml/focus-vision-engine";
import type { MLFeatureFlags, MLTelemetrySnapshot } from "@/lib/ml/types";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useTimer } from "@/components/providers/timer-provider";
import { useToast } from "@/components/ui/toast";
import { formatContributors } from "@/lib/ml/distraction-alarm";
import { playDistractionAlarm, prepareNotificationAudio } from "@/lib/timer/notifications";

export type MonitoringStatus =
  | "off"
  | "requesting"
  | "active"
  | "paused"
  | "error";

interface MonitoringContextValue {
  /** Current camera/monitoring status */
  status: MonitoringStatus;
  /** Error message when status === "error" */
  errorMsg: string | null;
  /** Available camera devices */
  devices: CameraDeviceOption[];
  /** Currently selected device ID */
  selectedDeviceId: string;
  /** Whether the preview is mirrored */
  mirrored: boolean;
  /** Whether AI analysis is paused (camera stays on) */
  aiPaused: boolean;
  showFloatingPreview: boolean;
  setShowFloatingPreview: (show: boolean) => void;
  /** Latest telemetry snapshot from the ML engine */
  telemetry: MLTelemetrySnapshot;
  /** Start camera monitoring */
  startMonitoring: (deviceIdOverride?: string) => void;
  /** Stop camera monitoring and release hardware */
  stopMonitoring: () => void;
  /** Toggle camera pause (keeps stream, pauses video element) */
  togglePause: () => void;
  /** Toggle AI analysis pause */
  toggleAiPause: () => void;
  /** Toggle mirror */
  toggleMirror: () => void;
  /** Switch camera device */
  switchCamera: (deviceId: string) => void;
  /** Refresh device list */
  refreshDevices: () => void;
  /**
   * Attach a video element to show the live preview.
   * Use as a callback ref so React detaches only the preview being removed.
   */
  attachVideoElement: React.RefCallback<HTMLVideoElement>;
  /** The hidden video element used for ML inference (always mounted) */
  hiddenVideoRef: React.RefObject<HTMLVideoElement | null>;
}

const MonitoringContext = React.createContext<MonitoringContextValue | null>(
  null,
);

function attachStreamToVideo(
  video: HTMLVideoElement | null,
  stream: MediaStream | null,
) {
  if (!video) return;
  if (video.srcObject === stream) return;
  video.srcObject = stream;
  if (stream) {
    void video.play().catch(() => {});
  }
}

export function MonitoringProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { workspace } = useWorkspace();
  const { setMonitoringReporter } = useTimer();
  const { showToast } = useToast();

  // ---- Refs (persist across page navigation) ----
  const streamRef = React.useRef<MediaStream | null>(null);
  const hiddenVideoRef = React.useRef<HTMLVideoElement | null>(null);
  const previewVideoRef = React.useRef<HTMLVideoElement | null>(null);
  const engineRef = React.useRef<FocusVisionEngine | null>(null);

  // ---- State ----
  const [status, setStatus] = React.useState<MonitoringStatus>("off");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [devices, setDevices] = React.useState<CameraDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = React.useState("");
  const [mirrored, setMirrored] = React.useState(true);
  const [aiPaused, setAiPaused] = React.useState(false);
  const [showFloatingPreview, setShowFloatingPreview] = React.useState(true);
  const [telemetry, setTelemetry] = React.useState<MLTelemetrySnapshot>(() =>
    createIdleTelemetrySnapshot(),
  );

  // ---- Derived preferences ----
  const mlFlags: MLFeatureFlags = React.useMemo(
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

  const alarmPrefs: AlarmPreferences = React.useMemo(
    () => ({
      enabled: workspace?.preferences.distractionAlarmEnabled ?? true,
      soundEnabled:
        workspace?.preferences.distractionAlarmSoundEnabled ?? true,
      sensitivity:
        workspace?.preferences.distractionAlarmSensitivity ?? "medium",
    }),
    [
      workspace?.preferences.distractionAlarmEnabled,
      workspace?.preferences.distractionAlarmSoundEnabled,
      workspace?.preferences.distractionAlarmSensitivity,
    ],
  );

  // ---- Keep engine prefs synced ----
  React.useEffect(() => {
    engineRef.current?.updateFlags(mlFlags);
  }, [mlFlags]);

  React.useEffect(() => {
    engineRef.current?.updateAlarmPrefs(alarmPrefs);
  }, [alarmPrefs]);

  // ---- Register monitoring reporter with TimerProvider ----
  React.useEffect(() => {
    setMonitoringReporter(() => {
      const active = status === "active" && !aiPaused;
      const summary = engineRef.current?.getSessionSummary() ?? null;
      return {
        enabled: active || (summary?.activeMonitoringSeconds ?? 0) > 0,
        summary:
          summary && summary.activeMonitoringSeconds > 0 ? summary : null,
      };
    });
    return () => setMonitoringReporter(null);
  }, [status, aiPaused, setMonitoringReporter]);

  // ---- Alarm sound/toast handler ----
  const prevAlarmLevelRef = React.useRef<string>("none");
  React.useEffect(() => {
    const prevLevel = prevAlarmLevelRef.current;
    const currentLevel = telemetry.alarmLevel;
    prevAlarmLevelRef.current = currentLevel;

    if (currentLevel === "warning" && prevLevel === "none") {
      showToast({
        title: "Focus check",
        description:
          "Several distraction indicators building up. Try to refocus on your task.",
        type: "info",
      });
    }
  }, [telemetry.alarmLevel, showToast]);

  // ---- Helper: refresh device list ----
  function doRefreshDevices() {
    listVideoInputDevices()
      .then((cams) => {
        setDevices(cams);
        setSelectedDeviceId((prev) => prev || cams[0]?.deviceId || "");
      })
      .catch(() => {});
  }

  // ---- Start monitoring ----
  function startMonitoring(deviceIdOverride?: string) {
    prepareNotificationAudio();
    if (!isCameraSupported()) {
      setErrorMsg(
        "Your browser does not support webcam access (MediaDevices API unavailable).",
      );
      setStatus("error");
      return;
    }

    setErrorMsg(null);
    setStatus("requesting");

    // Stop any existing stream first
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    engineRef.current?.stop();

    const targetId = deviceIdOverride ?? selectedDeviceId;
    const videoConstraints: MediaTrackConstraints = targetId
      ? {
          deviceId: { exact: targetId },
          width: { ideal: 640 },
          height: { ideal: 480 },
        }
      : {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        };

    navigator.mediaDevices
      .getUserMedia({ video: videoConstraints, audio: false })
      .then((stream) => {
        streamRef.current = stream;

        // Attach to hidden video for ML inference
        attachStreamToVideo(hiddenVideoRef.current, stream);

        // Attach to preview video if one is registered
        attachStreamToVideo(previewVideoRef.current, stream);

        doRefreshDevices();
        setStatus("active");

        // Start ML engine on the hidden video element
        startEngine();
      })
      .catch((err) => {
        stopMediaStream(streamRef.current);
        streamRef.current = null;
        setErrorMsg(mapCameraError(err));
        setStatus("error");
      });
  }

  // ---- Start/restart ML engine ----
  function startEngine() {
    // Guard: don't create a second engine if one is already running
    if (engineRef.current) {
      engineRef.current.stop();
    }

    if (!hiddenVideoRef.current) return;

    const engine = new FocusVisionEngine(mlFlags, alarmPrefs, (snapshot, alarm) => {
      setTelemetry(snapshot);
      if (alarm) {
        if (alarm.soundEnabled) void playDistractionAlarm();
        showToast({
          title: "Distraction alert",
          description: `Detected signals: ${formatContributors(snapshot.alarmContributors)}.`,
          type: "error",
        });
      }
    });
    engineRef.current = engine;
    void engine.start(hiddenVideoRef.current);
  }

  // ---- Stop monitoring ----
  function stopMonitoring() {
    engineRef.current?.stop();
    engineRef.current = null;
    stopMediaStream(streamRef.current);
    streamRef.current = null;

    if (hiddenVideoRef.current) {
      hiddenVideoRef.current.srcObject = null;
    }
    if (previewVideoRef.current) {
      previewVideoRef.current.srcObject = null;
    }

    setErrorMsg(null);
    setAiPaused(false);
    setStatus("off");
    setTelemetry(createIdleTelemetrySnapshot());
  }

  // ---- Toggle pause (video element, not stream) ----
  function togglePause() {
    if (status === "paused") prepareNotificationAudio();
    if (status === "active") {
      hiddenVideoRef.current?.pause();
      previewVideoRef.current?.pause();
      setStatus("paused");
    } else if (status === "paused") {
      void hiddenVideoRef.current?.play().catch(() => {});
      void previewVideoRef.current?.play().catch(() => {});
      setStatus("active");
    }
  }

  // ---- Toggle AI pause ----
  function toggleAiPause() {
    if (aiPaused) prepareNotificationAudio();
    setAiPaused((prev) => {
      const next = !prev;
      if (next) {
        engineRef.current?.stop();
      } else if (
        status === "active" &&
        hiddenVideoRef.current &&
        streamRef.current
      ) {
        startEngine();
      }
      return next;
    });
  }

  // ---- Switch camera ----
  function switchCamera(deviceId: string) {
    setSelectedDeviceId(deviceId);
    if (status === "active" || status === "paused") {
      startMonitoring(deviceId);
    }
  }

  // ---- Attach/detach preview video element ----
  const attachVideoElement = React.useCallback((element: HTMLVideoElement | null) => {
    if (!element) return;
    previewVideoRef.current = element;
    attachStreamToVideo(element, streamRef.current);
    return () => {
      element.srcObject = null;
      if (previewVideoRef.current === element) previewVideoRef.current = null;
    };
  }, []);

  // ---- Initial device enumeration ----
  React.useEffect(() => {
    doRefreshDevices();
    // Cleanup on unmount (provider is in layout, so this rarely fires)
    return () => {
      engineRef.current?.stop();
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  // ---- Restart engine when AI is unpaused and status is active ----
  React.useEffect(() => {
    // Only start if status is active, AI is not paused, stream exists,
    // and no engine is currently running (prevents double-start)
    if (
      status === "active" &&
      !aiPaused &&
      streamRef.current &&
      !engineRef.current
    ) {
      startEngine();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, aiPaused]);

  const value: MonitoringContextValue = {
    status,
    errorMsg,
    devices,
    selectedDeviceId,
    mirrored,
    aiPaused,
    showFloatingPreview,
    setShowFloatingPreview,
    telemetry,
    startMonitoring,
    stopMonitoring,
    togglePause,
    toggleAiPause,
    toggleMirror: () => setMirrored((m) => !m),
    switchCamera,
    refreshDevices: doRefreshDevices,
    attachVideoElement,
    hiddenVideoRef,
  };

  return (
    <MonitoringContext.Provider value={value}>
      {children}
      {/* Hidden video element for ML inference — always mounted, never visible */}
      <video
        ref={hiddenVideoRef}
        muted
        playsInline
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          opacity: 0,
          pointerEvents: "none",
          overflow: "hidden",
        }}
        aria-hidden="true"
      />
    </MonitoringContext.Provider>
  );
}

export function useMonitoring() {
  const ctx = React.useContext(MonitoringContext);
  if (!ctx) {
    throw new Error("useMonitoring must be used inside MonitoringProvider");
  }
  return ctx;
}
