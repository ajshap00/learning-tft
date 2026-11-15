"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, type ButtonVariant } from "@/components/ui/Button";
import { StatusNotice, type NoticeTone } from "@/components/ui/StatusNotice";

type SyncResponse = {
  tone?: "success" | "info";
  message?: string;
  error?: { code: string; message: string };
};

/**
 * Asks the server to load new finished games, then refreshes the list. The
 * 2-minute limit and Riot problems come back as plain messages. `variant`:
 * Profile passes "secondary", so the lesson stays the tab's one main button.
 */
export function SyncButton({ label = "Check for new games", variant = "primary" }: { label?: string; variant?: ButtonVariant }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [notice, setNotice] = useState<{ tone: NoticeTone; message: string } | null>(null);

  async function sync() {
    setBusy(true);
    setNotice(null);
    let body: SyncResponse;
    try {
      const response = await fetch("/api/matches/sync", { method: "POST" });
      body = (await response.json()) as SyncResponse;
    } catch {
      body = { error: { code: "network", message: "We couldn't reach the site. Check your internet connection and try again." } };
    }
    setBusy(false);

    if (body.error) {
      setNotice({ tone: body.error.code === "cooldown" ? "info" : "problem", message: body.error.message });
      return;
    }
    setNotice({ tone: body.tone ?? "info", message: body.message ?? "Done." });
    startRefresh(() => router.refresh());
  }

  const working = busy || refreshing;
  return (
    <div>
      <Button
        size="lg"
        variant={variant}
        fullWidth
        className="sm:w-auto"
        onClick={sync}
        disabled={working}
        aria-busy={working || undefined}
      >
        {busy ? "Checking with Riot…" : refreshing ? "Updating your list…" : label}
      </Button>
      {/* Kept in the page at all times so screen readers announce changes. */}
      <div aria-live="polite" className="empty:hidden mt-4">
        {notice && <StatusNotice tone={notice.tone}>{notice.message}</StatusNotice>}
      </div>
    </div>
  );
}
