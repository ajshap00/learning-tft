import { AppHeader } from "./AppHeader";

/** The landing page's header: the same header as every page, with a little more room above and below. */
export function SiteHeader() {
  return <AppHeader className="py-4 sm:py-6" />;
}
