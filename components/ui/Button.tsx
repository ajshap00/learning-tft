import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

/**
 * Four styles only (2026-11-16, visual audit). primary: pink, the one action on a site screen.
 * secondary: an outline for alternatives and repeats. quiet: a text button for small extras and Back.
 * advance: yellow, the next step through a lesson (Next card, Next step, Check, Next lesson, a track's
 * Start or Continue, a final quiz's Start), so moving through the course always looks the same; never
 * outside the lessons. No coloured edges, per-track fills or marquee labels.
 */
export type ButtonVariant = "primary" | "secondary" | "quiet" | "advance";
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
  "text-center no-underline transition-[translate,box-shadow,background-color,border-color,color] duration-fast ease-snap";

const sizes: Record<ButtonSize, string> = {
  /** 48px, the default. Labels are Bricolage 800 at the body step (18px). */
  md: "min-h-12 px-5 py-3 font-sans text-body leading-tight font-extrabold",
  /** 56px, a screen's main call to action (20px label). */
  lg: "min-h-14 px-6 py-4 font-sans text-h3 leading-tight font-extrabold sm:px-8",
  /**
   * Retiring: the home hero's old marquee call to action (Bungee, 64-80px). Phase 3 of the 2026-11-16
   * visual audit moves the hero to `lg`; then delete this size.
   */
  xl: "min-h-16 whitespace-nowrap leading-tight px-7 py-5 font-display text-xl tracking-wide sm:min-h-20 sm:px-14 sm:text-3xl",
};

/** Resting look, plus hover/press feedback that is dropped when disabled. */
const variants: Record<ButtonVariant, { rest: string; interactive: string }> = {
  primary: {
    rest: "bg-primary text-on-primary shadow-press",
    interactive: "cursor-pointer hover:bg-primary-strong active:translate-y-1 active:shadow-none",
  },
  secondary: {
    rest: "border border-line-strong bg-transparent text-ink",
    interactive: "cursor-pointer hover:border-ink-muted hover:bg-surface active:translate-y-px",
  },
  quiet: {
    rest: "bg-transparent text-ink-muted underline-offset-4",
    interactive: "cursor-pointer hover:text-ink hover:underline",
  },
  advance: {
    rest: "bg-accent text-on-accent shadow-press-accent",
    interactive: "cursor-pointer hover:bg-accent-strong active:translate-y-1 active:shadow-none",
  },
};

/**
 * Disabled: a flat, neutral look in place of the variant's colours (no faded
 * opacity, which left dark text on a dim colour), so the label stays readable
 * (ink-muted on sunken) and the button plainly reads as "not yet".
 */
const disabledFlat = "cursor-not-allowed border border-line-strong bg-sunken text-ink-muted shadow-none";
const disabledStyles: Record<ButtonVariant, string> = {
  primary: disabledFlat,
  secondary: disabledFlat,
  quiet: "cursor-not-allowed bg-transparent text-ink-muted",
  advance: disabledFlat,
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

/** The class string for an element that must look like a button but cannot be one (a form's submit inside a server action form, say). */
export const buttonClass = (variant: ButtonVariant = "primary", size: ButtonSize = "md") => classes(variant, size, false, false);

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
