import type { ElementType, HTMLAttributes, ReactNode, Ref } from "react";

type CardProps = HTMLAttributes<HTMLElement> & {
  ref?: Ref<HTMLElement>;
  as?: ElementType;
  /** "md" for compact cards, "lg" for a screen's main panel. */
  padding?: "none" | "md" | "lg";
  /** "card" is the default resting surface; "lift" floats it a little more for a hero moment. */
  elevation?: "card" | "lift";
  className?: string;
  children: ReactNode;
};

const paddings = {
  none: "",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

const elevations = {
  card: "shadow-card",
  lift: "shadow-lift",
};

export function Card({
  as: Tag = "div",
  padding = "md",
  elevation = "card",
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <Tag
      {...rest}
      className={`rounded-card border border-line bg-surface ${paddings[padding]} ${elevations[elevation]} ${className ?? ""}`}
    >
      {children}
    </Tag>
  );
}
