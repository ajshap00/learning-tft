"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/TextInput";
import { clearLocalLearningData, setFlash } from "./localData";

/**
 * Delete the account (or a guest's data) behind a typed "delete". The server
 * deletes everything tied to the player and clears the cookies; then this
 * browser forgets its lesson and quiz copies and goes home with a note.
 */
export function DeleteDataForm({ action }: { action: string }) {
  const [typed, setTyped] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const ready = typed.trim().toLowerCase() === "delete";

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) return;
    setState("busy");
    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirm: "delete" }),
        credentials: "same-origin",
      });
      if (!response.ok) throw new Error(String(response.status));
    } catch {
      setState("failed");
      return;
    }
    clearLocalLearningData();
    setFlash("Your data has been deleted.");
    // A full page load on purpose: every part of the page (the header's account corner too) starts fresh as a guest.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 flex max-w-md flex-col gap-3">
      <TextInput
        label='Type "delete" to confirm'
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
      />
      <Button type="submit" variant="secondary" disabled={!ready || state === "busy"} className="self-start">
        {state === "busy" ? "Deleting…" : action}
      </Button>
      {state === "failed" && (
        <p role="alert" className="m-0 text-base text-retry">
          Nothing was deleted: we couldn&apos;t reach the site. Check your internet connection and try again.
        </p>
      )}
    </form>
  );
}
