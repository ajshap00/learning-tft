import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

/**
 * The home page's own buttons (owner ruling 2026-11-19: the homepage keeps its
 * look from before the 2026-11-16 visual audit). The site-wide ui/Button moved
 * on to four flat styles; this keeps the home page's earlier ones here only:
 * primary, the pink action with its pressed key edge; secondary, a lit tile with
 * a 2px edge and a dark key edge; and the hero's `xl` marquee size in Bungee.
 * Do not use it outside components/home and the home page.
 */
type HomeButtonVariant = "primary" | "secondary";
type HomeButtonSize = "lg" | "xl";

type CommonProps = { variant?: HomeButtonVariant; size?: HomeButtonSize; className?: string; children: ReactNode };
type AsButton = CommonProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof CommonProps> & { href?: undefined };
type AsLink = CommonProps & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof CommonProps | "href"> & { href: string };

const BASE =
  "inline-flex select-none items-center justify-center gap-2.5 rounded-control leading-tight text-center no-underline " +
  "transition-[translate,box-shadow,background-color,border-color,color] duration-fast ease-snap";

const SIZES: Record<HomeButtonSize, string> = {
  lg: "min-h-14 px-5 py-4 font-sans text-lg font-bold sm:px-7",
  /** The hero's one big call to action: marquee type, extra tall. */
  xl: "min-h-16 whitespace-nowrap px-7 py-5 font-display text-xl tracking-wide sm:min-h-20 sm:px-14 sm:text-3xl",
};

const VARIANTS: Record<HomeButtonVariant, string> = {
  primary: "cursor-pointer bg-primary text-on-primary shadow-press hover:bg-primary-strong active:translate-y-1 active:shadow-none",
  secondary: "cursor-pointer border-2 border-line-strong bg-surface text-ink shadow-press-quiet hover:border-ink-muted active:translate-y-[3px] active:shadow-none",
};

/** Disabled: flat and neutral, the label still readable (ink-muted on sunken). */
const DISABLED = "cursor-not-allowed border-2 border-line-strong bg-sunken text-ink-muted shadow-none";

export function HomeButton(props: AsButton | AsLink) {
  const { variant = "primary", size = "lg", className = "", children } = props;
  if (props.href !== undefined) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { variant: _v, size: _s, className: _c, children: _ch, href, ...rest } = props;
    return (
      <Link href={href} className={`${BASE} ${SIZES[size]} ${VARIANTS[variant]} ${className}`} {...rest}>
        {children}
      </Link>
    );
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { variant: _v, size: _s, className: _c, children: _ch, type = "button", disabled = false, ...rest } = props;
  return (
    <button type={type} disabled={disabled} className={`${BASE} ${SIZES[size]} ${disabled ? DISABLED : VARIANTS[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}
