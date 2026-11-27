import { parseCircuitId } from './circuit-id';

describe('parseCircuitId', () => {
  it('reads the identifiers the data service uses', () => {
    for (const id of ['monza', 'albert_park', 'las-vegas', 'A1', 'americas']) {
      expect(parseCircuitId(id), id).toBe(id);
    }
  });

  it('rejects what is missing', () => {
    expect(parseCircuitId(null)).toBeNull();
    expect(parseCircuitId('')).toBeNull();
  });

  it('rejects anything that could not be an identifier', () => {
    for (const id of ['a b', 'a/b', '..', 'monza!', 'ñandú', ' monza', 'x'.repeat(61)]) {
      expect(parseCircuitId(id), id).toBeNull();
    }
  });
});
