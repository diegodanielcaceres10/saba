/** Identifiers of the data service: lowercase letters in practice, with digits, `_` and `-`. */
const CIRCUIT_ID = /^[A-Za-z0-9_-]{1,60}$/;

/** Reads the identifier of a circuit from an address, or `null` if it cannot be one. */
export function parseCircuitId(id: string | null): string | null {
  return id !== null && CIRCUIT_ID.test(id) ? id : null;
}
