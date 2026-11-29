import { describe, expect, it } from 'vitest';
import { missingKeys } from './prune';

describe('missingKeys', () => {
  const e = [
    { source: 'a', key: 'x' },
    { source: 'a', key: 'y' },
    { source: 'b', key: 'x' },
  ];
  it('lists entries of the source that the catalog lacks', () => {
    expect(missingKeys(e, 'a', [{ key: 'x' }])).toEqual(['y']);
  });
  it('removes nothing for an empty catalog', () => {
    expect(missingKeys(e, 'a', [])).toEqual([]);
  });
});
