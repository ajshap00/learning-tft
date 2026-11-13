"use client";

import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { useAccountState } from "./accountState";

/**
 * A quiet line for guests: what they have is saved in this browser only, and
 * signing in keeps it on any device. Never blocks anything, and shows only
 * once the header knows this is a guest (never to a signed-in player).
 */
export function GuestPrompt({
  text = "Saved in this browser only.",
  action = "Sign in to keep this on any device",
  className = "",
}: {
  text?: string;
  action?: string;
  className?: string;
}) {
  const account = useAccountState();
  const pathname = usePathname();
  if (account.status !== "guest") return null;
  const href = pathname ? `/sign-in?next=${encodeURIComponent(pathname)}` : "/sign-in";
  return (
    <div className={`flex flex-col items-center gap-2 text-center sm:flex-row sm:justify-center sm:gap-3 ${className}`}>
      <p className="m-0 text-base text-ink-muted">{text}</p>
      <Button href={href} variant="secondary">
        {action}
      </Button>
    </div>
  );
}
