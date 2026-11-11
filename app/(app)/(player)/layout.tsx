import { AppHeader } from "@/components/site/AppHeader";

/** Player screens (link Riot ID, games) share a header with links to lessons and games. */
export default function PlayerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Lets keyboard users jump past the header. Hidden until it receives focus. */}
      <a
        href="#main"
        className="sr-only rounded-control bg-surface px-4 py-3 font-bold text-primary focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-10 focus:shadow-card"
      >
        Skip to content
      </a>
      <AppHeader />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
    </>
  );
}
