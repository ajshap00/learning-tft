"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";

/** How long the button says "Copied" before it reads "Copy team code" again. */
const COPIED_MS = 2000;

/**
 * "Copy team code": puts the board's team code (lib/boards/team-code, built on the server) on the
 * clipboard, for the game's Team Planner (Import). The label reads "Copied" for two seconds and a
 * screen reader hears it. Where the clipboard is not available or refuses, the code is shown in a
 * read-only field, selected, so it can be copied by hand.
 */
export function CopyTeamCode({ code }: { code: string }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    if (state === "manual") field.current?.select();
  }, [state]);

  const copy = async () => {
    if (timer.current) clearTimeout(timer.current);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("No clipboard");
      await navigator.clipboard.writeText(code);
      setState("copied");
      setMessage("Team code copied.");
      timer.current = setTimeout(() => {
        setState("idle");
        setMessage("");
      }, COPIED_MS);
    } catch {
      setState("manual");
      setMessage("Copying didn't work. The code is selected below, so copy it yourself.");
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button variant="secondary" onClick={copy}>
          {/* Both labels share one cell, so the button keeps its width when it says "Copied". */}
          <span className="grid">
            <span aria-hidden="true" className="invisible col-start-1 row-start-1">
              Copy team code
            </span>
            <span className="col-start-1 row-start-1">{state === "copied" ? "Copied" : "Copy team code"}</span>
          </span>
        </Button>
        <p className="m-0 text-small text-ink-muted">Paste it into the Team Planner in game.</p>
      </div>
      {state === "manual" && (
        <input
          ref={field}
          readOnly
          value={code}
          aria-label="Team code"
          onFocus={(e) => e.currentTarget.select()}
          className="w-full max-w-[30rem] rounded-control border border-line-strong bg-sunken px-3 py-2 font-mono text-small text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        />
      )}
      <span aria-live="polite" className="sr-only">
        {message}
      </span>
    </div>
  );
}
