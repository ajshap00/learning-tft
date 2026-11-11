import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col">
      {/* The header floats over the full-screen hero. */}
      <div className="absolute inset-x-0 top-0 z-20">
        <SiteHeader />
      </div>
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
