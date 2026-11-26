import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { TimerProvider } from "@/components/providers/timer-provider";

export const metadata: Metadata = {
  title: "StudyFlow — AI Study Assistant",
  description:
    "Organize your academic tasks, run focused Pomodoro sessions with privacy-first local webcam insights, and master your coursework.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <ToastProvider>
            <WorkspaceProvider>
              <TimerProvider>{children}</TimerProvider>
            </WorkspaceProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
