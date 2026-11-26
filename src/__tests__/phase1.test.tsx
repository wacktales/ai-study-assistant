import { expect, test, describe } from "vitest";
import { render, screen } from "@testing-library/react";
import DashboardPage from "@/app/(app)/dashboard/page";
import FocusRoomPage from "@/app/(app)/focus/page";
import LearningPage from "@/app/(app)/learning/page";
import PlannerPage from "@/app/(app)/planner/page";
import ProgressPage from "@/app/(app)/progress/page";

describe("Phase 1 UI Foundation pages", () => {
  test("renders Dashboard with key study summary sections", () => {
    render(<DashboardPage />);
    expect(screen.getByText(/Welcome back, Student/i)).toBeInTheDocument();
    expect(screen.getByText(/Daily Study Goal/i)).toBeInTheDocument();
    expect(screen.getByText(/Current & Upcoming Tasks/i)).toBeInTheDocument();
    expect(screen.getByText(/Exam Countdowns/i)).toBeInTheDocument();
  });

  test("renders Focus Room with Pomodoro preview and privacy guarantee", () => {
    render(<FocusRoomPage />);
    expect(screen.getByText("25:00")).toBeInTheDocument();
    expect(screen.getByText(/Local-Only Privacy Guarantee/i)).toBeInTheDocument();
  });

  test("renders My Learning with Notes, Flashcards, and Quizzes cards", () => {
    render(<LearningPage />);
    expect(screen.getByText("Notes")).toBeInTheDocument();
    expect(screen.getByText("Flashcards")).toBeInTheDocument();
    expect(screen.getByText("Quizzes")).toBeInTheDocument();
  });

  test("renders Planner and Progress pages", () => {
    render(<PlannerPage />);
    expect(screen.getByText(/Academic Planner/i)).toBeInTheDocument();

    render(<ProgressPage />);
    expect(screen.getByText(/Progress & Analytics/i)).toBeInTheDocument();
  });
});
