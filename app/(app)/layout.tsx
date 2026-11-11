import { SiteFooter } from "@/components/site/SiteFooter";

/** Shared frame for app screens. Each section adds its own header (lessons vs. player screens). */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      {children}
      <SiteFooter />
    </div>
  );
}
