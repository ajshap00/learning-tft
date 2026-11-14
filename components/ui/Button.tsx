import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

/**
 * primary: pink, the one action on a site screen. advance: yellow, the next step in a lesson (Next card, Next step,
 * Check, Next lesson, Start or Continue a track, the quizzes hub's Start quiz or Carry on), so moving through the
 * course always looks the same. secondary: a quiet lit tile for alternatives. ghost: a pink text button for small extras.
 */
export type ButtonVariant = "primary" | "advance" | "secondary" | "ghost";
export type ButtonSize = "md" | "lg" | "xl";

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Stretch to the width of the parent. Use for the main action on phone screens. */
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
};

type ButtonAsButton = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof CommonProps> & {
    href?: undefined;
  };

type ButtonAsLink = CommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof CommonProps | "href"> & {
    href: string;
    /** A disabled link renders as inert text with aria-disabled. */
    disabled?: boolean;
  };

export type ButtonProps = ButtonAsButton | ButtonAsLink;

const base =
  "inline-flex select-none items-center justify-center gap-2.5 rounded-control " +
  "leading-tight text-center no-underline transition-[translate,box-shadow,background-color,color] duration-150 ease-snap";

const sizes: Record<ButtonSize, string> = {
  md: "min-h-12 px-5 py-3 font-sans text-base font-bold",
  lg: "min-h-14 px-5 py-4 font-sans text-lg font-bold sm:px-7",
  /** The landing page's one big call to action: marquee type, extra tall. */
  xl: "min-h-16 whitespace-nowrap px-7 py-5 font-display text-xl tracking-wide sm:min-h-20 sm:px-14 sm:text-3xl",
};

/** Resting look, plus hover/press feedback that is dropped when disabled. */
const variants: Record<ButtonVariant, { rest: string; interactive: string }> = {
  primary: {
    rest: "bg-primary text-on-primary shadow-press",
    interactive: "cursor-pointer hover:bg-primary-strong active:translate-y-1 active:shadow-none",
  },
  advance: {
    rest: "bg-accent text-on-accent shadow-press-accent",
    interactive: "cursor-pointer hover:bg-accent-strong active:translate-y-1 active:shadow-none",
  },
  secondary: {
    rest: "border-2 border-line-strong bg-surface text-ink shadow-press-quiet",
    interactive:
      "cursor-pointer hover:border-ink-muted active:translate-y-[3px] active:shadow-none",
  },
  ghost: {
    rest: "bg-transparent text-primary underline-offset-4",
    interactive: "cursor-pointer hover:bg-primary-tint hover:underline",
  },
};

/**
 * Disabled: a flat, neutral look in place of the variant's colours (no faded
 * opacity, which left dark text on a dim colour), so the label stays readable
 * (ink-muted on sunken) and the button plainly reads as "not yet".
 */
const disabledFlat = "cursor-not-allowed border-2 border-line-strong bg-sunken text-ink-muted shadow-none";
const disabledStyles: Record<ButtonVariant, string> = {
  primary: disabledFlat,
  advance: disabledFlat,
  secondary: disabledFlat,
  ghost: "cursor-not-allowed bg-transparent text-ink-muted",
};

function classes(
  variant: ButtonVariant,
  size: ButtonSize,
  fullWidth: boolean,
  disabled: boolean,
  className?: string,
) {
  return [
    base,
    sizes[size],
    disabled ? disabledStyles[variant] : `${variants[variant].rest} ${variants[variant].interactive}`,
    fullWidth ? "w-full" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function Button(props: ButtonProps) {
  if (props.href !== undefined) {
    const {
      variant = "primary",
      size = "md",
      fullWidth = false,
      disabled = false,
      className,
      children,
      href,
      ...rest
    } = props;
    const cls = classes(variant, size, fullWidth, disabled, className);

    if (disabled) {
      return (
        <span role="link" aria-disabled="true" className={cls}>
          {children}
        </span>
      );
    }
    return (
      <Link href={href} className={cls} {...rest}>
        {children}
      </Link>
    );
  }

  const {
    variant = "primary",
    size = "md",
    fullWidth = false,
    className,
    children,
    type = "button",
    disabled = false,
    ...rest
  } = props;

  return (
    <button
      type={type}
      disabled={disabled}
      className={classes(variant, size, fullWidth, disabled, className)}
      {...rest}
    >
      {children}
    </button>
  );
}
