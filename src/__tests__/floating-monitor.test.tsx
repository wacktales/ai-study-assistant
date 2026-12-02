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
  const { startMonitoring, status } = useMonitoring();
  return (
    <>
      <button onClick={() => startMonitoring()}>Start camera</button>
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
  test("drags both camera sizes without stopping monitoring", async () => {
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
      Object.defineProperties(move, {
        setPointerCapture: { value: vi.fn() },
        hasPointerCapture: { value: () => true },
      });
      const dragTo = (x: number, y: number) => {
        fireEvent.pointerDown(move, { pointerId: 1, isPrimary: true, button: 0, clientX: 0, clientY: 0 });
        fireEvent.pointerMove(move, { pointerId: 1, isPrimary: true, clientX: x, clientY: y });
      };

      dragTo(90, 110);
      expect(widget()?.style.left).toBe("90px");

      fireEvent.click(screen.getByRole("button", { name: "Minimize camera preview" }));
      expect(widget()).toHaveAttribute("data-minimized", "true");
      expect(widget()?.querySelector("video")).toBeNull();
      expect(screen.getByText("active")).toBeInTheDocument();
      expect(stop).not.toHaveBeenCalled();
      expect(container.querySelector<HTMLVideoElement>('video[aria-hidden="true"]')?.srcObject).toBe(stream);

      dragTo(160, 140);
      expect(widget()?.style.left).toBe("160px");

      fireEvent.click(screen.getByRole("button", { name: "Expand camera preview" }));
      expect(widget()?.querySelector("video")).not.toBeNull();
      expect(widget()?.style.left).toBe("160px");
    } finally {
      cleanup();
      vi.restoreAllMocks();
      if (mediaDevices) Object.defineProperty(navigator, "mediaDevices", mediaDevices);
      else Reflect.deleteProperty(navigator, "mediaDevices");
    }
  });

});
