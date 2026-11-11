import { LessonHeader } from "@/components/lesson/LessonHeader";
import { SiteFooter } from "@/components/site/SiteFooter";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <LessonHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
