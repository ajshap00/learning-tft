import { PageTransition } from "@/components/site/PageTransition";

/** Fades between the pages under this folder (see PageTransition). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
