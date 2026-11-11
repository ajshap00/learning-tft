import { AppHeader } from "@/components/site/AppHeader";

/** Player screens (link Riot ID, games) share a header with links to lessons and games. */
export default function PlayerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader />
      <main className="flex-1">{children}</main>
    </>
  );
}
