import { parseEntityId } from './entity-id';

describe('parseEntityId', () => {
  it('reads the identifiers the data service uses', () => {
    for (const id of ['monza', 'albert_park', 'las-vegas', 'A1', 'max_verstappen']) {
      expect(parseEntityId(id), id).toBe(id);
    }
  });

  it('rejects what is missing', () => {
    expect(parseEntityId(null)).toBeNull();
    expect(parseEntityId('')).toBeNull();
  });

  it('rejects anything that could not be an identifier', () => {
    for (const id of ['a b', 'a/b', '..', 'monza!', 'ñandú', ' monza', 'x'.repeat(61)]) {
      expect(parseEntityId(id), id).toBeNull();
    }
  });
});
