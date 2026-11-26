"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Bell, Camera, Palette, Shield, Timer, User } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useIsClient } from "@/lib/hooks/use-is-client";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const mounted = useIsClient();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Settings</h2>
        <p className="text-sm text-muted-foreground">
          Customize your study theme, timer preferences, notifications, webcam
          privacy controls, and account management.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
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
          <CardContent className="flex flex-wrap gap-2">
            {(["light", "dark", "system"] as const).map((option) => (
              <Button
                key={option}
                variant={mounted && theme === option ? "default" : "outline"}
                onClick={() => setTheme(option)}
                className="capitalize"
              >
                {option}
              </Button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-primary" />
              Account & Cloud Sync
            </CardTitle>
            <CardDescription>
              Supabase authentication, Guest Mode, export, and account deletion
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <Badge variant="secondary">Arriving in Phase 2</Badge>
            <span className="text-xs text-muted-foreground">
              UI Preview Mode
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Timer className="h-5 w-5 text-primary" />
              Timer & Notifications
            </CardTitle>
            <CardDescription>
              Focus/break lengths, daily study goal, and break alerts
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-2 text-xs text-muted-foreground">
            <Bell className="h-4 w-4 text-primary" />
            <span>Configurable timer preferences arrive in Phase 3.</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5 text-primary" />
              Webcam & Privacy Controls
            </CardTitle>
            <CardDescription>
              Toggle individual on-device focus indicators (Phases 6–8)
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-2 text-xs text-muted-foreground">
            <Shield className="h-4 w-4 text-emerald-500" />
            <span>
              All video processing stays in your browser—no footage is stored.
            </span>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
