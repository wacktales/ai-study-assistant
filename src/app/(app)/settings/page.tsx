"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Bell,
  Camera,
  Download,
  LogIn,
  Palette,
  Save,
  Shield,
  Timer,
  Trash2,
  User,
  Volume2,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useToast } from "@/components/ui/toast";
import { useIsClient } from "@/lib/hooks/use-is-client";
import { clearGuestWorkspace } from "@/lib/repository/guest-storage";
import {
  playCompletionChime,
  requestBrowserNotificationPermission,
} from "@/lib/timer/notifications";
import { playDistractionAlarm } from "@/lib/ml/distraction-alarm";
import { profileSchema } from "@/lib/validation/study";
import type { DistractionAlarmSensitivity, ThemePreference } from "@/types/study";

export default function SettingsPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const mounted = useIsClient();
  const {
    workspace,
    isGuest,
    updateProfile,
    updatePreferences,
    exportUserDataJson,
    refreshWorkspace,
  } = useWorkspace();
  const { showToast } = useToast();

  const [draftFullName, setDraftFullName] = React.useState<string | null>(null);
  const [draftEducationLevel, setDraftEducationLevel] = React.useState<
    string | null
  >(null);
  const fullName = draftFullName ?? workspace?.profile.fullName ?? "";
  const educationLevel =
    draftEducationLevel ?? workspace?.profile.educationLevel ?? "High School";

  // Timer & goal drafts
  const [draftFocusMins, setDraftFocusMins] = React.useState<number | null>(
    null,
  );
  const [draftShortBreak, setDraftShortBreak] = React.useState<number | null>(
    null,
  );
  const [draftLongBreak, setDraftLongBreak] = React.useState<number | null>(
    null,
  );
  const [draftLongInterval, setDraftLongInterval] = React.useState<
    number | null
  >(null);
  const [draftDailyGoal, setDraftDailyGoal] = React.useState<number | null>(
    null,
  );

  const focusMinutes =
    draftFocusMins ?? workspace?.preferences.focusMinutes ?? 25;
  const shortBreakMinutes =
    draftShortBreak ?? workspace?.preferences.shortBreakMinutes ?? 5;
  const longBreakMinutes =
    draftLongBreak ?? workspace?.preferences.longBreakMinutes ?? 15;
  const longBreakInterval =
    draftLongInterval ?? workspace?.preferences.longBreakInterval ?? 4;
  const dailyGoalMinutes =
    draftDailyGoal ?? workspace?.preferences.dailyGoalMinutes ?? 120;

  const [savingProfile, setSavingProfile] = React.useState(false);
  const [savingTimer, setSavingTimer] = React.useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = React.useState(false);
  const [deletingAccount, setDeletingAccount] = React.useState(false);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const parsed = profileSchema.safeParse({ fullName, educationLevel });
    if (!parsed.success) {
      showToast({
        title: "Invalid profile details",
        description: parsed.error.issues[0]?.message,
        type: "error",
      });
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile(parsed.data);
      showToast({ title: "Profile updated", type: "success" });
    } catch (err) {
      showToast({
        title: "Could not save profile",
        description: err instanceof Error ? err.message : undefined,
        type: "error",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveTimerSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingTimer(true);
    try {
      await updatePreferences({
        focusMinutes: Math.min(180, Math.max(1, focusMinutes)),
        shortBreakMinutes: Math.min(60, Math.max(1, shortBreakMinutes)),
        longBreakMinutes: Math.min(90, Math.max(1, longBreakMinutes)),
        longBreakInterval: Math.min(10, Math.max(2, longBreakInterval)),
        dailyGoalMinutes: Math.min(720, Math.max(10, dailyGoalMinutes)),
      });
      showToast({
        title: "Timer & goal settings saved",
        type: "success",
      });
    } catch (err) {
      showToast({
        title: "Could not save timer settings",
        description: err instanceof Error ? err.message : undefined,
        type: "error",
      });
    } finally {
      setSavingTimer(false);
    }
  }

  async function handleToggleBrowserNotifications() {
    const current = workspace?.preferences.browserNotifications ?? false;
    if (!current) {
      const perm = await requestBrowserNotificationPermission();
      if (perm === "unsupported") {
        showToast({
          title: "Not supported",
          description: "This browser does not support desktop notifications.",
          type: "error",
        });
        return;
      }
      if (perm !== "granted") {
        showToast({
          title: "Permission not granted",
          description:
            "Browser notifications were blocked. In-app sounds and banners still work.",
          type: "info",
        });
        return;
      }
    }
    await updatePreferences({ browserNotifications: !current });
    showToast({
      title: !current
        ? "Browser notifications enabled"
        : "Browser notifications disabled",
      type: "success",
    });
  }

  async function handleThemeChange(option: ThemePreference) {
    setTheme(option);
    try {
      await updatePreferences({ theme: option });
    } catch {
      // Theme still updates visually
    }
  }

  async function handleDeleteOrReset() {
    setDeletingAccount(true);
    try {
      if (isGuest) {
        clearGuestWorkspace();
        await refreshWorkspace();
        setConfirmDeleteOpen(false);
        showToast({
          title: "Guest data cleared",
          description: "All local study data has been reset.",
          type: "info",
        });
        return;
      }

      const res = await fetch("/api/account/delete", { method: "POST" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast({
          title: "Account deletion failed",
          description: data.error ?? "Please try again.",
          type: "error",
        });
        return;
      }
      setConfirmDeleteOpen(false);
      router.push("/login");
    } finally {
      setDeletingAccount(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold tracking-tight">Settings</h2>
        <p className="text-sm text-muted-foreground">
          Customize your profile, theme, Pomodoro durations, notifications, and
          privacy controls.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-primary" />
              Profile & Account
            </CardTitle>
            <CardDescription>
              {isGuest
                ? "Guest Mode (saved locally in this browser)."
                : `Signed in as ${workspace?.profile.email ?? "User"}`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="profile-name" className="text-xs font-medium">
                  Display Name
                </label>
                <Input
                  id="profile-name"
                  value={fullName}
                  onChange={(e) => setDraftFullName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="profile-edu" className="text-xs font-medium">
                  Education Level
                </label>
                <Select
                  id="profile-edu"
                  value={educationLevel}
                  onChange={(e) => setDraftEducationLevel(e.target.value)}
                >
                  <option value="High School">High School</option>
                  <option value="College / University">
                    College / University
                  </option>
                  <option value="Exam Prep / Self-Study">
                    Exam Prep / Self-Study
                  </option>
                </Select>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button type="submit" disabled={savingProfile}>
                  <Save className="h-4 w-4" />
                  {savingProfile ? "Saving..." : "Save Profile"}
                </Button>
                {isGuest && (
                  <Link href="/login">
                    <Button type="button" variant="outline">
                      <LogIn className="h-4 w-4" />
                      Upgrade / Sync Account
                    </Button>
                  </Link>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-primary" />
              Appearance
            </CardTitle>
            <CardDescription>
              Switch between light, dark, or system color themes
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(["light", "dark", "system"] as const).map((option) => (
                <Button
                  key={option}
                  variant={mounted && theme === option ? "default" : "outline"}
                  onClick={() => void handleThemeChange(option)}
                  className="capitalize"
                >
                  {option}
                </Button>
              ))}
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-border">
              <span className="text-xs text-muted-foreground">
                Current storage mode
              </span>
              <Badge variant={isGuest ? "warning" : "success"}>
                {isGuest ? "Guest (Local)" : "Supabase Cloud"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Timer className="h-5 w-5 text-primary" />
              Timer & Notifications
            </CardTitle>
            <CardDescription>
              Configure Pomodoro durations, daily study goal, and alerts
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSaveTimerSettings} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="pref-focus" className="text-xs font-medium">
                    Focus (min)
                  </label>
                  <Input
                    id="pref-focus"
                    type="number"
                    min={1}
                    max={180}
                    value={focusMinutes}
                    onChange={(e) => setDraftFocusMins(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="pref-short" className="text-xs font-medium">
                    Short Break (min)
                  </label>
                  <Input
                    id="pref-short"
                    type="number"
                    min={1}
                    max={60}
                    value={shortBreakMinutes}
                    onChange={(e) => setDraftShortBreak(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="pref-long" className="text-xs font-medium">
                    Long Break (min)
                  </label>
                  <Input
                    id="pref-long"
                    type="number"
                    min={1}
                    max={90}
                    value={longBreakMinutes}
                    onChange={(e) => setDraftLongBreak(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="pref-interval"
                    className="text-xs font-medium"
                  >
                    Long Break Interval
                  </label>
                  <Input
                    id="pref-interval"
                    type="number"
                    min={2}
                    max={10}
                    value={longBreakInterval}
                    onChange={(e) =>
                      setDraftLongInterval(Number(e.target.value))
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="pref-goal" className="text-xs font-medium">
                  Daily Study Goal (minutes)
                </label>
                <Input
                  id="pref-goal"
                  type="number"
                  min={10}
                  max={720}
                  value={dailyGoalMinutes}
                  onChange={(e) => setDraftDailyGoal(Number(e.target.value))}
                />
              </div>

              <Button type="submit" disabled={savingTimer}>
                <Save className="h-4 w-4" />
                {savingTimer ? "Saving..." : "Save Timer Settings"}
              </Button>
            </form>

            <div className="space-y-2 border-t border-border pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">Sound Chime</span>
                <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Play test chime"
                  title="Play test chime"
                  onClick={() => playCompletionChime("focus_complete")}
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Test
                </Button>
                <Button
                  size="sm"
                  variant={
                    workspace?.preferences.soundNotifications
                      ? "default"
                      : "outline"
                  }
                  onClick={() =>
                    void updatePreferences({
                      soundNotifications:
                        !(workspace?.preferences.soundNotifications ?? true),
                    })
                  }
                >
                  {workspace?.preferences.soundNotifications ? "On" : "Off"}
                </Button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-medium">
                  <Bell className="h-3.5 w-3.5 text-primary" />
                  Desktop Notifications
                </span>
                <Button
                  size="sm"
                  variant={
                    workspace?.preferences.browserNotifications
                      ? "default"
                      : "outline"
                  }
                  onClick={() => void handleToggleBrowserNotifications()}
                >
                  {workspace?.preferences.browserNotifications
                    ? "Enabled"
                    : "Enable"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5 text-primary" />
              Webcam, ML Features & Privacy
            </CardTitle>
            <CardDescription>
              Toggle individual local-only focus indicators, export records, or
              delete data
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Shield className="h-4 w-4 text-emerald-500" />
              <span>
                All MediaPipe vision inference runs inside your browser—raw video
                is never stored or uploaded.
              </span>
            </div>

            <div className="space-y-2 border-y border-border py-3">
              {(
                [
                  ["faceDetection", "Face Detection"],
                  ["eyeTracking", "Eye Landmarks & Closure"],
                  ["blinkDetection", "Blink Detection"],
                  ["headPose", "Head Pose & Looking Away"],
                  ["drowsinessIndicator", "Possible Drowsiness Prompt"],
                  ["handDetection", "Hand Presence Detection"],
                  ["phoneDetection", "Smartphone Detection"],
                ] as const
              ).map(([key, label]) => {
                const enabled =
                  workspace?.preferences.mlFeatureFlags[key] ?? true;
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="font-medium">{label}</span>
                    <Button
                      size="sm"
                      variant={enabled ? "default" : "outline"}
                      onClick={() => {
                        if (!workspace) return;
                        void updatePreferences({
                          mlFeatureFlags: {
                            ...workspace.preferences.mlFeatureFlags,
                            [key]: !enabled,
                          },
                        });
                      }}
                    >
                      {enabled ? "On" : "Off"}
                    </Button>
                  </div>
                );
              })}
            </div>

            {/* Distraction Alarm Settings */}
            <div className="space-y-2 border-b border-border pb-3">
              <span className="flex items-center gap-2 text-xs font-semibold">
                <Volume2 className="h-4 w-4 text-primary" />
                Distraction Alarm
              </span>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">Distraction Alarm</span>
                <Button
                  size="sm"
                  variant={
                    workspace?.preferences.distractionAlarmEnabled !== false
                      ? "default"
                      : "outline"
                  }
                  onClick={() =>
                    void updatePreferences({
                      distractionAlarmEnabled:
                        !(workspace?.preferences.distractionAlarmEnabled ?? true),
                    })
                  }
                >
                  {workspace?.preferences.distractionAlarmEnabled !== false ? "On" : "Off"}
                </Button>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">Audible Alarm Sound</span>
                <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Play test alarm"
                  title="Play test alarm"
                  onClick={() => playDistractionAlarm()}
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Test
                </Button>
                <Button
                  size="sm"
                  variant={
                    workspace?.preferences.distractionAlarmSoundEnabled !== false
                      ? "default"
                      : "outline"
                  }
                  onClick={() =>
                    void updatePreferences({
                      distractionAlarmSoundEnabled:
                        !(workspace?.preferences.distractionAlarmSoundEnabled ?? true),
                    })
                  }
                >
                  {workspace?.preferences.distractionAlarmSoundEnabled !== false ? "On" : "Off"}
                </Button>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">Alert Sensitivity</span>
                <Select
                  value={workspace?.preferences.distractionAlarmSensitivity ?? "medium"}
                  onChange={(e) =>
                    void updatePreferences({
                      distractionAlarmSensitivity: e.target.value as DistractionAlarmSensitivity,
                    })
                  }
                  className="w-28"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </Select>
              </div>
              <p className="text-[11px] text-muted-foreground">
                When enabled, visual warnings and optional sound alerts trigger
                when multiple distraction signals accumulate. Higher sensitivity
                detects distractions sooner.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={exportUserDataJson}>
                <Download className="h-4 w-4" />
                Export Data (JSON)
              </Button>
              <Button
                variant="destructive"
                onClick={() => setConfirmDeleteOpen(true)}
              >
                <Trash2 className="h-4 w-4" />
                {isGuest ? "Clear Guest Data" : "Delete Account"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title={
          isGuest
            ? "Clear all local Guest Mode data?"
            : "Delete your account permanently?"
        }
        description={
          isGuest
            ? "This removes all locally saved subjects, tasks, notes, flashcards, quizzes, and study sessions from this browser."
            : "This permanently deletes your Aqedivo account and all synced study records. This action cannot be undone."
        }
        confirmLabel={isGuest ? "Clear Guest Data" : "Delete Account"}
        destructive
        loading={deletingAccount}
        onConfirm={handleDeleteOrReset}
      />
    </div>
  );
}
