"use client";

import { useEffect, useState } from "react";

/**
 * A 3px yellow bar that runs under the site header while the next page loads
 * (2026-11-16: moved off the top stripe so it never reads as part of it),
 * so a tap on any link answers at once even when the page takes a moment.
 * It starts on a click on a same-site link to another address and ends when
 * the address changes (Next.js updates it once the new page is ready), on
 * back/forward, or after 15 seconds at most. It waits 120ms (--dur-fast) before showing,
 * so a page that opens at once never flashes it. Under reduced motion it
 * shows straight away at its end width, without moving. The header is not
 * sticky, so the bar is fixed to the window at the header's bottom edge as
 * it is when the load starts, or at the window's top once that edge has
 * scrolled out of view.
 */
export function NavProgress() {
  // null while idle; otherwise the bar's distance from the window's top.
  const [top, setTop] = useState<number | null>(null);

  useEffect(() => {
    let frame = 0;
    let timer = 0;

    function stop() {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      setTop(null);
    }

    // Capture phase: Next.js's Link cancels the browser's own navigation in its click handler, which runs later.
    function onClick(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if ((link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const to = new URL(link.href, window.location.href);
      const here = window.location;
      if (to.origin !== here.origin || (to.pathname === here.pathname && to.search === here.search)) return;

      stop();
      const from = here.href;
      const edge = document.querySelector("[data-site-header]")?.getBoundingClientRect().bottom ?? 0;
      setTop(Math.max(0, Math.round(edge)));
      const watch = () => {
        if (window.location.href !== from) stop();
        else frame = requestAnimationFrame(watch);
      };
      frame = requestAnimationFrame(watch);
      timer = window.setTimeout(stop, 15000);
    }

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", stop);
    return () => {
      stop();
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", stop);
    };
  }, []);

  if (top === null) return null;
  return <div data-nav-pending aria-hidden="true" className="nav-progress" style={{ top }} />;
}
