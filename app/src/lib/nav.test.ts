import { describe, expect, it } from 'vitest';
import { SUPPLEMENTS, isRoll, isSupplement, jobOf, modeOf } from './nav.js';
import { parseHash } from './hash.js';
import { navGroupOf } from './tables.js';
import { SECTIONS } from './types.js';

const ROLL_OWN = ['roll/std', 'roll/alt', 'roll/catalog'] as const;

describe('the jobs and the mode row', () => {
  it('lists every roll section exactly once between the supplements and the own modes', () => {
    expect([...SUPPLEMENTS, ...ROLL_OWN].sort()).toEqual(
      SECTIONS.filter((s) => s.startsWith('roll/')).sort()
    );
  });

  it('lights the roll job and the section itself as the mode on each roll section', () => {
    for (const s of [...ROLL_OWN, ...SUPPLEMENTS]) {
      expect(isRoll(s), s).toBe(true);
      expect(jobOf({ kind: 'section', section: s }), s).toBe('roll');
      expect(modeOf(s), s).toBe(s);
    }
  });

  it('counts only the fifteen supplements as supplements', () => {
    for (const s of SUPPLEMENTS) expect(isSupplement(s), s).toBe(true);
    for (const s of [...ROLL_OWN, 'tables', 'lists', 'search'] as const) {
      expect(isSupplement(s), s).toBe(false);
    }
  });

  it('lights the tables and search jobs with no mode', () => {
    const tables = { kind: 'tables', table: null, anchor: '', filter: {} } as const;
    expect([jobOf(tables), modeOf('tables')]).toEqual(['tables', null]);
    expect(jobOf({ ...tables, table: 'homebrew' })).toBe('tables');
    expect([jobOf({ kind: 'section', section: 'search' }), modeOf('search')]).toEqual([
      'search',
      null
    ]);
  });

  it('lights the lists job on the lists and one list', () => {
    expect([jobOf({ kind: 'section', section: 'lists' }), modeOf('lists')]).toEqual([
      'lists',
      null
    ]);
    expect(jobOf(parseHash('#/lists/00000000-0000-4000-8000-000000000301'))).toBe('lists');
  });

  it('lights the homebrew job on each tab of the own items and in the editor', () => {
    expect(jobOf({ kind: 'homebrew', tab: 'sets', key: null, filter: {} })).toBe('homebrew');
    expect(jobOf({ kind: 'homebrewItem', key: null })).toBe('homebrew');
  });

  it('lights no job on a record, a shared list or the account, and no mode with no section', () => {
    for (const hash of ['#/i/q1', '#/s/player-token-1', '#/account', '#/p/set-emberaxe'])
      expect(jobOf(parseHash(hash)), hash).toBeNull();
    expect([modeOf(null), isSupplement(null), isRoll(null)]).toEqual([null, false, false]);
  });

  it('lists the supplement books in the order of the tables page row', () => {
    expect(SUPPLEMENTS.map((s) => s.slice(5))).toEqual(navGroupOf('wondrous').subs);
    expect(SUPPLEMENTS.at(-1)).toBe('roll/bw');
  });
});
