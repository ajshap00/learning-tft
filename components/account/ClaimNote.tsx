"use client";

import { useEffect } from "react";
import { StatusNotice } from "@/components/ui/StatusNotice";

/** The one-time note about what moved into the account; once shown, its cookie is forgotten. */
export function ClaimNote({ text, tone }: { text: string; tone: "success" | "info" }) {
  useEffect(() => {
    void fetch("/api/account/claim-note", { method: "DELETE", credentials: "same-origin" }).catch(() => undefined);
  }, []);
  return (
    <StatusNotice tone={tone} label={tone === "success" ? "Moved to your account" : "Your account kept its Riot ID"} className="mt-4 max-w-prose">
      {text}
    </StatusNotice>
  );
}
