import * as React from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { TimerProvider } from "@/components/providers/timer-provider";
import { EditableTimerDisplay } from "@/components/focus/editable-timer-display";
import { AppSidebar } from "@/components/layout/app-sidebar";
import {
  clampSessionMinutes,
  parseDurationInputToMinutes,
} from "@/lib/timer/pomodoro";
import { readGuestWorkspace } from "@/lib/repository/guest-storage";

vi.mock("next/navigation", () => ({
  usePathname: () => "/focus",
  useRouter: () => ({ push: vi.fn() }),
}));

function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <ToastProvider>
        <WorkspaceProvider>
          <TimerProvider>{children}</TimerProvider>
        </WorkspaceProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.className = "";
});

describe("Pomodoro textbox parsing", () => {
  test("accepts minutes in several formats", () => {
    expect(parseDurationInputToMinutes("45")).toBe(45);
    expect(parseDurationInputToMinutes(" 50 min ")).toBe(50);
    expect(parseDurationInputToMinutes("30m")).toBe(30);
    expect(parseDurationInputToMinutes("45:00")).toBe(45);
    expect(parseDurationInputToMinutes("24:40")).toBe(25);
    expect(parseDurationInputToMinutes("1:30:00")).toBe(90);
  });

  test("rejects junk and zero", () => {
    expect(parseDurationInputToMinutes("")).toBeNull();
    expect(parseDurationInputToMinutes("abc")).toBeNull();
    expect(parseDurationInputToMinutes("0")).toBeNull();
    expect(parseDurationInputToMinutes("10:75")).toBeNull();
    expect(parseDurationInputToMinutes("-5")).toBeNull();
  });

  test("clamps to each session type's allowed range", () => {
    expect(clampSessionMinutes("focus", 500)).toBe(180);
    expect(clampSessionMinutes("short_break", 120)).toBe(60);
    expect(clampSessionMinutes("long_break", 0)).toBe(1);
  });
});

describe("Editable timer display", () => {
  test("typing a new length updates the clock and saves the preference", async () => {
    render(
      <Providers>
        <EditableTimerDisplay />
      </Providers>,
    );

    const clock = await screen.findByRole("button", {
      name: /click to change the focus length/i,
    });
    expect(clock).toHaveTextContent("25:00");

    fireEvent.click(clock);
    const input = screen.getByRole("textbox", {
      name: /focus length in minutes/i,
    });
    fireEvent.change(input, { target: { value: "45" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /click to change/i }),
      ).toHaveTextContent("45:00"),
    );
    expect(readGuestWorkspace().preferences.focusMinutes).toBe(45);
  });

  test("Escape cancels without saving", async () => {
    render(
      <Providers>
        <EditableTimerDisplay />
      </Providers>,
    );
    fireEvent.click(
      await screen.findByRole("button", { name: /click to change/i }),
    );
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "99" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(
      screen.getByRole("button", { name: /click to change/i }),
    ).toHaveTextContent("25:00");
    expect(readGuestWorkspace().preferences.focusMinutes).toBe(25);
  });
});

describe("Sidebar theme toggle", () => {
  test("switches theme and does not snap back to the saved preference", async () => {
    render(
      <Providers>
        <AppSidebar collapsed={false} onToggleCollapse={() => {}} />
      </Providers>,
    );

    const toggle = await screen.findByRole("button", {
      name: /toggle color theme/i,
    });
    // Let the initial workspace load settle.
    await waitFor(() => expect(toggle).toHaveTextContent(/mode/i));

    const startedDark = document.documentElement.classList.contains("dark");
    await act(async () => {
      fireEvent.click(toggle);
    });

    // Give any (buggy) workspace reload a chance to run and revert the theme.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(document.documentElement.classList.contains("dark")).toBe(
      !startedDark,
    );
    expect(readGuestWorkspace().preferences.theme).toBe(
      startedDark ? "light" : "dark",
    );
  });
});

describe("Sound engine", () => {
  test("reuses one AudioContext so every notification can play", async () => {
    const started: number[] = [];
    const constructed = vi.fn();

    class FakeParam {
      value = 0;
      setValueAtTime() {}
      exponentialRampToValueAtTime() {}
    }
    class FakeNode {
      gain = new FakeParam();
      frequency = new FakeParam();
      threshold = new FakeParam();
      knee = new FakeParam();
      ratio = new FakeParam();
      attack = new FakeParam();
      release = new FakeParam();
      type = "sine";
      connect() {}
      start(t: number) {
        started.push(t);
      }
      stop() {}
    }
    class FakeAudioContext {
      state = "suspended";
      currentTime = 0;
      destination = {};
      constructor() {
        constructed();
      }
      resume() {
        this.state = "running";
        return Promise.resolve();
      }
      createGain() {
        return new FakeNode();
      }
      createOscillator() {
        return new FakeNode();
      }
      createDynamicsCompressor() {
        return new FakeNode();
      }
    }
    vi.stubGlobal("AudioContext", FakeAudioContext);
    vi.resetModules();
    const engine = await import("@/lib/audio/sound-engine");

    engine.playFocusCompleteJingle();
    engine.playBreakOverJingle();
    engine.playAlarmSiren();
    engine.playAlarmSiren();
    await new Promise((r) => setTimeout(r, 0));

    expect(constructed).toHaveBeenCalledTimes(1);
    // Every call actually schedules notes (not just the first).
    expect(started.length).toBeGreaterThan(20);
    vi.unstubAllGlobals();
  });
});
