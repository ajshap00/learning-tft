"use client";

import { useEffect, useState } from "react";
import { clearMarker } from "@/lib/account/marker";
import { StatusNotice } from "@/components/ui/StatusNotice";
import { setAccountState } from "./accountState";
import { takeFlash } from "./localData";

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Rendered in the header's account slot on every page, with the signed-in
 * user's ID (or null for a guest). Tells the rest of the page who this is,
 * and with no session forgets the account marker, so anything done while
 * signed out is uploaded again at the next sign-in. Also shows a note left
 * by the previous page (after deleting an account).
 */
export function AccountSync({ userId }: { userId: string | null }) {
  const [flash, setFlashText] = useState<string | null>(null);

  useEffect(() => {
    setAccountState(userId ? { status: "signed-in", userId } : { status: "guest" });
    if (!userId) clearMarker(storage());
  }, [userId]);

  useEffect(() => {
    // Read once after mount: sessionStorage only exists in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFlashText(takeFlash());
  }, []);

  if (!flash) return null;
  return (
    <div className="fixed inset-x-0 top-3 z-50 flex justify-center px-4">
      <div className="flex max-w-xl items-start gap-2 rounded-control bg-surface shadow-lift motion-safe:animate-rise">
        <StatusNotice tone="success" className="flex-1">
          {flash}
        </StatusNotice>
        <button
          type="button"
          onClick={() => setFlashText(null)}
          className="m-1 inline-flex min-h-12 cursor-pointer items-center rounded-control px-3 text-base font-bold text-ink-muted hover:bg-raised hover:text-ink"
        >
          Close
        </button>
      </div>
    </div>
  );
}
