import { useId, type ComponentPropsWithRef } from "react";

type TextInputProps = Omit<ComponentPropsWithRef<"input">, "id"> & {
  label: string;
  /** Short help shown under the label. */
  hint?: string;
  /** Problem with the value. Shown under the field with a text label, not by colour alone. */
  error?: string;
};

/** Labelled text field, 56px tall, with optional hint and error text wired to aria-describedby. */
export function TextInput({ label, hint, error, className, ...rest }: TextInputProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="block text-body font-bold">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="mt-1 text-small text-ink-muted">
          {hint}
        </p>
      )}
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`mt-3 block min-h-14 w-full rounded-control border-2 bg-surface px-4 py-3 text-body text-ink placeholder:text-ink-muted ${
          error ? "border-retry" : "border-line-strong hover:border-ink-muted"
        }`}
        {...rest}
      />
      {error && (
        <p id={errorId} className="mt-2 text-small font-bold text-retry">
          <span className="sr-only">Problem: </span>
          {error}
        </p>
      )}
    </div>
  );
}
