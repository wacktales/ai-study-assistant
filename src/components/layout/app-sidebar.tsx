"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  FileText,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  Home,
  Info,
  Layers,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sun,
  Timer,
} from "lucide-react";
import { useTheme } from "next-themes";
import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useIsClient } from "@/lib/hooks/use-is-client";
import { useWorkspace } from "@/components/providers/workspace-provider";

const ABOUT_NAV_ITEM = { href: "/about", label: "About & Credits", icon: Info } as const;

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: Home },
  { href: "/focus", label: "Focus Room", icon: Timer },
  { href: "/learning", label: "My Learning", icon: BookOpen },
  { href: "/planner", label: "Planner", icon: CalendarDays },
  { href: "/progress", label: "Progress", icon: BarChart3 },
  ABOUT_NAV_ITEM,
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

const QUICK_LINKS = [
  { href: "/learning?tab=materials", label: "Study Materials", icon: FolderOpen },
  { href: "/learning?tab=notes", label: "Notes Library", icon: FileText },
  { href: "/learning?tab=flashcards", label: "Flashcards", icon: Layers },
  { href: "/learning?tab=quizzes", label: "Practice Quizzes", icon: HelpCircle },
  { href: "/planner?view=exams", label: "Exam Schedule", icon: GraduationCap },
] as const;

interface AppSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function AppSidebar({ collapsed, onToggleCollapse }: AppSidebarProps) {
  const pathname = usePathname();
  const aboutActive = pathname === ABOUT_NAV_ITEM.href;
  const { theme, resolvedTheme, setTheme } = useTheme();
  const mounted = useIsClient();
  const { workspace, loading, updatePreferences } = useWorkspace();
  const { showToast } = useToast();
  const [savingTheme, setSavingTheme] = React.useState(false);

  async function toggleTheme() {
    const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
    setSavingTheme(true);
    setTheme(nextTheme);
    try {
      await updatePreferences({ theme: nextTheme });
    } catch {
      setTheme(theme ?? "system");
      showToast({ title: "Could not save theme", type: "error" });
    } finally {
      setSavingTheme(false);
    }
  }

  const initials = (workspace?.profile.fullName ?? "Student")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const pendingTaskCount =
    workspace?.tasks.filter((t) => !t.completed).length ?? 0;

  return (
    <aside
      aria-label="Primary Navigation"
      className={cn(
        "flex h-screen sticky top-0 flex-col bg-sidebar border-r border-sidebar-border transition-all duration-200 select-none",
        collapsed ? "w-[72px]" : "w-[248px]",
      )}
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 pt-6 pb-5">
        <Link
          href="/dashboard"
          className={cn(
            "flex items-center gap-2.5 font-semibold tracking-tight",
            collapsed && "justify-center",
          )}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sidebar-active text-sidebar-active-foreground shadow-sm">
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4 text-white"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3L4 7.5L12 12L20 7.5L12 3Z" />
              <path d="M4 12.5L12 17L20 12.5" />
              <path d="M4 17L12 21.5L20 17" />
            </svg>
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <span className="block text-[15px] font-bold text-foreground">
                Aqedivo
              </span>
              <span className="block text-[11px] font-normal text-muted-foreground">
                AI Study Assistant
              </span>
            </div>
          )}
        </Link>
        {!collapsed && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Collapse sidebar"
            onClick={onToggleCollapse}
            className="text-muted-foreground hover:text-foreground"
          >
            <PanelLeftClose className="h-4 w-4" />
          </Button>
        )}
      </div>

      {collapsed && (
        <div className="flex justify-center border-b border-sidebar-border py-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Expand sidebar"
            onClick={onToggleCollapse}
            className="text-muted-foreground hover:text-foreground"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Primary Navigation */}
      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.filter((item) => item.href !== ABOUT_NAV_ITEM.href).map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors",
                isActive
                  ? "bg-sidebar-active text-sidebar-active-foreground shadow-sm"
                  : "text-sidebar-foreground hover:bg-sidebar-muted hover:text-foreground",
                collapsed && "justify-center px-2",
              )}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              {!collapsed && (
                <span className="flex-1">{item.label}</span>
              )}
              {!collapsed &&
                item.href === "/planner" &&
                pendingTaskCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary px-1">
                    {pendingTaskCount}
                  </span>
                )}
            </Link>
          );
        })}

        {/* Quick Links Section */}
        {!collapsed && (
          <div className="pt-6">
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Quick Links
            </p>
            {QUICK_LINKS.map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium text-sidebar-foreground hover:bg-sidebar-muted hover:text-foreground transition-colors"
                >
                  <Icon className="h-[16px] w-[16px] shrink-0" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </nav>

      {/* Bottom Section */}
      <div className="border-t border-sidebar-border p-3 space-y-3">
        <Link
          href={ABOUT_NAV_ITEM.href}
          aria-label={collapsed ? ABOUT_NAV_ITEM.label : undefined}
          aria-current={aboutActive ? "page" : undefined}
          title={collapsed ? ABOUT_NAV_ITEM.label : undefined}
          className={cn(
            "flex h-9 items-center gap-2 rounded-xl px-4 text-[13px] font-medium transition-colors",
            aboutActive
              ? "bg-sidebar-active text-sidebar-active-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
            collapsed && "justify-center px-0",
          )}
        >
          <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!collapsed && ABOUT_NAV_ITEM.label}
        </Link>

        {/* Theme Toggle */}
        <Button
          variant="ghost"
          size={collapsed ? "icon" : "default"}
          className={cn(
            "w-full text-muted-foreground hover:text-foreground",
            collapsed ? "mx-auto" : "justify-start",
          )}
          aria-label="Toggle color theme"
          disabled={!mounted || loading || !workspace || savingTheme}
          onClick={() => void toggleTheme()}
        >
          {mounted && resolvedTheme === "dark" ? (
            <Sun className="h-4 w-4 shrink-0" />
          ) : (
            <Moon className="h-4 w-4 shrink-0" />
          )}
          {!collapsed && (
            <span className="text-[13px]">
              {mounted && resolvedTheme === "dark" ? "Light Mode" : "Dark Mode"}
            </span>
          )}
        </Button>

        {/* User Profile Card */}
        {!collapsed && (
          <div className="flex items-center gap-3 rounded-xl bg-sidebar-muted/50 px-3 py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-foreground">
                {workspace?.profile.fullName ?? "Student"}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {workspace?.profile.educationLevel ?? "Learner"}
              </p>
            </div>
            <div className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
          </div>
        )}
      </div>
    </aside>
  );
}
