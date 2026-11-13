import "server-only";

import { unstable_rethrow } from "next/navigation";
import { isRiotError, publicRiotError, type PublicError } from "@/lib/riot/errors";

/** Shape of every error the app's API returns. */
export type ApiError = { error: { code: string; message: string; retryAfterSeconds?: number } };

export function errorResponse(code: string, message: string, status: number, retryAfterSeconds?: number) {
  const body: ApiError = { error: { code, message, ...(retryAfterSeconds ? { retryAfterSeconds } : {}) } };
  const headers: HeadersInit = retryAfterSeconds ? { "Retry-After": String(retryAfterSeconds) } : {};
  return Response.json(body, { status, headers });
}

/** For the signed-in routes when there is no session. */
export function signedOutResponse() {
  return errorResponse("signed-out", "Sign in first.", 401);
}

/** For a body that does not have the expected shape. */
export function badRequestResponse(message: string) {
  return errorResponse("bad-request", message, 400);
}

/** Turns a thrown error into a safe JSON response. Logs only the error name and message. */
export function failureResponse(error: unknown, context: string) {
  // Next's own signals (dynamic rendering, notFound, redirects) must pass through, not become a 500.
  unstable_rethrow(error);
  const info: PublicError = publicRiotError(error);
  if (!isRiotError(error) || info.code === "key" || info.code === "response") {
    const detail = error instanceof Error ? `${error.name}: ${error.message}` : "non-error thrown";
    console.error(`[${context}] ${detail}`);
  }
  return errorResponse(info.code, info.message, info.status, info.retryAfterSeconds);
}

/**
 * Reads a JSON body. Requiring the JSON content type also blocks plain
 * cross-site form posts, which cannot set it without the browser asking first.
 */
export async function readJson(request: Request): Promise<unknown> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("application/json")) return undefined;
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}
