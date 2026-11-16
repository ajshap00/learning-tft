"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/Button";
import { LESSONS_HREF } from "@/lib/lessons/types";

/**
 * The 404 page's way back: the home page always, and the lessons first when
 * the lost address was under /lessons. The address is only known in the
 * browser, so the lessons button joins once it is read.
 */
export function NotFoundActions() {
  return (
    <Suspense fallback={<Actions underLessons={false} />}>
      <CurrentActions />
    </Suspense>
  );
}

function CurrentActions() {
  const pathname = usePathname();
  return <Actions underLessons={pathname === "/lessons" || (pathname?.startsWith("/lessons/") ?? false)} />;
}

function Actions({ underLessons }: { underLessons: boolean }) {
  return (
    <div className="mt-8 flex flex-col gap-3 sm:flex-row">
      {underLessons && (
        <Button href={LESSONS_HREF} size="lg" fullWidth className="sm:w-auto">
          Go to the lessons
        </Button>
      )}
      <Button href="/" size="lg" variant={underLessons ? "secondary" : "primary"} fullWidth className="sm:w-auto">
        Go to the home page
      </Button>
    </div>
  );
}
