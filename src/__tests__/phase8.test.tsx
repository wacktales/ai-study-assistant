import * as React from "react";
import { describe, expect, test } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { TimerProvider } from "@/components/providers/timer-provider";
import { MonitoringProvider } from "@/components/providers/monitoring-provider";
import { FocusMonitoringPanel } from "@/components/focus/focus-monitoring-panel";

function renderPanel() {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <WorkspaceProvider>
          <TimerProvider>
            <MonitoringProvider>
              <FocusMonitoringPanel />
            </MonitoringProvider>
          </TimerProvider>
        </WorkspaceProvider>
      </ToastProvider>
    </ThemeProvider>,
  );
}

describe("Phase 8 Focus Monitoring Dashboard", () => {
  test("renders non-judgmental focus indicators, toggle link, and expandable limitations", () => {
    renderPanel();
    expect(screen.getByText(/Focus Indicators \(Estimates\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Monitoring off/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Toggle detectors/i })).toHaveAttribute(
      "href",
      "/settings",
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Model accuracy & limitations/i }),
    );
    expect(
      screen.getByText(/MediaPipe FaceLandmarker \(478 3D landmarks\)/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/calculator, dictionary, or timer/i),
    ).toBeInTheDocument();
  });
});
