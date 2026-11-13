const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True when the value has the shape of a User ID (a UUID), so it is safe to look up. */
export function isUserId(value: string): boolean {
  return UUID.test(value);
}
