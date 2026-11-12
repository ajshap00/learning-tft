import { AppHeader } from "@/components/site/AppHeader";
import { SiteFooter } from "@/components/site/SiteFooter";

/** Shared frame for app screens, lessons included: one header with all five sections, then the page. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      {/* Lets keyboard users jump past the header. Hidden until it receives focus. */}
      <a
        href="#main"
        className="sr-only rounded-control bg-surface px-4 py-3 font-bold text-primary focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:shadow-card"
      >
        Skip to content
      </a>
      <AppHeader />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
