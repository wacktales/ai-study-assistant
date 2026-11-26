import { describe, expect, test, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { mapCameraError, stopMediaStream } from "@/lib/webcam/camera-utils";
import { WebcamPanel } from "@/components/focus/webcam-panel";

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

  test("WebcamPanel enables camera, pauses, stops, and releases tracks on unmount", async () => {
    const stopTrack = vi.fn();
    const fakeStream = {
      getTracks: () => [{ stop: stopTrack }],
    } as unknown as MediaStream;

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(fakeStream),
        enumerateDevices: vi.fn().mockResolvedValue([
          { kind: "videoinput", deviceId: "cam-1", label: "Built-in FaceTime HD" },
        ]),
      },
    });

    const playSpy = vi
      .spyOn(HTMLMediaElement.prototype, "play")
      .mockResolvedValue(undefined);
    const pauseSpy = vi
      .spyOn(HTMLMediaElement.prototype, "pause")
      .mockImplementation(() => {});

    const { unmount } = render(<WebcamPanel />);
    expect(screen.getByText(/Camera Off/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Enable Camera/i }));

    await waitFor(() => {
      expect(screen.getByText(/Camera Active \(Local\)/i)).toBeInTheDocument();
    });
    expect(playSpy).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Pause/i }));
    expect(pauseSpy).toHaveBeenCalled();
    expect(screen.getByText(/Monitoring Paused/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Stop/i }));
    expect(stopTrack).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Camera Off/i)).toBeInTheDocument();

    // Start again and verify unmount cleanup releases hardware track
    fireEvent.click(screen.getByRole("button", { name: /Enable Camera/i }));
    await waitFor(() => {
      expect(screen.getByText(/Camera Active \(Local\)/i)).toBeInTheDocument();
    });
    unmount();
    expect(stopTrack).toHaveBeenCalledTimes(2);
  });
});
