"use client";

import { useSyncExternalStore } from "react";
import type { PressVerb } from "@/content/lessons/practice";

/**
 * The verb for pressing a part of a picture: "Tap" on a touch screen with no
 * mouse, "Click" otherwise. The server and the first paint say "Click"; the
 * word switches once the browser has said what it is, and again if a mouse
 * is plugged in or removed.
 */
const QUERY = "(hover: none) and (pointer: coarse)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function usePressVerb(): PressVerb {
  return useSyncExternalStore(
    subscribe,
    () => (window.matchMedia(QUERY).matches ? "Tap" : "Click"),
    () => "Click",
  );
}
