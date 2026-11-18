// Small inline icons for the lesson player. Decorative: always paired with text.
type IconProps = { size?: number; className?: string };

function Svg({
  size = 22,
  className,
  strokeWidth = 2.5,
  children,
}: IconProps & { strokeWidth?: number; children: React.ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

/** A tick. `draw`: it draws itself once (animate-tick, a right answer), static under reduced motion. */
export function CheckIcon({ draw = false, ...props }: IconProps & { draw?: boolean }) {
  return (
    <Svg strokeWidth={3} {...props}>
      {draw ? <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} strokeDasharray={1} className="animate-tick" /> : <path d="M5 12.5l4.5 4.5L19 7.5" />}
    </Svg>
  );
}

/** A gentle "go around again" arrow for "Not quite". */
export function RetryIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
      <path d="M4.5 4.5v3.8h3.8" />
    </Svg>
  );
}

/** An open book, for the "New words" card. */
export function BookIcon(props: IconProps) {
  return (
    <Svg strokeWidth={2.2} {...props}>
      <path d="M12 6.5C10.3 5.2 7.8 4.5 4 4.5v13c3.8 0 6.3.7 8 2 1.7-1.3 4.2-2 8-2v-13c-3.8 0-6.3.7-8 2z" />
      <path d="M12 6.5v13" />
    </Svg>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Svg>
  );
}

export function ArrowDownIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 5v14M6 13l6 6 6-6" />
    </Svg>
  );
}

/** A disclosure's chevron: points down while closed; rotate it to show open. */
export function ChevronDownIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 9l6 6 6-6" />
    </Svg>
  );
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </Svg>
  );
}

export function StarIcon({ size = 22, className }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} className={className}>
      <path
        d="M12 3.2l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.6l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A gold coin, for costs. */
export function CoinIcon({ size = 16, className }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} className={className}>
      <circle cx="12" cy="12" r="10" fill="var(--color-accent)" />
      <circle cx="12" cy="12" r="6.5" fill="none" stroke="var(--color-on-accent)" strokeOpacity="0.35" strokeWidth="2" />
    </svg>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <Svg strokeWidth={3} {...props}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  );
}

/** A question mark, for quiz prompts. */
export function QuestionIcon(props: IconProps) {
  return (
    <Svg strokeWidth={2.75} {...props}>
      <path d="M9 9.2a3 3 0 1 1 4.6 2.5c-.9.6-1.6 1.3-1.6 2.6" />
      <path d="M12 18.2v.1" />
    </Svg>
  );
}

/** A sheet with a folded corner and a few lines, for the cheat sheet. */
export function SheetIcon(props: IconProps) {
  return (
    <Svg strokeWidth={2.2} {...props}>
      <path d="M14 3.5H7a1.5 1.5 0 0 0-1.5 1.5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z" />
      <path d="M14 3.5V8h4.5M9 12.5h6M9 16h4" />
    </Svg>
  );
}
