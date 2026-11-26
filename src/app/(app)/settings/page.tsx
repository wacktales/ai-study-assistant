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
import { profileSchema } from "@/lib/validation/study";
import type { ThemePreference } from "@/types/study";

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
  const [draftEducationLevel, setDraftEducationLevel] = React.useState<string | null>(null);
  const fullName = draftFullName ?? workspace?.profile.fullName ?? "";
  const educationLevel =
    draftEducationLevel ?? workspace?.profile.educationLevel ?? "High School";
  const [savingProfile, setSavingProfile] = React.useState(false);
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

  async function handleThemeChange(option: ThemePreference) {
    setTheme(option);
    try {
      await updatePreferences({ theme: option });
    } catch {
      // Theme still updates visually even if offline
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
        <h2 className="text-2xl font-bold tracking-tight">Settings</h2>
        <p className="text-sm text-muted-foreground">
          Manage your profile, appearance, data export, and privacy preferences.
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
                ? "You are currently in Guest Mode (saved locally in this browser)."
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
              Focus/break durations, daily goal, and notification controls
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-2 text-xs text-muted-foreground">
            <Bell className="h-4 w-4 text-primary" />
            <span>
              Interactive Pomodoro duration and reminder controls will be wired
              here in Phase 3.
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5 text-primary" />
              Data & Privacy Controls
            </CardTitle>
            <CardDescription>
              Export your study records or delete your stored data
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Shield className="h-4 w-4 text-emerald-500" />
              <span>
                Webcam inference runs locally in your browser (Phases 6–8).
              </span>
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
        title={isGuest ? "Clear all local Guest Mode data?" : "Delete your account permanently?"}
        description={
          isGuest
            ? "This removes all locally saved subjects, tasks, notes, flashcards, quizzes, and study sessions from this browser."
            : "This permanently deletes your StudyFlow account and all synced study records. This action cannot be undone."
        }
        confirmLabel={isGuest ? "Clear Guest Data" : "Delete Account"}
        destructive
        loading={deletingAccount}
        onConfirm={handleDeleteOrReset}
      />
    </div>
  );
}
