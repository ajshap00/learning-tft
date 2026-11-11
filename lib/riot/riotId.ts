export type RiotIdParseError =
  | "empty"
  | "missing-tag"
  | "missing-name"
  | "too-many-hashes"
  | "name-too-long"
  | "tag-too-long"
  | "tag-has-space";

export type ParsedRiotId =
  | { ok: true; gameName: string; tagLine: string }
  | { ok: false; error: RiotIdParseError; message: string };

const MAX_NAME = 16;
const MAX_TAG = 5;

const messages: Record<RiotIdParseError, string> = {
  empty: "Type your Riot ID, like Name#NA1.",
  "missing-tag":
    "Add the part after the #, like #NA1. You can find it in the Riot client next to your name.",
  "missing-name": "Add your name before the #.",
  "too-many-hashes": "A Riot ID has only one #.",
  "name-too-long": `The name before the # can be at most ${MAX_NAME} characters.`,
  "tag-too-long": `The part after the # can be at most ${MAX_TAG} characters.`,
  "tag-has-space": "The part after the # has no spaces.",
};

function fail(error: RiotIdParseError): ParsedRiotId {
  return { ok: false, error, message: messages[error] };
}

/**
 * Splits "name#tag". Spaces around the # are trimmed; spaces inside the name
 * are kept because Riot names can contain them. Only the basics are checked;
 * Riot decides whether the ID exists.
 */
export function parseRiotId(input: string): ParsedRiotId {
  const text = input.trim();
  if (!text) return fail("empty");
  const parts = text.split("#");
  if (parts.length > 2) return fail("too-many-hashes");
  if (parts.length < 2) return fail("missing-tag");

  const gameName = parts[0].trim();
  const tagLine = parts[1].trim();
  if (!gameName) return fail("missing-name");
  if (!tagLine) return fail("missing-tag");
  if ([...gameName].length > MAX_NAME) return fail("name-too-long");
  if (/\s/.test(tagLine)) return fail("tag-has-space");
  if ([...tagLine].length > MAX_TAG) return fail("tag-too-long");
  return { ok: true, gameName, tagLine };
}
