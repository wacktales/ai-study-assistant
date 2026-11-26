"use client";

import * as React from "react";

const emptySubscribe = () => () => {};

/** Returns true on the client after hydration without triggering cascading effect renders. */
export function useIsClient(): boolean {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}
