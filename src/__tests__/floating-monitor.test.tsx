import * as React from "react";
import { describe, expect, test, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { TimerProvider } from "@/components/providers/timer-provider";
import { MonitoringProvider } from "@/components/providers/monitoring-provider";
import { FloatingMonitor } from "@/components/focus/floating-monitor";

// Mock usePathname from next/navigation
const mockPathname = vi.fn(() => "/dashboard");
vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

function renderFloat(pathname = "/dashboard") {
  mockPathname.mockReturnValue(pathname);
  return render(
    <ThemeProvider>
      <ToastProvider>
        <WorkspaceProvider>
          <TimerProvider>
            <MonitoringProvider>
              <FloatingMonitor />
            </MonitoringProvider>
          </TimerProvider>
        </WorkspaceProvider>
      </ToastProvider>
    </ThemeProvider>,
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
});
