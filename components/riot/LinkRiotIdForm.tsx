"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusNotice } from "@/components/ui/StatusNotice";
import { TextInput } from "@/components/ui/TextInput";
import { parseRiotId } from "@/lib/riot/riotId";

type FoundAccount = { gameName: string; tagLine: string };

type State =
  | { step: "enter"; busy: boolean; fieldError?: string; problem?: string }
  | { step: "confirm"; account: FoundAccount; busy: boolean; problem?: string };

type LinkResponse = { account?: FoundAccount; error?: { message: string } };

async function postLink(riotId: string, action: "lookup" | "save"): Promise<LinkResponse> {
  try {
    const response = await fetch("/api/riot/link", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ riotId, action }),
    });
    return (await response.json()) as LinkResponse;
  } catch {
    return { error: { message: "We couldn't reach the app. Check your internet connection and try again." } };
  }
}

/**
 * Two steps: type a Riot ID and look it up, then confirm the exact account
 * Riot found before it is saved. Only one main button is shown at a time.
 */
export function LinkRiotIdForm({ replacing }: { replacing: boolean }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const foundRef = useRef<HTMLDivElement>(null);
  const [riotId, setRiotId] = useState("");
  const [state, setState] = useState<State>({ step: "enter", busy: false });

  async function lookUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseRiotId(riotId);
    if (!parsed.ok) {
      setState({ step: "enter", busy: false, fieldError: parsed.message });
      inputRef.current?.focus();
      return;
    }
    setState({ step: "enter", busy: true });
    const result = await postLink(riotId, "lookup");
    if (result.account) {
      setState({ step: "confirm", account: result.account, busy: false });
      // The button that had focus is gone; move focus to the found account.
      requestAnimationFrame(() => foundRef.current?.focus());
    } else {
      setState({ step: "enter", busy: false, problem: result.error?.message });
    }
  }

  async function save(account: FoundAccount) {
    setState({ step: "confirm", account, busy: true });
    const result = await postLink(`${account.gameName}#${account.tagLine}`, "save");
    if (result.account) {
      router.push("/matches");
      router.refresh();
    } else {
      setState({ step: "confirm", account, busy: false, problem: result.error?.message });
    }
  }

  function searchAgain() {
    setState({ step: "enter", busy: false });
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  if (state.step === "confirm") {
    const { account, busy, problem } = state;
    return (
      <div>
        <Card
          ref={foundRef}
          tabIndex={-1}
          padding="lg"
          className="text-center focus-visible:outline-offset-4"
        >
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-ink-muted">
            We found this account
          </p>
          <p className="mt-3 font-display text-3xl font-semibold break-words sm:text-4xl">
            {account.gameName}
            <span className="text-ink-muted">#{account.tagLine}</span>
          </p>
          <p className="mx-auto mt-4 max-w-md text-base text-ink-muted">
            {replacing
              ? "Linking it replaces your current Riot ID. Games from the old one will be removed from your list."
              : "Is this you? We'll only look at games you have already finished."}
          </p>
        </Card>
        {problem && (
          <StatusNotice tone="problem" className="mt-6">
            {problem}
          </StatusNotice>
        )}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row-reverse sm:justify-end">
          <Button
            size="lg"
            fullWidth
            className="sm:w-auto"
            disabled={busy}
            aria-busy={busy || undefined}
            onClick={() => save(account)}
          >
            {busy ? "Linking…" : "Yes, link this account"}
          </Button>
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            className="sm:w-auto"
            disabled={busy}
            onClick={searchAgain}
          >
            No, search again
          </Button>
        </div>
      </div>
    );
  }

  const { busy, fieldError, problem } = state;
  return (
    <form onSubmit={lookUp} noValidate>
      <TextInput
        ref={inputRef}
        label="Your Riot ID"
        hint="Your name, a #, then your tag, exactly as the Riot client shows it next to your name. For example: Name#1234."
        name="riotId"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="search"
        maxLength={40}
        value={riotId}
        onChange={(event) => setRiotId(event.target.value)}
        error={fieldError}
      />
      {problem && (
        <StatusNotice tone="problem" className="mt-6">
          {problem}
        </StatusNotice>
      )}
      <Button
        type="submit"
        size="lg"
        fullWidth
        className="mt-6 sm:w-auto"
        disabled={busy}
        aria-busy={busy || undefined}
      >
        {busy ? "Looking it up…" : "Find my account"}
      </Button>
    </form>
  );
}
