import type { ElementType, HTMLAttributes, ReactNode } from "react";

type ContainerProps = HTMLAttributes<HTMLElement> & {
  /** "wide" for marketing and dashboards, "narrow" for reading and lesson screens. */
  width?: "wide" | "narrow";
  as?: ElementType;
  className?: string;
  children: ReactNode;
};

const widths = {
  wide: "max-w-6xl",
  narrow: "max-w-3xl",
};

export function Container({
  width = "wide",
  as: Tag = "div",
  className,
  children,
  ...rest
}: ContainerProps) {
  return (
    <Tag {...rest} className={`mx-auto w-full px-5 sm:px-8 ${widths[width]} ${className ?? ""}`}>
      {children}
    </Tag>
  );
}
