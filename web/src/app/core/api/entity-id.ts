/** Identifiers of the data service: lowercase letters in practice, with digits, `_` and `-`. */
const ENTITY_ID = /^[A-Za-z0-9_-]{1,60}$/;

/** Reads the identifier of a circuit, driver or team from an address, or `null` if it cannot be one. */
export function parseEntityId(id: string | null): string | null {
  return id !== null && ENTITY_ID.test(id) ? id : null;
}
