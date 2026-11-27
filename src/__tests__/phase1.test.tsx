import * as React from "react";
import { expect, test, describe } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { TimerProvider } from "@/components/providers/timer-provider";
import { MonitoringProvider } from "@/components/providers/monitoring-provider";
import DashboardPage from "@/app/(app)/dashboard/page";
import FocusRoomPage from "@/app/(app)/focus/page";
import LearningPage from "@/app/(app)/learning/page";
import PlannerPage from "@/app/(app)/planner/page";
import ProgressPage from "@/app/(app)/progress/page";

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

describe("Core Workspace Pages", () => {
  test("renders Dashboard with key sections", async () => {
    renderWithProviders(<DashboardPage />);
    expect(await screen.findByText(/Continue Learning/i)).toBeInTheDocument();
    expect(screen.getByText(/Weekly Activity/i)).toBeInTheDocument();
    expect(screen.getByText(/Daily Goal/i)).toBeInTheDocument();
  });

  test("renders Focus Room with Pomodoro timer and privacy card", () => {
    renderWithProviders(<FocusRoomPage />);
    expect(screen.getByText("25:00")).toBeInTheDocument();
    expect(screen.getByText(/Local-Only Privacy Guarantee/i)).toBeInTheDocument();
  });

  test("renders My Learning with Notes, Flashcards, and Quizzes", () => {
    renderWithProviders(<LearningPage />);
    expect(screen.getByText("Notes")).toBeInTheDocument();
    expect(screen.getByText("Flashcards")).toBeInTheDocument();
    expect(screen.getByText("Quizzes")).toBeInTheDocument();
  });

  test("renders Planner and Progress pages", async () => {
    renderWithProviders(<PlannerPage />);
    expect(screen.getByText(/Academic Planner/i)).toBeInTheDocument();

    renderWithProviders(<ProgressPage />);
    expect(
      await screen.findByText(/Progress & Analytics/i),
    ).toBeInTheDocument();
  });
});
