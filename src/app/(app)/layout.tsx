import * as React from "react";
import { AppShell } from "@/components/layout/app-shell";
import { GuestMigrationDialog } from "@/components/layout/guest-migration-dialog";

export default function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppShell>
      <GuestMigrationDialog />
      {children}
    </AppShell>
  );
}
