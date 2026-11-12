/**
 * Short names in a line, "A · B · C". Each name keeps its dot with it, so a
 * wrapped line never starts with a stray "·".
 */
export function DotList({ items, className = "" }: { items: string[]; className?: string }) {
  return (
    <span className={className}>
      {items.map((item, i) => (
        <span key={`${item}-${i}`}>
          <span className="whitespace-nowrap">
            {item}
            {i < items.length - 1 && <span aria-hidden="true"> ·</span>}
          </span>
          {i < items.length - 1 && <span className="sr-only">,</span>}{" "}
        </span>
      ))}
    </span>
  );
}
