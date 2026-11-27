import { describe, expect, test, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { mapCameraError, stopMediaStream } from "@/lib/webcam/camera-utils";
import { WebcamPanel } from "@/components/focus/webcam-panel";
import * as React from "react";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { TimerProvider } from "@/components/providers/timer-provider";
import { MonitoringProvider } from "@/components/providers/monitoring-provider";

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <WorkspaceProvider>
          <TimerProvider>
            <MonitoringProvider>{ui}</MonitoringProvider>
          </TimerProvider>
        </WorkspaceProvider>
      </ToastProvider>
    </ThemeProvider>,
  );
}

describe("Phase 6 Webcam Integration & Cleanup", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  test("maps browser camera errors to clear beginner-friendly explanations", () => {
    expect(mapCameraError({ name: "NotAllowedError" })).toMatch(/permission was denied/i);
    expect(mapCameraError({ name: "NotFoundError" })).toMatch(/No webcam was detected/i);
    expect(mapCameraError({ name: "NotReadableError" })).toMatch(/in use by another app/i);
  });

  test("stopMediaStream invokes stop() on every track", () => {
    const stopA = vi.fn();
    const stopB = vi.fn();
    const fakeStream = {
      getTracks: () => [{ stop: stopA }, { stop: stopB }],
    } as unknown as MediaStream;

    stopMediaStream(fakeStream);
    expect(stopA).toHaveBeenCalledTimes(1);
    expect(stopB).toHaveBeenCalledTimes(1);
  });

  test("WebcamPanel renders with shared monitoring provider", async () => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: vi.fn() }],
        }),
        enumerateDevices: vi.fn().mockResolvedValue([
          { kind: "videoinput", deviceId: "cam-1", label: "Built-in FaceTime HD" },
        ]),
      },
    });

    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});

    renderWithProviders(<WebcamPanel />);

    // Camera starts off (from shared provider)
    expect(screen.getByText(/Camera Off/i)).toBeInTheDocument();
    expect(screen.getByText(/Local-Only Privacy Guarantee/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Enable Camera/i })).toBeInTheDocument();
  });
});
