import * as React from "react";
import { describe, expect, test, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup, fireEvent, screen } from "@testing-library/react";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { TimerProvider } from "@/components/providers/timer-provider";
import { MonitoringProvider, useMonitoring } from "@/components/providers/monitoring-provider";
import { FocusVisionEngine } from "@/lib/ml/focus-vision-engine";
import { FloatingMonitor } from "@/components/focus/floating-monitor";

// Mock usePathname from next/navigation
const mockPathname = vi.fn(() => "/dashboard");
vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

function renderFloat(pathname = "/dashboard", children?: React.ReactNode) {
  mockPathname.mockReturnValue(pathname);
  return render(
    <ThemeProvider>
      <ToastProvider>
        <WorkspaceProvider>
          <TimerProvider>
            <MonitoringProvider>
              {children}
              <FloatingMonitor />
            </MonitoringProvider>
          </TimerProvider>
        </WorkspaceProvider>
      </ToastProvider>
    </ThemeProvider>,
  );
}

function TestControls() {
  const { startMonitoring, setShowFloatingPreview, status } = useMonitoring();
  return (
    <>
      <button onClick={() => startMonitoring()}>Start camera</button>
      <button onClick={() => setShowFloatingPreview(true)}>Restore preview</button>
      <span>{status}</span>
    </>
  );
}

describe("FloatingMonitor", () => {
  beforeEach(() => {
    mockPathname.mockReturnValue("/dashboard");
  });

  afterEach(() => {
    cleanup();
  });

  test("does not render floating widget when monitoring status is off", () => {
    const { container } = renderFloat();
    // Widget should not exist — look for the specific floating-monitor wrapper
    // The .fixed class also exists on the Toast container, so use a more specific selector
    const floatingWidget = container.querySelector("[data-floating-monitor]");
    expect(floatingWidget).toBeNull();
  });

  test("does not render on Focus Room page", () => {
    const { container } = renderFloat("/focus");
    const floatingWidget = container.querySelector("[data-floating-monitor]");
    expect(floatingWidget).toBeNull();
  });

  test("does not render on unsupported pages", () => {
    const { container } = renderFloat("/settings");
    const floatingWidget = container.querySelector("[data-floating-monitor]");
    expect(floatingWidget).toBeNull();
  });
  test("moves the preview and hides it without stopping the monitoring stream", async () => {
    const stop = vi.fn();
    const stream = { getTracks: () => [{ stop }] };
    const mediaDevices = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn(async () => stream) },
    });
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(FocusVisionEngine.prototype, "start").mockResolvedValue();

    try {
      const { container } = renderFloat("/dashboard", <TestControls />);
      fireEvent.click(screen.getByRole("button", { name: "Start camera" }));
      const move = await screen.findByRole("button", { name: /move floating camera/i });
      const widget = () => container.querySelector<HTMLElement>("[data-floating-monitor]");
      fireEvent.keyDown(move, { key: "ArrowRight" });
      expect(widget()?.style.left).toBe("24px");

      fireEvent.click(screen.getByRole("button", { name: "Hide camera preview, keep alerts" }));
      expect(widget()).toBeNull();
      expect(screen.getByText("active")).toBeInTheDocument();
      expect(stop).not.toHaveBeenCalled();
      expect(container.querySelector<HTMLVideoElement>('video[aria-hidden="true"]')?.srcObject).toBe(stream);

      fireEvent.click(screen.getByRole("button", { name: "Restore preview" }));
      expect(widget()?.style.left).toBe("24px");
    } finally {
      cleanup();
      vi.restoreAllMocks();
      if (mediaDevices) Object.defineProperty(navigator, "mediaDevices", mediaDevices);
      else Reflect.deleteProperty(navigator, "mediaDevices");
    }
  });

});
