import * as React from "react";
import { describe, expect, test, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { TimerProvider } from "@/components/providers/timer-provider";
import { MonitoringProvider, useMonitoring } from "@/components/providers/monitoring-provider";

function TestConsumer() {
  const ctx = useMonitoring();
  return (
    <div data-testid="consumer">
      <span data-testid="ctx-status">{ctx.status}</span>
      <span data-testid="ctx-ai-paused">{String(ctx.aiPaused)}</span>
      <span data-testid="ctx-mirrored">{String(ctx.mirrored)}</span>
      <span data-testid="ctx-telemetry-status">{ctx.telemetry.status}</span>
      <span data-testid="ctx-alarm-level">{ctx.telemetry.alarmLevel}</span>
      <span data-testid="ctx-gaming-posture">{String(ctx.telemetry.handPhone.gamingPostureDetected)}</span>
      <button onClick={() => ctx.toggleMirror()}>toggleMirror</button>
      <button onClick={() => ctx.toggleAiPause()}>toggleAi</button>
    </div>
  );
}

function renderWithProvider() {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <WorkspaceProvider>
          <TimerProvider>
            <MonitoringProvider>
              <TestConsumer />
            </MonitoringProvider>
          </TimerProvider>
        </WorkspaceProvider>
      </ToastProvider>
    </ThemeProvider>,
  );
}

describe("MonitoringProvider", () => {
  afterEach(() => {
    cleanup();
  });

  test("provides initial context values", () => {
    renderWithProvider();
    expect(screen.getByTestId("ctx-status")).toHaveTextContent("off");
    expect(screen.getByTestId("ctx-ai-paused")).toHaveTextContent("false");
    expect(screen.getByTestId("ctx-mirrored")).toHaveTextContent("true");
    expect(screen.getByTestId("ctx-telemetry-status")).toHaveTextContent("idle");
    expect(screen.getByTestId("ctx-alarm-level")).toHaveTextContent("none");
    expect(screen.getByTestId("ctx-gaming-posture")).toHaveTextContent("false");
  });

  test("toggleMirror flips the mirrored state", () => {
    renderWithProvider();
    expect(screen.getByTestId("ctx-mirrored")).toHaveTextContent("true");
    fireEvent.click(screen.getByText("toggleMirror"));
    expect(screen.getByTestId("ctx-mirrored")).toHaveTextContent("false");
  });

  test("toggleAiPause flips the aiPaused state", () => {
    renderWithProvider();
    expect(screen.getByTestId("ctx-ai-paused")).toHaveTextContent("false");
    fireEvent.click(screen.getByText("toggleAi"));
    expect(screen.getByTestId("ctx-ai-paused")).toHaveTextContent("true");
  });

  test("throws when useMonitoring is used outside provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<TestConsumer />)).toThrow(
      "useMonitoring must be used inside MonitoringProvider",
    );
    spy.mockRestore();
  });
});
