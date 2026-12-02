"use client";

import * as React from "react";
import { Pencil } from "lucide-react";
import { useTimer } from "@/components/providers/timer-provider";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import {
  clampSessionMinutes,
  formatSecondsMMSS,
  parseDurationInputToMinutes,
  SESSION_MINUTE_LIMITS,
  SESSION_PREFERENCE_KEY,
} from "@/lib/timer/pomodoro";
import type { SessionType } from "@/types/study";

const SESSION_NAMES: Record<SessionType, string> = {
  focus: "Focus",
  short_break: "Short break",
  long_break: "Long break",
};

/**
 * The big countdown clock. While the timer is idle, click it (or press
 * Enter/Space on it) to type a new length in minutes for the current mode.
 */
export function EditableTimerDisplay() {
  const { state, displaySeconds, plannedSeconds } = useTimer();
  const { updatePreferences } = useWorkspace();
  const { showToast } = useToast();

  const [editRequested, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);
  // Guards against Enter + blur both committing the same edit.
  const committingRef = React.useRef(false);

  const canEdit = state.status === "idle";
  const sessionType = state.sessionType;
  const limits = SESSION_MINUTE_LIMITS[sessionType];
  const currentMinutes = Math.round(plannedSeconds / 60);
  // If the timer starts (e.g. from the floating widget) the editor closes itself.
  const editing = editRequested && canEdit;

  React.useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  function beginEdit() {
    if (!canEdit) return;
    committingRef.current = false;
    setDraft(String(currentMinutes));
    setEditing(true);
  }

  function cancelEdit() {
    committingRef.current = true;
    setEditing(false);
  }

  async function commitEdit() {
    if (committingRef.current) return;
    committingRef.current = true;
    setEditing(false);

    const parsed = parseDurationInputToMinutes(draft);
    if (parsed === null) {
      showToast({
        title: "Couldn't read that time",
        description: `Type a number of minutes between ${limits.min} and ${limits.max} (e.g. 45 or 45:00).`,
        type: "error",
      });
      return;
    }

    const minutes = clampSessionMinutes(sessionType, parsed);
    if (minutes === currentMinutes) return;

    try {
      await updatePreferences({ [SESSION_PREFERENCE_KEY[sessionType]]: minutes });
      showToast({
        title: `${SESSION_NAMES[sessionType]} set to ${minutes} min`,
        description:
          minutes !== parsed
            ? `Adjusted to the allowed range (${limits.min}–${limits.max} min).`
            : "Saved — this is now your default length.",
        type: "success",
      });
    } catch {
      showToast({
        title: "Couldn't save the new length",
        type: "error",
      });
    }
  }

  return (
    <div className="flex flex-col items-center gap-1.5">
      {editing ? (
        <div className="flex items-baseline gap-2">
          <input
            ref={inputRef}
            type="text"
            inputMode="numeric"
            aria-label={`${SESSION_NAMES[sessionType]} length in minutes`}
            value={draft}
            maxLength={8}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => void commitEdit()}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void commitEdit();
              } else if (e.key === "Escape") {
                e.preventDefault();
                cancelEdit();
              }
            }}
            className="w-[4.5ch] rounded-2xl border-2 border-primary bg-muted/50 px-2 text-center font-mono text-6xl font-bold tracking-tight text-foreground focus:outline-none focus:ring-4 focus:ring-primary/25 sm:text-7xl"
          />
          <span className="text-2xl font-semibold text-muted-foreground">
            min
          </span>
        </div>
      ) : (
        <button
          type="button"
          aria-live="off"
          onClick={beginEdit}
          disabled={!canEdit}
          title={canEdit ? "Click to change the length" : undefined}
          aria-label={
            canEdit
              ? `${formatSecondsMMSS(displaySeconds)} — click to change the ${SESSION_NAMES[sessionType].toLowerCase()} length`
              : formatSecondsMMSS(displaySeconds)
          }
          className={cn(
            "group relative rounded-2xl px-3 font-mono text-6xl font-bold tracking-tight transition-colors sm:text-7xl",
            canEdit
              ? "cursor-text hover:bg-muted/60"
              : "cursor-default",
          )}
        >
          {formatSecondsMMSS(displaySeconds)}
          {canEdit && (
            <Pencil
              aria-hidden="true"
              className="absolute -right-5 top-2 h-4 w-4 text-muted-foreground opacity-50 transition-opacity group-hover:opacity-100"
            />
          )}
        </button>
      )}
      <p className="text-xs text-muted-foreground">
        {editing
          ? `Enter minutes (${limits.min}–${limits.max}) · Enter to save · Esc to cancel`
          : canEdit
            ? "Click the time to type a new length"
            : "Reset the timer to change its length"}
      </p>
    </div>
  );
}
