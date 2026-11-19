import type { HTMLAttributes, ReactNode } from "react";

type ContainerProps = HTMLAttributes<HTMLDivElement> & {
  /**
   * "wide" for marketing and dashboards, "narrow" for reading and lesson
   * screens. A narrow column still starts at the wide column's left edge (in
   * line with the logo), so the left edge doesn't jump between pages.
   */
  width?: "wide" | "narrow";
  className?: string;
  children: ReactNode;
};

export function Container({
  width = "wide",
  className,
  children,
  ...rest
}: ContainerProps) {
  return (
    <div {...rest} className={`mx-auto w-full max-w-6xl px-5 sm:px-8 ${className ?? ""}`}>
      {width === "narrow" ? <div className="max-w-3xl">{children}</div> : children}
    </div>
  );
}
