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
import { useMonitoring } from "@/components/providers/monitoring-provider";

interface WebcamPanelProps {
  children?: React.ReactNode;
}

export function WebcamPanel({ children }: WebcamPanelProps) {
  const {
    status,
    errorMsg,
    devices,
    selectedDeviceId,
    mirrored,
    startMonitoring,
    stopMonitoring,
    togglePause,
    toggleMirror,
    switchCamera,
    refreshDevices,
    attachVideoElement,
  } = useMonitoring();

  const videoRef = React.useRef<HTMLVideoElement | null>(null);

  // Attach the preview video element when mounted, detach when unmounted
  React.useEffect(() => {
    if (videoRef.current) {
      attachVideoElement(videoRef.current);
    }
    return () => {
      attachVideoElement(null);
    };
  }, [attachVideoElement]);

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
            ref={videoRef}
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
                switchCamera(e.target.value);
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
              onClick={refreshDevices}
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {status === "off" || status === "error" ? (
            <Button
              className="flex-1"
              onClick={() => startMonitoring()}
              disabled={status === ("requesting" as typeof status)}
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
              <Button variant="destructive" onClick={stopMonitoring}>
                <Square className="h-4 w-4" />
                Stop
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleMirror}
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
