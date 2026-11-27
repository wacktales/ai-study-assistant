import * as React from "react";
import { AppShell } from "@/components/layout/app-shell";
import { GuestMigrationDialog } from "@/components/layout/guest-migration-dialog";
import { MonitoringProvider } from "@/components/providers/monitoring-provider";
import { FloatingMonitor } from "@/components/focus/floating-monitor";

export default function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppShell>
      <GuestMigrationDialog />
      <React.Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
            Loading study workspace...
          </div>
        }
      >
        <MonitoringProvider>
          {children}
          <FloatingMonitor />
        </MonitoringProvider>
      </React.Suspense>
    </AppShell>
  );
}
