"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  GraduationCap,
  LogIn,
  ShieldCheck,
  Timer,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useWorkspace } from "@/components/providers/workspace-provider";

export default function HomePage() {
  const router = useRouter();
  const { enterGuestMode, isGuest, workspace } = useWorkspace();

  async function handleGuestLaunch() {
    await enterGuestMode();
    router.push("/dashboard");
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5 font-semibold">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <GraduationCap className="h-5 w-5" />
            </div>
            <span>StudyFlow</span>
          </div>
          <div className="flex items-center gap-2">
            {!isGuest && workspace ? (
              <Link href="/dashboard">
                <Button>
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost">
                    <LogIn className="h-4 w-4" />
                    Sign In
                  </Button>
                </Link>
                <Button onClick={handleGuestLaunch}>
                  Continue as Guest
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              Cross-platform Web App · Privacy-first local monitoring
            </div>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              Study smarter with structured focus, planning, and active recall.
            </h1>
            <p className="text-lg text-muted-foreground">
              Designed for high school and college students. Combine Pomodoro study
              sessions, notes, flashcards, quizzes, exam countdowns, and optional
              on-device webcam focus indicators—without ever uploading your video.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button size="lg" onClick={handleGuestLaunch}>
                <UserCheck className="h-4 w-4" />
                Start in Guest Mode
              </Button>
              <Link href="/login">
                <Button size="lg" variant="outline">
                  <LogIn className="h-4 w-4" />
                  Sign In / Create Account
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <Timer className="h-6 w-6 text-primary mb-2" />
                <CardTitle>Focus Room & Pomodoro</CardTitle>
                <CardDescription>
                  Customizable 25/5 timers linked to your subjects and tasks, with
                  optional browser-only focus indicators.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <BookOpen className="h-6 w-6 text-primary mb-2" />
                <CardTitle>Notes, Flashcards & Quizzes</CardTitle>
                <CardDescription>
                  Organize course notes, practice active recall with flippable cards,
                  and review missed quiz questions.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CalendarDays className="h-6 w-6 text-primary mb-2" />
                <CardTitle>Planner & Exam Countdowns</CardTitle>
                <CardDescription>
                  Track assignments by priority, view upcoming deadlines on a calendar,
                  and monitor exam countdowns.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </section>
      </main>
    </div>
  );
}
