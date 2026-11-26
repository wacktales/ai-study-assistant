"use client";

import * as React from "react";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  Square,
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
import { Select } from "@/components/ui/input";
import {
  isCameraSupported,
  listVideoInputDevices,
  mapCameraError,
  stopMediaStream,
  type CameraDeviceOption,
} from "@/lib/webcam/camera-utils";

export type CameraStatus =
  | "off"
  | "requesting"
  | "active"
  | "paused"
  | "error";

interface WebcamPanelProps {
  /** Optional callback to expose the live HTMLVideoElement to local ML pipelines (Phases 7-8). */
  onVideoElementChange?: (video: HTMLVideoElement | null) => void;
  onStatusChange?: (status: CameraStatus) => void;
  children?: React.ReactNode;
}

export function WebcamPanel({
  onVideoElementChange,
  onStatusChange,
  children,
}: WebcamPanelProps) {
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);

  const [status, setStatus] = React.useState<CameraStatus>("off");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [devices, setDevices] = React.useState<CameraDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = React.useState<string>("");
  const [mirrored, setMirrored] = React.useState(true);

  function updateStatus(next: CameraStatus) {
    setStatus(next);
    onStatusChange?.(next);
  }

  async function refreshDevices() {
    try {
      const cams = await listVideoInputDevices();
      setDevices(cams);
      setSelectedDeviceId((prev) => prev || cams[0]?.deviceId || "");
    } catch {
      // Ignore device enumeration errors prior to permission
    }
  }

  function stopCamera() {
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setErrorMsg(null);
    updateStatus("off");
  }

  async function startCamera(deviceIdOverride?: string) {
    if (!isCameraSupported()) {
      setErrorMsg(
        "Your browser does not support webcam access (MediaDevices API unavailable).",
      );
      updateStatus("error");
      return;
    }

    setErrorMsg(null);
    updateStatus("requesting");
    stopMediaStream(streamRef.current);
    streamRef.current = null;

    try {
      const targetId = deviceIdOverride ?? selectedDeviceId;
      const videoConstraints: MediaTrackConstraints = targetId
        ? {
            deviceId: { exact: targetId },
            width: { ideal: 640 },
            height: { ideal: 480 },
          }
        : { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } };

      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      await refreshDevices();
      updateStatus("active");
    } catch (err) {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
      setErrorMsg(mapCameraError(err));
      updateStatus("error");
    }
  }

  function togglePause() {
    if (status === "active") {
      if (videoRef.current) videoRef.current.pause();
      updateStatus("paused");
    } else if (status === "paused") {
      if (videoRef.current) {
        void videoRef.current.play().catch(() => {});
      }
      updateStatus("active");
    }
  }

  // Enumerate cameras and guarantee webcam hardware release on unmount
  React.useEffect(() => {
    let active = true;
    listVideoInputDevices()
      .then((cams) => {
        if (!active) return;
        setDevices(cams);
        setSelectedDeviceId((prev) => prev || cams[0]?.deviceId || "");
      })
      .catch(() => {});

    return () => {
      active = false;
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Camera className="h-4 w-4 text-primary" />
            Webcam Monitor
          </CardTitle>
          {status === "active" && (
            <Badge variant="success">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Camera Active (Local)
            </Badge>
          )}
          {status === "paused" && <Badge variant="warning">Paused</Badge>}
          {status === "off" && <Badge variant="secondary">Camera Off</Badge>}
          {status === "requesting" && (
            <Badge variant="default">Requesting Access...</Badge>
          )}
          {status === "error" && (
            <Badge variant="destructive">Unavailable</Badge>
          )}
        </div>
        <CardDescription>
          Optional local camera preview. Independent from your Pomodoro timer.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="relative aspect-video overflow-hidden rounded-xl border border-border bg-muted/40 flex items-center justify-center">
          <video
            ref={(el) => {
              videoRef.current = el;
              onVideoElementChange?.(el);
            }}
            muted
            playsInline
            aria-label="Local webcam preview"
            className={`h-full w-full object-cover ${
              status === "active" || status === "paused" ? "block" : "hidden"
            } ${mirrored ? "-scale-x-100" : ""}`}
          />

          {status === "off" && (
            <div className="p-4 text-center space-y-2">
              <CameraOff className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="text-xs text-muted-foreground">
                Webcam is off. Click <strong>Enable Camera</strong> below to
                grant browser permission.
              </p>
            </div>
          )}

          {status === "requesting" && (
            <p className="text-xs text-muted-foreground">
              Waiting for browser camera permission...
            </p>
          )}

          {status === "paused" && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white text-xs font-medium">
              Monitoring Paused (Timer still running)
            </div>
          )}

          {status === "error" && (
            <div className="p-4 text-center space-y-2">
              <AlertTriangle className="mx-auto h-7 w-7 text-amber-500" />
              <p className="text-xs text-muted-foreground">{errorMsg}</p>
            </div>
          )}
        </div>

        {devices.length > 0 && (
          <div className="flex items-center gap-2">
            <Select
              aria-label="Select camera device"
              value={selectedDeviceId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedDeviceId(nextId);
                if (status === "active" || status === "paused") {
                  void startCamera(nextId);
                }
              }}
            >
              {devices.map((cam) => (
                <option key={cam.deviceId || cam.label} value={cam.deviceId}>
                  {cam.label}
                </option>
              ))}
            </Select>
            <Button
              variant="outline"
              size="icon"
              aria-label="Refresh camera list"
              onClick={() => void refreshDevices()}
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {status === "off" || status === "error" ? (
            <Button
              className="flex-1"
              onClick={() => void startCamera()}
              disabled={status === ("requesting" as CameraStatus)}
            >
              <Camera className="h-4 w-4" />
              Enable Camera
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                className="flex-1"
                onClick={togglePause}
              >
                {status === "paused" ? (
                  <>
                    <Play className="h-4 w-4" />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause className="h-4 w-4" />
                    Pause
                  </>
                )}
              </Button>
              <Button variant="destructive" onClick={stopCamera}>
                <Square className="h-4 w-4" />
                Stop
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setMirrored((m) => !m)}
          >
            {mirrored ? "Unmirror" : "Mirror"}
          </Button>
        </div>

        {children}

        <div className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground space-y-1">
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            Local-Only Privacy Guarantee
          </div>
          <p>
            Frames stay in browser memory only and are never uploaded or saved.
            Stopping releases your webcam hardware immediately.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
