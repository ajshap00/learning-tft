"use client";

import { useState } from "react";
import { maskEmail } from "@/lib/player/profile-view";

/**
 * The signed-in email, partly hidden on screen ("ajs•••@gmail.com") so it is
 * safe on a shared or streamed screen, with a Show / Hide button. Display
 * only: nothing about the account changes.
 */
export function MaskedEmail({ email }: { email: string }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <strong className="font-bold break-all text-ink">{shown ? email : maskEmail(email)}</strong>{" "}
      <button
        type="button"
        aria-pressed={shown}
        onClick={() => setShown((v) => !v)}
        className="-my-3 inline-block cursor-pointer rounded-sm bg-transparent py-3 text-sm font-bold text-ink-muted underline decoration-ink-muted/50 underline-offset-4 transition-colors duration-fast hover:text-ink"
      >
        {shown ? "Hide" : "Show"}
        <span className="sr-only"> email</span>
      </button>
    </>
  );
}
