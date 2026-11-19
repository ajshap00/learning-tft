import { readdirSync } from "node:fs";
import path from "node:path";
import { emptyGradebook, recordAnswer, type Gradebook } from "@/lib/quizzes/gradebook";
import type { QuizSubject } from "@/lib/quizzes/types";

/** Every .json file under a folder, at any depth. */
export function jsonFiles(dir: string): string[] {
  return (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith(".json")).map((f) => path.join(dir, f));
}

/** A fake fetch answer: the body as JSON, status 200 unless `init` says otherwise. */
export function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" }, ...init });
}

/** WCAG relative luminance of a "#rrggbb" colour. */
export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two "#rrggbb" colours (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** A gradebook with these answers ("1" right, "0" not) per subject, timed from `at` up, one second apart. */
export function gradebookOf(answers: Partial<Record<QuizSubject, string>>, at = 1_000_000): Gradebook {
  let b = emptyGradebook();
  for (const [subject, pattern] of Object.entries(answers) as [QuizSubject, string][]) {
    [...pattern].forEach((c, i) => {
      b = recordAnswer(b, subject, c === "1", undefined, at + i * 1000);
    });
  }
  return b;
}
