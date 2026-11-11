import type { ReactNode } from "react";
import { CheckIcon, RetryIcon } from "@/components/lesson/icons";

export type NoticeTone = "info" | "success" | "problem";

function InfoIcon({ size = 22 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.6v.1" />
    </svg>
  );
}

const tones: Record<NoticeTone, { box: string; label: string; icon: ReactNode }> = {
  info: { box: "bg-sunken text-ink", label: "Note", icon: <InfoIcon /> },
  success: { box: "bg-correct-tint text-correct", label: "Done", icon: <CheckIcon /> },
  problem: { box: "bg-retry-tint text-retry", label: "Something went wrong", icon: <RetryIcon /> },
};

/**
 * A short message after an action: icon, bold label and text, never colour
 * alone. Problems are announced right away; other notices politely.
 */
export function StatusNotice({
  tone,
  label,
  children,
  className,
}: {
  tone: NoticeTone;
  /** Overrides the default bold label ("Note", "Done", "Something went wrong"). */
  label?: string;
  children: ReactNode;
  className?: string;
}) {
  const style = tones[tone];
  return (
    <div
      role={tone === "problem" ? "alert" : "status"}
      className={`flex gap-3 rounded-control px-4 py-3 ${style.box} ${className ?? ""}`}
    >
      <span className="mt-0.5 shrink-0">{style.icon}</span>
      <p className="text-base leading-relaxed">
        <strong className="font-bold">{label ?? style.label}.</strong>{" "}
        <span className="text-ink">{children}</span>
      </p>
    </div>
  );
}
