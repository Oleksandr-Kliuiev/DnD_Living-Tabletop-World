import { describe, expect, it } from 'vitest';

import { readRemoteStatus } from './status.ts';

const good = { v: 1, campaign: 'c', hero: 'finn', hp: 4, max: 20, saves: { ok: 0, fail: 1 } };

describe('a hero’s status from the relay', () => {
  it('takes a hero of the book with whole numbers in range', () => {
    expect(readRemoteStatus(good, 'c', ['finn'], 7)).toEqual({
      hero: 'finn',
      hp: 4,
      max: 20,
      saves: { ok: 0, fail: 1 },
      at: 7,
    });
  });

  it('refuses another book, another hero, and numbers out of range', () => {
    expect(readRemoteStatus(good, 'other', ['finn'])).toBeNull();
    expect(readRemoteStatus(good, 'c', ['asya'])).toBeNull();
    expect(readRemoteStatus({ ...good, hp: 21 }, 'c', ['finn'])).toBeNull();
    expect(readRemoteStatus({ ...good, hp: 1.5 }, 'c', ['finn'])).toBeNull();
    expect(readRemoteStatus({ ...good, saves: { ok: 4, fail: 0 } }, 'c', ['finn'])).toBeNull();
    expect(readRemoteStatus('x', 'c', ['finn'])).toBeNull();
  });
});
