"use client";

import { createContext, useContext, useId, type ReactNode } from "react";
import { guideCss } from "@/lib/lessons/focus-regions";

/** The part of the picture the open card points at, with its words ("the damage checklist"). */
export type PictureFocus = { region: string; label: string };

const RegionContext = createContext<string | null>(null);
const TaskContext = createContext<string | null>(null);

/**
 * For a picture that has its own way to point at a part (the game screen's picked part): the part the open card
 * points at, or null.
 */
export function useFocusedRegion(): string | null {
  return useContext(RegionContext);
}

/**
 * The lesson's one line saying what to do with the picture, for the picture's frame (`Stage`) to show as one quiet
 * line under its label, next to its controls. Null outside a guided picture.
 */
export function useGuideTask(): string | null {
  return useContext(TaskContext);
}

/**
 * The lesson picture, linked to the open reading card. When the card points at a part of the picture (a section's
 * `focus`), that part gets a dashed cream outline (`guideCss`); the rest of the picture stays as it is. There is no
 * heading or control above the picture (owner, 2026-11-14: the "Look here first" block competed with the picture):
 * the picture's task line goes to its frame (`useGuideTask`, shown by `Stage` under its label), and on phones the
 * card itself links to the part. Only looks change: nothing is hidden from screen readers or the keyboard.
 */
export function PictureGuide({
  focus,
  task,
  children,
}: {
  /** The open card's part of the picture, or null. */
  focus: PictureFocus | null;
  /** The lesson's one line saying what to do with the picture. */
  task: string;
  children: ReactNode;
}) {
  const scope = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const region = focus ? focus.region : null;
  const css = guideCss(scope, region);
  return (
    <div data-guide={scope}>
      {css && <style>{css}</style>}
      <TaskContext.Provider value={task}>
        <RegionContext.Provider value={region}>{children}</RegionContext.Provider>
      </TaskContext.Provider>
    </div>
  );
}
