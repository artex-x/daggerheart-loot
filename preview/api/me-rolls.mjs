/*
  The whole-catalog draw (docs/specs/CONTRACTS.md section 6): the body check that the public
  `roll` on the section `catalog` and the account operation share, and the account operation
  itself, which draws over the catalog and the reader's own homebrew items in one pool. The
  pool, tier and draw rules are app/src/lib/catalogRoll.ts, the web mode's; the catalog side
  is `drawCatalog` of service.mjs. The draw writes nothing.

  This module never imports rest.mjs: rest.mjs spreads ROLL_OPS into its operations at load.
*/
import {
  DRAW_BOOKS,
  DRAW_CAP,
  DRAW_TIERS,
  DRAW_TYPES,
  ownEntries
} from '../../app/src/lib/catalogRoll.ts';
import { FRAME_ORDER } from '../../app/src/lib/frames.ts';
import { call, meError, needed, pg, unavailable } from './me.mjs';
import { ApiError } from './service.mjs';

/** The most records one draw answers: 5 keeps a call to 5 chunk reads. A cold 5-record draw
 *  still models past 10 ms CPU (parse, decode and pool build are per call); a production
 *  reading can only raise the cap (.claude/README.md, "Quotas, recovery and failure"). */
export const DRAW_RECORDS = 5;
/** The most ids of `exclude`: the records of five full draws. */
export const EXCLUDE_MAX = 50;

const RECORD_ID = /^[A-Za-z0-9_-]{1,64}$/;
const isObject = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const bad = (message) => new ApiError(400, 'bad_request', message);

/** Returns the checked list field `name`: undefined for none, else a list whose length is
 *  in `min`-`max` and whose every value passes `ok`. */
function listOf(body, name, min, max, ok, want) {
  const v = body[name];
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length < min || v.length > max || !v.every(ok)) {
    throw bad(`The field ${name} must be ${want}.`);
  }
  return [...new Set(v)];
}

/**
 * Returns the input of a whole-catalog draw from its parsed body, or throws the 400 that
 * names the field: exactly one of `count` and `counts`, then `tiers`, `books`, `frames` and
 * `exclude` (docs/specs/CONTRACTS.md section 6). A list left out is the default.
 */
export function parseDrawBody(body) {
  const hasCount = body.count !== undefined;
  const hasCounts = body.counts !== undefined;
  if (hasCount === hasCounts) throw bad('Send exactly one of the fields count and counts.');
  let count;
  let counts;
  if (hasCount) {
    count = body.count;
    if (!Number.isInteger(count) || count < 1 || count > DRAW_RECORDS) {
      throw bad(`The field count must be an integer from 1 to ${String(DRAW_RECORDS)}.`);
    }
  } else {
    const v = body.counts;
    const keys = DRAW_TYPES.join(', ');
    if (!isObject(v) || !Object.keys(v).every((k) => DRAW_TYPES.includes(k))) {
      throw bad(`The field counts must be an object whose keys are only: ${keys}.`);
    }
    counts = {};
    for (const t of DRAW_TYPES) {
      const n = v[t] ?? 0;
      if (!Number.isInteger(n) || n < 0 || n > DRAW_CAP) {
        throw bad(
          `Each value of the field counts must be an integer from 0 to ${String(DRAW_CAP)}.`
        );
      }
      counts[t] = n;
    }
    const total = DRAW_TYPES.reduce((s, t) => s + counts[t], 0);
    if (total < 1 || total > DRAW_RECORDS) {
      throw bad(`The values of the field counts must add up to 1 to ${String(DRAW_RECORDS)}.`);
    }
  }
  const tiers = listOf(
    body,
    'tiers',
    1,
    DRAW_TIERS.length,
    (x) => DRAW_TIERS.includes(x),
    `a non-empty list of: ${DRAW_TIERS.join(', ')}`
  );
  const books = listOf(
    body,
    'books',
    1,
    DRAW_BOOKS.length,
    (x) => DRAW_BOOKS.includes(x),
    `a non-empty list of: ${DRAW_BOOKS.join(', ')}`
  );
  const frames = listOf(
    body,
    'frames',
    0,
    FRAME_ORDER.length,
    (x) => FRAME_ORDER.includes(x),
    `a list of at most ${String(FRAME_ORDER.length)} of: ${FRAME_ORDER.join(', ')}`
  );
  const exclude = listOf(
    body,
    'exclude',
    0,
    EXCLUDE_MAX,
    (x) => typeof x === 'string' && RECORD_ID.test(x),
    `a list of at most ${String(EXCLUDE_MAX)} record ids or own item uuids`
  );
  return { count, counts, tiers, books, frames, exclude };
}

/** Returns the minimal record of a read-1 row in the web's `recordOf` shape: the own key as
 *  `id`, the row id as `hid`, the author's tier, and `eq` with its type, tier and line. */
export function ownRecordOf(row) {
  const rec = { id: row.key, hid: row.id, src: 'homebrew', kind: row.kind };
  if (row.tier !== null && row.tier !== undefined) rec.tier = row.tier;
  if (row.eq_t) {
    rec.eq = { t: row.eq_t };
    if (row.eq_tier !== null && row.eq_tier !== undefined) rec.eq.tier = row.eq_tier;
    if (row.line) rec.eq.line = row.line;
  }
  return rec;
}

const OWN_SELECT =
  'id,key,kind:content->>kind,tier:content->tier,eq_t:content->eq->>t,' +
  'eq_tier:content->eq->tier,line:content->eq->>line';

async function rollWithMyItems(ctx, { body }) {
  const input = parseDrawBody(body);
  const rows = needed(
    await pg(ctx, 'GET', `homebrew_items?select=${OWN_SELECT}&order=id.asc`),
    () =>
      meError(
        422,
        'answer_too_large',
        `The account's own items are too large for the API. Draw in the app: ${ctx.site}roll/catalog`
      )
  );
  if (!Array.isArray(rows)) throw unavailable();
  const own = ownEntries(rows.map(ownRecordOf));
  /* An own item is named by its uuid outside; the pool names it by its key. */
  const keyOf = new Map(rows.map((r) => [r.id, r.key]));
  const exclude = input.exclude.map((x) => keyOf.get(x.toLowerCase()) ?? x);
  const drawn = await ctx.service.drawCatalog({ ...input, exclude }, own);
  const hids = drawn.results.flatMap((r) => (r.hid ? [r.hid] : []));
  let linked = new Map();
  if (hids.length) {
    linked = await ctx.service.linkedApiRecords(
      needed(await call(ctx, 'get_homebrew_items', { p_ids: hids }), () =>
        meError(
          422,
          'answer_too_large',
          'The drawn own items are too large for the API. Draw fewer or open them in the app.'
        )
      )
    );
  }
  /* An item deleted between the two reads has no record: its result is dropped. */
  const results = drawn.results.flatMap((r) => {
    if (!r.hid) return [{ record: r.record, n: r.n }];
    return linked.has(r.hid) ? [{ record: linked.get(r.hid), n: r.n }] : [];
  });
  return {
    status: 200,
    body: {
      format: 'daggerheart-loot/api-roll',
      version: 1,
      section: 'catalog',
      dice: { ...drawn.dice, own: drawn.own },
      results
    }
  };
}

/** The draw operations by operationId (openapi.json). */
export const ROLL_OPS = { rollWithMyItems };
