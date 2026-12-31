/*
  The read API's service layer: one async function per operation of
  docs/specs/CONTRACTS.md section 6, over the build-time projections (apidata/, read
  through the `assets` function) and the two Supabase reads (the `rpc` function, as the
  anon reader). The REST adapter (rest.mjs) and the MCP adapter (mcp.mjs) call it in process.

  Every rule here is a pure module of app/src/lib/, bundled into the worker: a roll
  builds the same index the panels build and calls the same functions (rollTables.ts
  `rowsOf`, std.ts `poolFor`, alt.ts `altPicks`, roll.ts), so the pool the API rolls
  over is the pool the app draws. It stores nothing.

  An operation returns `{ body, etag? }`: `etag` is the `data_version` of the files the
  answer read, so the adapter can answer 304; an answer without one is `no-store`. A
  failure throws an ApiError.
*/
import { apiRecord, statlineOf } from '../../app/src/lib/apiRecord.ts';
import { parseBundle } from '../../app/src/lib/bundle.ts';
import {
  itemOf,
  linkedRecords,
  sharedListOf,
  snapshotRecords
} from '../../app/src/lib/cloudLists.ts';
import { buildIndex } from '../../app/src/lib/data.ts';
import { dict } from '../../app/src/lib/dict.ts';
import {
  EQ_TABLE,
  decodeFilter,
  groupsFor,
  passes,
  retiredFor
} from '../../app/src/lib/filters.ts';
import { SECTION_SLUG, TABLE_SLUG, recordUrl } from '../../app/src/lib/hash.ts';
import { isHomebrewKey, withRecords } from '../../app/src/lib/homebrew.ts';
import { parseHomebrew } from '../../app/src/lib/homebrewFile.ts';
import {
  homebrewErrorLines,
  homebrewNoteLines,
  homebrewRefusal
} from '../../app/src/lib/homebrewReport.ts';
import {
  lineText,
  listsErrorReport,
  listsRefusal,
  skipLine
} from '../../app/src/lib/importReport.ts';
import { rankHits, wordHit } from '../../app/src/lib/search.ts';
import { altPicks, bumpUp } from '../../app/src/lib/alt.ts';
import {
  CORE_MAX,
  clamp,
  die,
  isCrit,
  pick,
  rollDuality,
  rollPool
} from '../../app/src/lib/roll.ts';
import { PICKER_ROLL, ROLL_MODES, rowsOf } from '../../app/src/lib/rollTables.ts';
import {
  DRAW_TYPES,
  catalogPools,
  drawAny,
  drawByType
} from '../../app/src/lib/catalogRoll.ts';
import { poolFor } from '../../app/src/lib/std.ts';
import { SECTIONS, TABLE_IDS } from '../../app/src/lib/types.ts';

/** How long the isolate keeps a cached file: the cards' names.json rule. */
export const CACHE_MS = 600000;
/** The most bytes of a Supabase answer the service reads (`ITEM_MAX` of worker.mjs). */
export const RPC_MAX = 65536;

const has = (o, k) => o != null && typeof o === 'object' && Object.hasOwn(o, k);
const isObject = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);

/** A refusal with its HTTP status and stable `code` (docs/specs/CONTRACTS.md section 6). */
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const unavailable = (what) =>
  new ApiError(503, 'unavailable', `${what} could not be read. Try again later.`);
const notFound = (what) => new ApiError(404, 'not_found', `${what} does not exist.`);

/** The roll sections by the ids that name them: the URL id and the old id. */
const ROLL_SECTION_OF = new Map(
  SECTIONS.filter((s) => s.startsWith('roll/')).flatMap((s) => [
    [(SECTION_SLUG[s] ?? s).slice(5), s],
    [s.slice(5), s]
  ])
);
/** The catalog tables by the ids that name them: the URL id, the old id and the alias. */
const TABLE_OF = new Map(
  TABLE_IDS.filter((t) => t !== 'homebrew').flatMap((t) => [
    [TABLE_SLUG[t] ?? t, t],
    [t, t],
    ...(t === 'other_frames' ? [['frames', t]] : [])
  ])
);

/** Returns the roll section a section id names, or null. */
export const rollSectionOf = (id) => ROLL_SECTION_OF.get(id) ?? null;
/** Returns the catalog table a table id names, or null. */
export const tableOf = (id) => TABLE_OF.get(id) ?? null;
/** Returns the URL id of a roll section. */
export const rollIdOf = (section) => (SECTION_SLUG[section] ?? section).slice(5);
/** Returns the roll mode of a roll section. */
export const modeOf = (section) => ROLL_MODES[section];

const SHARED_CACHE = new Map();
/** The index built from each cached roll file, kept as long as the cache keeps the file. */
const ROLL_INDEX = new WeakMap();
/** The set of catalog ids built from each cached records index. */
const CATALOG_IDS = new WeakMap();
/** The sets and rule cards of each cached file-check file, as objects the panel's `in` reads. */
const CATALOG_KEYS = new WeakMap();
/** The catalog facts built from each cached first search shard (`catalogFacts`). */
const CATALOG_FACTS = new WeakMap();
/** Where each id of a cached records index is (`whereOf`). */
const RECORD_AT = new WeakMap();
/** The draw entries decoded from each cached draw file (`drawEntries`). */
const DRAW_ENTRIES = new WeakMap();

/**
 * Returns the draw entries of an `apidata/draw/<type>.json` file and where each record is:
 * `{ entries, at }`, `at` mapping an id to its `[chunk, line]` (tools/api-data.mjs
 * `drawFiles`). Returns null for a file that is not one.
 */
export function drawEntries(file) {
  if (!isObject(file) || !DRAW_TYPES.includes(file.type) || !Array.isArray(file.rows)) {
    return null;
  }
  const entries = [];
  const at = new Map();
  for (const row of file.rows) {
    if (!Array.isArray(row) || row.length !== 6) return null;
    const [id, tiers, src, line, chunk, pos] = row;
    entries.push({ id, type: file.type, tiers: tiers || [], src, line });
    at.set(id, [chunk, pos]);
  }
  return { entries, at };
}

/** Empties the isolate's cached files (tests). */
export function clearCache() {
  SHARED_CACHE.clear();
}

const NL = 0x0a;
const UTF8 = new TextDecoder();

/**
 * Returns a catalog chunk over its bytes: line 0 is the head that holds `data_version`, line
 * `l + 1` is record `l` (tools/api-data.mjs `chunkText`). Only the head is decoded here;
 * `recordAt` decodes one record line, so a batch read decodes the bytes of the records it
 * answers, not the 64 KB of each chunk (.claude/README.md, "Quotas, recovery and failure").
 * Returns `null` when the bytes have no such head.
 */
function chunkOf(bytes, decode) {
  const nl = bytes.indexOf(NL);
  const head = decode(bytes.subarray(0, nl < 0 ? bytes.length : nl));
  const dv = /"data_version":"([^"]*)"/.exec(head)?.[1];
  return dv === undefined ? null : { dv, bytes, decode, starts: null };
}

/** Returns record `pos` of a chunk when its `id` is `id`, else null. Decodes and parses one
 *  line; the line starts are found once per chunk, by byte. */
function recordAt(chunk, pos, id) {
  if (!Number.isInteger(pos) || pos < 0) return null;
  const { bytes } = chunk;
  if (chunk.starts === null) {
    chunk.starts = [];
    for (let at = bytes.indexOf(NL); at !== -1; at = bytes.indexOf(NL, at + 1)) {
      chunk.starts.push(at + 1);
    }
  }
  const from = chunk.starts[pos];
  if (from === undefined) return null;
  const next = chunk.starts[pos + 1];
  const line = chunk.decode(bytes.subarray(from, next === undefined ? bytes.length : next - 1));
  if (line === ']}' || line === '') return null;
  try {
    const record = JSON.parse(line.endsWith(',') ? line.slice(0, -1) : line);
    return record.id === id ? record : null;
  } catch {
    return null;
  }
}

/** Returns the statline of an equipment row, as its record's `stats.statline`: the row's
 *  kind, tier and facets `f` with the build's stat parts `d` (`statPartsOf` in
 *  tools/api-data.mjs). */
function statlineOfRow(row) {
  const f = row.d.length > 3 ? { cls: row.d[3], trait: row.d[4], range: row.d[5] } : row.f;
  /* A weapon's damage alone: its facets hold the damage type (`cls`) and the burden. */
  const [a, b, c] = row.d.length === 1 ? [row.d[0], row.f.cls, Number(row.f.burden)] : row.d;
  const or = (v) => (v === '' || v === null || v === undefined ? undefined : v);
  const eq =
    row.kind === 'armor'
      ? { t: 'armor', tier: row.tier, th: a === null ? undefined : [a, b], as: or(c) }
      : {
          t: row.kind,
          tier: row.tier,
          cls: or(f?.cls),
          tr: or(f?.trait),
          rg: or(f?.range),
          dmg: or(a),
          dt: or(b),
          bu: or(c)
        };
  return statlineOf({ eq });
}

/** Returns the facet value of a table row for a filter group, a missing one as ''. An equipment
 *  row's tier facet is its own `tier` (`facetsFor` in tools/api-data.mjs). */
export function facetOfRow(row, group) {
  if (group === 'tier' && has(row, 'd')) return row.tier === null ? '' : String(row.tier);
  return row.f?.[group] ?? '';
}

const STATLINES = new WeakMap();

/** Returns a table row as the answer holds it: without the build-time facet values `f` and
 *  stat parts `d`, and with the statline of an equipment row. */
function answerRow(row) {
  if (!has(row, 'f') && !has(row, 'd')) return row;
  const copy = { ...row };
  if (has(row, 'd')) {
    /* A row object lives as long as its cached file, so a warm read writes no statline. */
    let line = STATLINES.get(row);
    if (!line) STATLINES.set(row, (line = statlineOfRow(row)));
    copy.statline = line;
  }
  delete copy.f;
  delete copy.d;
  return copy;
}

/* ---------- search ---------- */

/** The most lines a search keeps to rank, and the most anchor hits it scans (D10). */
export const KEPT_MAX = 300;
export const POSITIONS_MAX = 3000;
/** The most bytes of a file the file check reads. */
export const FILE_CHECK_MAX = 32768;
/** The most lines a file check answers; `more` counts the rest (the parse's ERRORS_MAX). */
const LINES_MAX = 50;

/** The file versions each import format reads, oldest first, and the name of its JSON
 *  Schema files (`schema/<name>-v<n>.json`). */
const FILE_KINDS = {
  lists: { format: 'daggerheart-loot/lists', versions: [1, 2, 3], schema: 'import' },
  homebrew: { format: 'daggerheart-loot/homebrew', versions: [1, 2], schema: 'homebrew' }
};

/** Returns the URL of the JSON Schema of a file kind at `version`, or of its newest version
 *  when the file names another one. */
function schemaUrl(base, kind, version) {
  const { versions, schema } = FILE_KINDS[kind];
  const v = versions.includes(version) ? version : versions[versions.length - 1];
  return `${base}schema/${schema}-v${String(v)}.json`;
}

const CODE_BASE = 0x30;
const CODE_FIELDS = ['source', 'kind', 'table', 'tier', 'rarity'];
const CODES = CODE_FIELDS.length;

/** Returns the 413 of a file past the file check's cap; the REST and the MCP path share it. */
export const fileTooLarge = () =>
  new ApiError(
    413,
    'too_large',
    `The file is past ${String(FILE_CHECK_MAX)} bytes. Check a longer file in the app's import, which reads up to 5 MB.`
  );

const tooBroad = () =>
  new ApiError(
    400,
    'too_broad',
    'The query q matches too many records to rank. Add a longer word or a filter (kind, source, table, tier or rarity).'
  );

/**
 * Returns the strings of which a field must hold one to answer a term (the necessary
 * condition of `hitsAny` in search.ts): the term's text, or the stem prefix when that is a
 * substring of the text or another string.
 */
function needlesOf(t) {
  if (t.stemPrefix === null) return [t.text];
  return t.text.includes(t.stemPrefix) ? [t.stemPrefix] : [t.text, t.stemPrefix];
}

/**
 * Prepares the text of a search shard once per cache period: the start offset of each record
 * line and, filled when a line is read, its folded-names part. Returns null when the text
 * has no head with a data_version.
 */
function prepareShard(body) {
  const nl = body.indexOf('\n');
  const dv = /"data_version":"([^"]*)"/.exec(nl < 0 ? '' : body.slice(0, nl))?.[1];
  if (dv === undefined) return null;
  const starts = [];
  for (let at = nl + 1; at < body.length;) {
    starts.push(at);
    const end = body.indexOf('\n', at);
    at = end < 0 ? body.length : end + 1;
  }
  return { data_version: dv, text: body, starts, names: new Array(starts.length) };
}

/** Returns the end offset of record line `li` of a prepared shard, before its newline. */
const lineEnd = (shard, li) =>
  li + 1 < shard.starts.length ? shard.starts[li + 1] - 1 : shard.text.length - 1;

/** Returns the folded-names part of record line `li`: the Russian and English names, TAB-joined. */
function namesPart(shard, li) {
  let part = shard.names[li];
  if (part === undefined) {
    const from = shard.starts[li] + CODES;
    const first = shard.text.indexOf('\t', from);
    const second = shard.text.indexOf('\t', first + 1);
    part = shard.text.slice(from, second);
    shard.names[li] = part;
  }
  return part;
}

/** Returns whether the code characters of record line `li` are in the sets of `allow`. */
function passesCodes(shard, li, allow) {
  const at = shard.starts[li];
  for (let k = 0; k < CODES; k++) {
    const set = allow[k];
    if (set !== null && !set.has(shard.text.charCodeAt(at + k) - CODE_BASE)) return false;
  }
  return true;
}

/**
 * Returns the lines of the shards that answer every term, as `{ shard, li }` in line order:
 * the most selective term (the one whose shortest needle is longest) is found with `indexOf`,
 * and each other term only has to occur in the line's folded names. Throws `too_broad` past
 * KEPT_MAX kept lines or POSITIONS_MAX hits of the anchor.
 */
function scanShards(shards, terms, allow) {
  const needles = terms.map(needlesOf);
  let anchor = 0;
  const shortest = (list) => Math.min(...list.map((n) => n.length));
  needles.forEach((list, i) => {
    if (shortest(list) > shortest(needles[anchor])) anchor = i;
  });
  const others = needles.filter((_, i) => i !== anchor);
  const kept = [];
  let positions = 0;
  for (const shard of shards) {
    const found = new Set();
    for (const needle of needles[anchor]) {
      let li = 0;
      for (
        let at = shard.text.indexOf(needle);
        at !== -1;
        at = shard.text.indexOf(needle, at + 1)
      ) {
        if (++positions > POSITIONS_MAX) throw tooBroad();
        if (at < shard.starts[0]) continue;
        while (li + 1 < shard.starts.length && shard.starts[li + 1] <= at) li++;
        if (at < shard.starts[li] + CODES || found.has(li)) continue;
        const part = namesPart(shard, li);
        if (at >= shard.starts[li] + CODES + part.length) continue;
        if (!passesCodes(shard, li, allow)) continue;
        if (!others.every((list) => list.some((n) => part.includes(n)))) continue;
        found.add(li);
        if (kept.length + found.size > KEPT_MAX) throw tooBroad();
      }
    }
    for (const li of [...found].sort((a, b) => a - b)) kept.push({ shard, li });
  }
  return kept;
}

/**
 * Returns the operations.
 *
 * @param deps.assets Reads one published file and returns its parsed JSON; throws when it
 *   cannot (a path under apidata/, api/v1/catalog/, or names.json).
 * @param deps.text Reads one published file and returns its text; throws when it cannot
 *   (a search shard or a summary file).
 * @param deps.bytes Reads one published file and returns its bytes as a `Uint8Array`; throws
 *   when it cannot (a catalog chunk, of which only the answered lines are decoded).
 * @param deps.decode Decodes UTF-8 bytes (tests count the bytes it decodes).
 * @param deps.rpc Reads a Supabase function as the anon reader: `(name, args, max)`
 *   answers `{ value }` or `{ fail: 'big' | ... }`.
 * @param deps.random The source of randomness of a roll.
 * @param deps.site The `ApiSite` the links and pictures are built on.
 * @param deps.cache The isolate's cached files; one shared map by default.
 * @param deps.now The clock, in ms.
 * @param deps.build Builds the index of a roll file (tests count its calls).
 */
export function createService({
  assets,
  text,
  bytes,
  decode = (b) => UTF8.decode(b),
  rpc,
  random = Math.random,
  site,
  cache = SHARED_CACHE,
  now = Date.now,
  build = buildIndex
}) {
  async function read(path) {
    let file;
    try {
      file = await assets(path);
    } catch {
      throw unavailable('A data file');
    }
    const versioned = path !== 'names.json';
    if (
      !isObject(file) ||
      (versioned && typeof file.data_version !== 'string') ||
      (!versioned && (file.format !== 'daggerheart-loot/names' || !isObject(file.items)))
    ) {
      throw unavailable('A data file');
    }
    return file;
  }

  /** Returns chunk `n`; a failed read or bytes without a head is a 503. */
  async function readChunk(n) {
    let body;
    try {
      body = await bytes(chunkPath(n));
    } catch {
      throw unavailable('A data file');
    }
    const chunk = body instanceof Uint8Array ? chunkOf(body, decode) : null;
    if (chunk === null) throw unavailable('A data file');
    return chunk;
  }

  /** Returns a file kept for CACHE_MS; `force` reads it again. */
  async function cached(path, force = false) {
    const hit = cache.get(path);
    if (!force && hit && now() - hit.at < CACHE_MS) return hit.file;
    const file = await read(path);
    cache.set(path, { file, at: now() });
    return file;
  }

  /**
   * Returns the files `load(force)` reads once they agree on one `data_version`. A cached
   * file and a fresh one can come from two deployments (an isolate outlives a deploy): the
   * first mismatch reads the cached ones again, a second answers 503.
   */
  async function consistent(load, from = false) {
    for (let force = from; ; force = true) {
      const { files, ok = true } = await load(force);
      if (ok && new Set(files.map((f) => f.data_version)).size === 1) return files;
      if (force) throw unavailable('The data files');
    }
  }

  const chunkPath = (n) => `api/v1/catalog/${String(n)}.json`;

  /* ---------- the lists ---------- */

  async function listRolls() {
    const file = await cached('apidata/rolls.json');
    return { body: file, etag: file.data_version };
  }

  async function listTables() {
    const file = await cached('apidata/tables.json');
    return { body: file, etag: file.data_version };
  }

  /**
   * Returns one table's rows. `part` filters a table that has parts and is required on an
   * equipment table (the adapter has refused a missing one by then).
   */
  async function getTable(id, part, filter) {
    const table = tableOf(id);
    if (table === null) throw notFound('The table');
    const [, file] = await consistent(async (force) => {
      const list = await cached('apidata/tables.json', force);
      const entry = list.tables.find((t) => t.id === (TABLE_SLUG[table] ?? table));
      if (!entry) throw notFound('The table');
      if (entry.part_required && part === undefined) {
        const ids = entry.parts.map((p) => p.id).join(', ');
        throw new ApiError(
          400,
          'bad_request',
          `The field part is required on this table. Use one of: ${ids}.`
        );
      }
      if (part !== undefined && !entry.parts.some((p) => p.id === part)) {
        throw notFound('The part');
      }
      const url = TABLE_SLUG[table] ?? table;
      const data = await read(
        entry.part_required ? `apidata/table/${url}/${part}.json` : `apidata/table/${url}.json`
      );
      return { files: [list, data] };
    });
    let rows =
      part !== undefined && !file.part ? file.rows.filter((r) => r.part === part) : file.rows;
    /* A group the table does not offer is ignored, as the tables page ignores it. */
    const groups = filter === undefined ? [] : groupsFor(table);
    if (groups.length) {
      const state = decodeFilter(filter, groups, retiredFor(table));
      rows = rows.filter((r) => passes(state, groups, (g) => facetOfRow(r, g)));
    }
    /* `f` is the build's facet values for the filter and `d` its stat parts; neither reaches
       an answer. */
    rows = rows.map(answerRow);
    const body = {
      format: file.format,
      version: file.version,
      data_version: file.data_version,
      table: file.table,
      ...(part !== undefined ? { part } : {}),
      rows
    };
    return { body, etag: file.data_version };
  }

  /* ---------- a catalog record ---------- */

  async function getRecord(id) {
    let record = null;
    const [, head] = await consistent(async (force) => {
      const idx = await cached('apidata/records/index.json', force);
      const n = idx.chunks.findIndex((ids) => ids.includes(id));
      if (n < 0) throw notFound('The record');
      const chunk = await readChunk(n);
      record = recordAt(chunk, idx.chunks[n].indexOf(id), id);
      return { files: [idx, { data_version: chunk.dv }], ok: record !== null };
    });
    return { body: record, etag: head.data_version };
  }

  /** Returns where each id of a cached records index is, as `id -> [chunk, line]`, built once
   *  per cached file. */
  function whereOf(idx) {
    let where = RECORD_AT.get(idx);
    if (where === undefined) {
      where = new Map();
      idx.chunks.forEach((ids, n) => ids.forEach((id, pos) => where.set(id, [n, pos])));
      RECORD_AT.set(idx, where);
    }
    return where;
  }

  /**
   * Returns the records of checked, distinct ids in their order, each chunk read once;
   * `missing` names the ids the catalog does not hold.
   */
  async function getRecords(ids) {
    let records = [];
    let missing = [];
    const [idx] = await consistent(async (force) => {
      const idx = await cached('apidata/records/index.json', force);
      const where = whereOf(idx);
      const held = ids.filter((id) => where.has(id));
      missing = ids.filter((id) => !where.has(id));
      const wanted = [...new Set(held.map((id) => where.get(id)[0]))];
      const chunks = await Promise.all(wanted.map((n) => readChunk(n)));
      const byChunk = new Map(wanted.map((n, i) => [n, chunks[i]]));
      records = held.map((id) => {
        const [n, pos] = where.get(id);
        return recordAt(byChunk.get(n), pos, id);
      });
      return {
        files: [idx, ...chunks.map((c) => ({ data_version: c.dv }))],
        ok: records.every(Boolean)
      };
    });
    return {
      body: {
        format: 'daggerheart-loot/api-record-batch',
        version: 1,
        data_version: idx.data_version,
        records,
        missing
      },
      etag: idx.data_version
    };
  }

  /* ---------- search ---------- */

  /** Returns the prepared shard `n`, kept for CACHE_MS; `force` reads it again. */
  async function cachedShard(n, force) {
    const path = `apidata/search/${String(n)}.txt`;
    const hit = cache.get(path);
    if (!force && hit && now() - hit.at < CACHE_MS) return hit.file;
    let body;
    try {
      body = await text(path);
    } catch {
      throw unavailable('A data file');
    }
    const file = typeof body === 'string' ? prepareShard(body) : null;
    if (file === null) throw unavailable('A data file');
    cache.set(path, { file, at: now() });
    return file;
  }

  /** Returns the search index and every shard once they agree on one data_version. */
  function searchData(from = false) {
    return consistent(async (force) => {
      const idx = await cached('apidata/search/index.json', force);
      if (!Number.isInteger(idx.shards) || idx.shards < 1 || !isObject(idx.codes)) {
        throw unavailable('A data file');
      }
      const list = await Promise.all(
        Array.from({ length: idx.shards }, (_, n) => cachedShard(n, force))
      );
      return { files: [idx, ...list] };
    }, from);
  }

  /** Returns the summary file `k` as `{ data_version, lines }`, kept for CACHE_MS; a line is
   *  `<id> TAB <ru> TAB <en>`. */
  async function cachedSummary(k, force) {
    const path = `apidata/summary/${String(k)}.txt`;
    const hit = cache.get(path);
    if (!force && hit && now() - hit.at < CACHE_MS) return hit.file;
    let body;
    try {
      body = await text(path);
    } catch {
      throw unavailable('A data file');
    }
    const lines = typeof body === 'string' ? body.split('\n') : [];
    const dv = /"data_version":"([^"]*)"/.exec(lines[0] ?? '')?.[1];
    if (dv === undefined) throw unavailable('A data file');
    const file = { data_version: dv, lines: lines.slice(1) };
    cache.set(path, { file, at: now() });
    return file;
  }

  /**
   * Returns the summary pair of each picked line (`{ shard, li }`), reading only the summary
   * files that hold one, or null when a file names another data_version or another id.
   */
  async function summariesOf(head, shards, picked, ids, force) {
    if (!Array.isArray(head.summaries) || !head.summaries.every((n) => Number.isInteger(n))) {
      return null;
    }
    if (picked.length === 0) return [];
    const base = new Map();
    let total = 0;
    for (const shard of shards) {
      base.set(shard, total);
      total += shard.starts.length;
    }
    const firsts = [];
    let first = 0;
    for (const n of head.summaries) {
      firsts.push(first);
      first += n;
    }
    const spots = picked.map(({ shard, li }) => {
      const g = base.get(shard) + li;
      let k = firsts.length - 1;
      while (k > 0 && firsts[k] > g) k--;
      return { k, line: g - firsts[k] };
    });
    const wanted = [...new Set(spots.map((s) => s.k))];
    const files = await Promise.all(wanted.map((k) => cachedSummary(k, force)));
    const byFile = new Map(wanted.map((k, i) => [k, files[i]]));
    const out = [];
    for (let i = 0; i < spots.length; i++) {
      const file = byFile.get(spots[i].k);
      if (file.data_version !== head.data_version) return null;
      const [id, ru, en] = (file.lines[spots[i].line] ?? '').split('\t');
      if (id !== ids[i] || en === undefined) return null;
      out.push({ ru, en });
    }
    return out;
  }

  /**
   * Searches the catalog by name and facets. `input` is the checked REST input: `terms` (the
   * parsed `q`, possibly none) and the facets `kind`, `source`, `table`, `tier` and `rarity`,
   * with `limit` rows kept, and `summary` (each row's summary, read only then). A summary
   * file of another data_version reads every file again once, then answers 503.
   */
  async function searchRecords(input) {
    for (let force = false; ; force = true) {
      const answer = await searchOnce(input, force);
      if (answer !== null) return answer;
      if (force) throw unavailable('The data files');
    }
  }

  async function searchOnce(input, from) {
    const { terms, limit } = input;
    const [head, ...shards] = await searchData(from);
    const { codes } = head;
    if (input.source !== undefined && !codes.source.some((s) => s.id === input.source)) {
      throw new ApiError(
        400,
        'bad_request',
        'The field source is not a source id of the catalog.'
      );
    }
    const allow = CODE_FIELDS.map(() => null);
    /* A facet becomes the set of code numbers whose value matches; two facets that name one
       field (kind and table) intersect. */
    const narrow = (field, test) => {
      const k = CODE_FIELDS.indexOf(field);
      const set = new Set();
      codes[field].forEach((v, i) => {
        if (test(v) && (allow[k] === null || allow[k].has(i))) set.add(i);
      });
      allow[k] = set;
    };
    if (input.kind !== undefined) narrow('kind', (v) => v === input.kind);
    if (input.source !== undefined) narrow('source', (v) => v.id === input.source);
    if (input.tier !== undefined) narrow('tier', (v) => String(v) === input.tier);
    if (input.rarity !== undefined) narrow('rarity', (v) => v === input.rarity);
    if (input.table !== undefined) {
      const table = tableOf(input.table);
      const gear = EQ_TABLE[table];
      if (gear) {
        narrow('kind', (v) => v === gear);
      } else if (table === 'alt_item' || table === 'alt_consumable') {
        narrow('kind', (v) => v === (table === 'alt_item' ? 'item' : 'consumable'));
        narrow('rarity', (v) => v !== null);
      } else {
        narrow('table', (v) => v === table);
      }
    }
    let total = 0;
    const picked = [];
    if (allow.every((set) => set === null || set.size > 0)) {
      if (terms.length) {
        /* A term with a TAB or a line break cannot occur in a name; it would only match across
           the fields of a line. */
        let kept = terms.some((t) => /[\t\n]/.test(t.text))
          ? []
          : scanShards(shards, terms, allow);
        /* match=word narrows the substring candidates; a whole-word hit is always one. */
        if (input.word) {
          kept = kept.filter(({ shard, li }) => {
            const names = namesPart(shard, li).split('\t');
            return terms.every((t) => names.some((n) => wordHit(n, t)));
          });
        }
        const hay = ({ shard, li }) => {
          const part = namesPart(shard, li);
          const tab = part.indexOf('\t');
          return { names: [part.slice(0, tab), part.slice(tab + 1)], texts: [] };
        };
        const ranked = rankHits(kept, terms, undefined, hay);
        total = ranked.length;
        picked.push(...ranked.slice(0, limit));
      } else {
        for (const shard of shards) {
          for (let li = 0; li < shard.starts.length; li++) {
            if (!passesCodes(shard, li, allow)) continue;
            total++;
            if (picked.length < limit) picked.push({ shard, li });
          }
        }
      }
    }
    const fields = picked.map(({ shard, li }) =>
      shard.text.slice(shard.starts[li], lineEnd(shard, li)).split('\t')
    );
    /* The summary files are read only on request: they cost a cold search about as much CPU
       as the shards (.claude/README.md, "Quotas, recovery and failure"). */
    const summaries = input.summary
      ? await summariesOf(
          head,
          shards,
          picked,
          fields.map((f) => f[2]),
          from
        )
      : undefined;
    if (summaries === null) return null;
    const rows = picked.map(({ shard, li }, i) => {
      const at = shard.starts[li];
      const [, , id, v, ru, en] = fields[i];
      const value = (field, k) => codes[field][shard.text.charCodeAt(at + k) - CODE_BASE];
      const version = v || undefined;
      const table = value('table', 2);
      return {
        id,
        name: { ru, en },
        ...(summaries ? { summary: summaries[i] } : {}),
        kind: value('kind', 1),
        source: value('source', 0),
        table,
        table_id: table === null ? null : (TABLE_SLUG[table] ?? table),
        tier: value('tier', 3),
        rarity: value('rarity', 4),
        link: {
          ru: recordUrl(site, id, 'ru', version),
          en: recordUrl(site, id, 'en', version)
        }
      };
    });
    return {
      body: {
        format: 'daggerheart-loot/api-search',
        version: 1,
        data_version: head.data_version,
        total,
        rows
      },
      etag: head.data_version
    };
  }

  /**
   * Returns the catalog by id from the search shards, built once per cached shard set: each
   * record's `kind`, `tier`, `rarity`, display `name` pair and, where it has one,
   * `voa_section`. The account API reads it to check an entry's record id, to name an entry
   * in a lists file and to guess a price.
   */
  async function catalogFacts() {
    const [head, ...shards] = await searchData();
    let facts = CATALOG_FACTS.get(shards[0]);
    if (facts === undefined) {
      facts = new Map();
      const { codes } = head;
      /* An index cached from before the deploy that added the field has none. */
      const sections = head.voa_sections ?? {};
      for (const shard of shards) {
        for (let li = 0; li < shard.starts.length; li++) {
          const at = shard.starts[li];
          const [, , id, , ru, en] = shard.text.slice(at, lineEnd(shard, li)).split('\t');
          const value = (field, k) => codes[field][shard.text.charCodeAt(at + k) - CODE_BASE];
          facts.set(id, {
            kind: value('kind', 1),
            tier: value('tier', 3),
            rarity: value('rarity', 4),
            name: { ru, en },
            ...(has(sections, id) ? { voa_section: sections[id] } : {})
          });
        }
      }
      CATALOG_FACTS.set(shards[0], facts);
    }
    return facts;
  }

  /* ---------- file checks ---------- */

  /** Returns the catalog ids of a cached records index as a set, built once per cached file. */
  function idsOf(idx) {
    let ids = CATALOG_IDS.get(idx);
    if (ids === undefined) {
      ids = new Set(idx.chunks.flat());
      CATALOG_IDS.set(idx, ids);
    }
    return ids;
  }

  /**
   * Returns the catalog part of a homebrew file's `FileContext`: the catalog ids, sets, rule
   * cards and upgrade lines, built once per cached file. The account API adds the own rows.
   */
  async function catalogContext() {
    const [idx, data] = await consistent(async (force) => ({
      files: [
        await cached('apidata/records/index.json', force),
        await cached('apidata/file-check.json', force)
      ]
    }));
    const ids = idsOf(idx);
    let keys = CATALOG_KEYS.get(data);
    if (keys === undefined) {
      keys = {
        sets: Object.fromEntries(data.sets.map((k) => [k, true])),
        refs: Object.fromEntries(data.refs.map((k) => [k, true]))
      };
      CATALOG_KEYS.set(data, keys);
    }
    const { sets, refs } = keys;
    return {
      catalogHas: (id) => ids.has(id),
      catalogSet: (key) => key in sets,
      catalogRef: (key) => key in refs,
      lineMembers: (line) => (has(data.lines, line) ? data.lines[line] : [])
    };
  }

  /**
   * Checks the text of an import file with the app's own parsers and report builders, over
   * the catalog alone: no account, so a homebrew entry without a snapshot is `unheld` and a
   * lists error line names its entry by item id only.
   */
  async function checkFile(body) {
    const ctx = { ...(await catalogContext()), ownItem: () => false, ownCard: () => null };
    const langs = [dict('ru'), dict('en')];
    const none = () => undefined;
    const NO_FILE = { format: null, version: null, schema: null };
    const answer = (file, ok, reason, message, lines, more, counts) => ({
      body: {
        format: 'daggerheart-loot/api-file-check',
        version: 1,
        file,
        ok,
        reason,
        message,
        lines,
        more,
        counts
      }
    });
    /* The file's own `version` when it is an integer; the parsers do not return it. */
    let doc = null;
    try {
      doc = JSON.parse(body);
    } catch {
      /* not JSON: the lists parser says so */
    }
    const versionOf = () => (Number.isInteger(doc?.version) ? doc.version : null);
    /* A refusal's text in both languages; `%s` takes the version as JSON. */
    const refusal = (file, reason, { key, version }) =>
      answer(
        file,
        false,
        reason,
        {
          ru: langs[0][key].replace('%s', () => version ?? ''),
          en: langs[1][key].replace('%s', () => version ?? '')
        },
        [],
        0,
        null
      );
    /* The lines of two reports of one file, one per language, as `{ list, text, level, id }`:
       `id` is the record id or homebrew key of the entry or object the line is about. */
    const merged = (ru, en, list, level, id) =>
      ru.map((l, i) => ({
        list: list(i),
        text: { ru: lineText(l), en: lineText(en[i]) },
        level,
        id: id(i)
      }));
    const keyAt = (array, index) => {
      const key = doc?.[array]?.[index]?.key;
      return typeof key === 'string' ? key : null;
    };

    const lists = parseBundle(body, ctx.catalogHas);
    if (lists.ok || lists.reason !== 'notBundle') {
      if (!lists.ok && lists.reason === 'notJson') {
        return refusal(NO_FILE, 'not_json', { key: 'importNotJson' });
      }
      const version = versionOf();
      const file = {
        format: 'daggerheart-loot/lists',
        version,
        schema: schemaUrl(site.base, 'lists', version)
      };
      if (lists.ok) {
        /* Past LINES_MAX the lines only cost CPU: the count says how many there are. */
        const shown = lists.skipped.slice(0, LINES_MAX);
        const [ru, en] = langs.map((t) => shown.map((s) => skipLine(s, t, none)));
        return answer(
          file,
          true,
          null,
          null,
          merged(
            ru,
            en,
            (i) => shown[i].list,
            'skip',
            (i) => shown[i].id
          ),
          lists.skipped.length - shown.length,
          {
            lists: lists.lists.length,
            entries: lists.lists.reduce((n, l) => n + l.entries.length, 0),
            skipped: lists.skipped.length
          }
        );
      }
      if (lists.reason === 'errors') {
        const [ru, en] = langs.map((t) => listsErrorReport(lists.errors, lists.names, t, none));
        const own = merged(
          ru.file,
          en.file,
          () => null,
          'error',
          () => null
        );
        const blocks = ru.lists.flatMap((block, b) =>
          merged(
            block.lines,
            en.lists[b].lines,
            () => block.index,
            'error',
            (i) => block.lines[i].item ?? null
          )
        );
        return answer(file, false, 'errors', null, [...own, ...blocks], lists.more, null);
      }
      return refusal(
        file,
        lists.reason === 'version' ? 'version' : 'empty',
        listsRefusal(lists)
      );
    }

    const hb = parseHomebrew(body, ctx);
    if (!hb.ok && hb.reason === 'notHomebrew') {
      return answer(
        NO_FILE,
        false,
        'unknown_format',
        {
          ru: `${langs[0].importNotBundle} ${langs[0].hbImportNotFile}`,
          en: `${langs[1].importNotBundle} ${langs[1].hbImportNotFile}`
        },
        [],
        0,
        null
      );
    }
    const version = versionOf();
    const file = {
      format: 'daggerheart-loot/homebrew',
      version,
      schema: schemaUrl(site.base, 'homebrew', version)
    };
    if (hb.ok) {
      const notes = hb.notes.slice(0, LINES_MAX);
      const [ru, en] = langs.map((t, i) =>
        homebrewNoteLines(notes, hb.file, t, i === 0 ? 'ru' : 'en', new Map())
      );
      const noteKey = (n) =>
        n.kind === 'relation' ? keyAt(n.array ?? 'items', n.index) : n.key;
      return answer(
        file,
        true,
        null,
        null,
        merged(
          ru,
          en,
          () => null,
          'note',
          (i) => noteKey(notes[i])
        ),
        hb.notes.length - notes.length,
        {
          books: hb.file.books.length,
          sections: hb.file.books.reduce((n, b) => n + (b.sections?.length ?? 0), 0),
          cards: hb.file.cards.length,
          items: hb.file.items.length
        }
      );
    }
    if (hb.reason === 'errors') {
      const [ru, en] = langs.map((t, i) =>
        homebrewErrorLines(hb.errors, doc, hb.names, t, i === 0 ? 'ru' : 'en')
      );
      return answer(
        file,
        false,
        'errors',
        null,
        merged(
          ru,
          en,
          () => null,
          'error',
          (i) =>
            hb.errors[i].array === null ? null : keyAt(hb.errors[i].array, hb.errors[i].index)
        ),
        hb.more,
        null
      );
    }
    return refusal(file, hb.reason === 'version' ? 'version' : 'empty', homebrewRefusal(hb));
  }

  /** Returns the format of an import file kind (`lists` or `homebrew`): the build's field
   *  table, rules and example, with the URL of the newest version's JSON Schema. */
  async function getFileFormat(kind) {
    if (!Object.hasOwn(FILE_KINDS, kind)) throw notFound('The file kind');
    const data = await cached(`apidata/file-format/${kind}.json`);
    return {
      body: {
        format: data.format,
        version: data.version,
        data_version: data.data_version,
        kind,
        file: { ...data.file, schema: schemaUrl(site.base, kind, data.file.version) },
        rules: data.rules,
        fields: data.fields,
        example: data.example
      },
      etag: data.data_version
    };
  }

  /* ---------- rolls ---------- */

  /** Returns the rolled rows as `{ it, n, col? }` and the dice of the answer. */
  function rolled(section, mode, index, input) {
    if (mode === 'std') {
      let dice;
      let total;
      if (input.total !== undefined) {
        total = input.total;
        dice = { kind: 'typed', total };
      } else {
        const faces = Array.from({ length: input.dice }, () => die(12, random));
        total = clamp(
          faces.reduce((a, b) => a + b, 0),
          1,
          CORE_MAX
        );
        dice = { kind: 'nd12', count: input.dice, faces, total };
      }
      const sources = {
        core: input.sources.includes('core'),
        hnf: input.sources.includes('hnf')
      };
      const kinds = {
        item: input.kinds.includes('item'),
        consumable: input.kinds.includes('consumable')
      };
      return {
        dice,
        results: poolFor(index, total, sources, kinds).map((it) => ({ it, n: total }))
      };
    }
    if (mode === 'alt') {
      const duality =
        input.hope !== undefined ? { hope: input.hope, fear: input.fear } : rollDuality(random);
      const crit = isCrit(duality);
      const kinds = {
        item: input.kinds.includes('item'),
        consumable: input.kinds.includes('consumable')
      };
      const bump = crit ? bumpUp(input.rarity) : null;
      return {
        dice: { kind: 'duality', hope: duality.hope, fear: duality.fear, crit },
        bump: bump ? { rarity: bump.to } : undefined,
        results: altPicks(index, input.rarity, duality, kinds).map((p) => ({
          it: p.it,
          n: p.n,
          col: p.col
        }))
      };
    }
    let part;
    if (mode === 'part') {
      const parts = PICKER_ROLL[section]?.parts(dict('en'), 'en', index).map((p) => p.id) ?? [];
      if (!parts.includes(input.part)) throw notFound('The part');
      part = input.part;
    }
    const pool = rollPool(rowsOf(section, index, part));
    const max = pool.length;
    if (max === 0) throw unavailable('The roll data');
    if (input.value !== undefined && input.value > max) {
      throw new ApiError(
        400,
        'bad_request',
        `The field value must be an integer from 1 to ${String(max)} for this ${mode === 'part' ? 'part' : 'section'}.`
      );
    }
    const value = input.value ?? pick(max, random);
    const it = pool[value - 1];
    return { dice: { kind: 'pick', max, value }, part, results: it ? [{ it, n: value }] : [] };
  }

  /** Returns the decoded entries of the draw files of `types`, in `DRAW_TYPES` order, once
   *  the files agree on one data_version; a cached file is decoded once. */
  async function drawData(from, types) {
    const files = await consistent(
      async (force) => ({
        files: await Promise.all(types.map((t) => cached(`apidata/draw/${t}.json`, force)))
      }),
      from
    );
    const decoded = files.map((file) => {
      let d = DRAW_ENTRIES.get(file);
      if (d === undefined) {
        d = drawEntries(file);
        if (d === null) throw unavailable('A data file');
        DRAW_ENTRIES.set(file, d);
      }
      return d;
    });
    return { dv: files[0].data_version, decoded };
  }

  /**
   * Draws over the whole catalog and `own`, the reader's own entries (`ownEntries`), with
   * the pool and draw rules of catalogRoll.ts. `input` is the checked body of
   * `parseDrawBody` with `exclude` in pool ids. `counts` reads and pools only its asked
   * types (a count above 0). Returns `dice` (`count` or `counts` as drawn, `pool` by type
   * before `exclude`, 0 for a type not asked), `own` (the own records the choice admits) and
   * the results in type order: `{ id, n, record }` for a catalog record, `{ id, n, hid }` for
   * an own one. A chunk of another data_version reads the files again once, then answers 503.
   */
  async function drawCatalog(input, allOwn = []) {
    const types =
      input.count !== undefined ? DRAW_TYPES : DRAW_TYPES.filter((t) => input.counts[t] > 0);
    const own = allOwn.filter((e) => types.includes(e.type));
    for (let attempt = 0; ; attempt++) {
      const { dv, decoded } = await drawData(attempt > 0, types);
      const entries = [...decoded.flatMap((d) => d.entries), ...own];
      const pools = catalogPools(entries, input);
      const ids =
        input.count !== undefined
          ? drawAny(pools, input.count, random, input.exclude)
          : drawByType(pools, input.counts, random, input.exclude);
      const unitAt = new Map();
      for (const t of DRAW_TYPES) {
        pools.byType[t].forEach((u, i) => unitAt.set(u.key, { type: t, n: i + 1 }));
      }
      const ownById = new Map(own.map((e) => [e.id, e]));
      const placeOf = (id) => {
        for (const d of decoded) if (d.at.has(id)) return d.at.get(id);
        return null;
      };
      const drawn = ids.map((id) => ({ id, ...unitAt.get(pools.keyOf.get(id)) }));
      const wanted = [
        ...new Set(drawn.flatMap((r) => (ownById.has(r.id) ? [] : [placeOf(r.id)?.[0]])))
      ];
      const chunks = await Promise.all(wanted.map((c) => readChunk(c)));
      const byChunk = new Map(wanted.map((c, i) => [c, chunks[i]]));
      const results = drawn.map((r) => {
        const mine = ownById.get(r.id);
        if (mine) return { id: r.id, n: r.n, hid: mine.hid };
        const [c, pos] = placeOf(r.id) ?? [];
        const chunk = byChunk.get(c);
        return { id: r.id, n: r.n, record: chunk ? recordAt(chunk, pos, r.id) : null };
      });
      const same = chunks.every((c) => c.dv === dv);
      if (same && results.every((r) => r.hid || r.record)) {
        const pool = Object.fromEntries(DRAW_TYPES.map((t) => [t, pools.byType[t].length]));
        const typeCount = (t) => drawn.filter((r) => r.type === t).length;
        const kept = new Set(DRAW_TYPES.flatMap((t) => pools.byType[t].flatMap((u) => u.ids)));
        return {
          dice:
            input.count !== undefined
              ? { kind: 'draw', count: ids.length, pool }
              : {
                  kind: 'draw',
                  counts: Object.fromEntries(DRAW_TYPES.map((t) => [t, typeCount(t)])),
                  pool
                },
          own: own.filter((e) => kept.has(e.id)).length,
          results
        };
      }
      if (attempt > 0) throw unavailable('The data files');
    }
  }

  async function roll(sectionId, input) {
    const section = rollSectionOf(sectionId);
    if (section === null) throw notFound('The roll section');
    const mode = ROLL_MODES[section];
    if (mode === 'set') {
      const drawn = await drawCatalog(input);
      return {
        body: {
          format: 'daggerheart-loot/api-roll',
          version: 1,
          section: rollIdOf(section),
          dice: drawn.dice,
          results: drawn.results.map((r) => ({ record: r.record, n: r.n }))
        }
      };
    }
    for (let attempt = 0; ; attempt++) {
      const path = `apidata/roll/${rollIdOf(section)}.json`;
      const data = await cached(path, attempt > 0);
      let index = ROLL_INDEX.get(data);
      if (index === undefined) {
        index = build(data);
        ROLL_INDEX.set(data, index);
      }
      const drawn = rolled(section, mode, index, input);
      const wanted = [...new Set(drawn.results.map((r) => r.it.c))];
      const chunks = await Promise.all(wanted.map((c) => readChunk(c)));
      const byChunk = new Map(wanted.map((c, i) => [c, chunks[i]]));
      const records = drawn.results.map((r) => {
        const chunk = byChunk.get(r.it.c);
        return chunk ? recordAt(chunk, r.it.l, r.it.id) : null;
      });
      const same = chunks.every((c) => c.dv === data.data_version);
      if (same && records.every(Boolean)) {
        return {
          body: {
            format: 'daggerheart-loot/api-roll',
            version: 1,
            section: rollIdOf(section),
            ...(drawn.part !== undefined ? { part: drawn.part } : {}),
            dice: drawn.dice,
            ...(drawn.bump ? { bump: drawn.bump } : {}),
            results: drawn.results.map((r, i) => ({
              record: records[i],
              n: r.n,
              ...(r.col ? { col: r.col } : {})
            }))
          }
        };
      }
      if (attempt > 0) throw unavailable('The data files');
    }
  }

  /* ---------- homebrew ---------- */

  async function baseIndex(force) {
    const cards = await cached('apidata/cards.json', force);
    const index = buildIndex({
      items: { set_members: cards.members },
      refs: cards.refs,
      sets: cards.sets
    });
    return { cards, index };
  }

  /** Reads an RPC; a missing answer is 404, a too big one 422, a failure 503. */
  async function remote(name, args, what, app) {
    const got = await rpc(name, args, RPC_MAX);
    if (got.fail === 'big') {
      throw new ApiError(
        422,
        'answer_too_large',
        `${what} is too large for the API. Open it in the app: ${app}`
      );
    }
    if (got.fail) throw unavailable(what);
    if (got.value === null) throw notFound(what);
    return got.value;
  }

  /** Returns the neutral record of a `get_homebrew_item` answer, read through the catalog's
   *  cards and the item's related items; the account API reads its own items through it. */
  async function homebrewRecord(value) {
    const item = itemOf(value);
    if (!item) throw unavailable('The homebrew item');
    const { index: base } = await baseIndex(false);
    const index = withRecords(base, [item.record, ...item.related], []);
    return apiRecord(index, item.record, site, 'owner');
  }

  /** Returns the neutral records of a `get_homebrew_items` answer by hid, each read through
   *  one index over the answer as a linked record: `craft.from` holds only keys in it. */
  async function linkedApiRecords(rows) {
    const records = [...linkedRecords(Array.isArray(rows) ? rows : []).values()];
    const { index: base } = await baseIndex(false);
    const index = withRecords(base, [], records);
    return new Map(records.map((r) => [r.hid, apiRecord(index, r, site, 'owner')]));
  }

  async function getHomebrewItem(id) {
    const value = await remote(
      'get_homebrew_item',
      { p_id: id },
      'The homebrew item',
      `${site.base}h/${id}`
    );
    return { body: await homebrewRecord(value) };
  }

  async function getSharedList(token) {
    const value = await remote(
      'get_shared_list',
      { p_token: token },
      'The shared list',
      `${site.base}s/${token}`
    );
    if (
      !isObject(value) ||
      !Array.isArray(value.entries) ||
      !isObject(value.list) ||
      (value.audience !== 'player' && value.audience !== 'gm')
    ) {
      throw unavailable('The shared list');
    }
    const [{ index: base }, names] = await Promise.all([
      baseIndex(false),
      cached('names.json')
    ]);
    const records = snapshotRecords(value);
    const index = withRecords(base, [], records);
    const recordOf = new Map(records.map((r) => [r.id, r]));
    const knows = (key) => (isHomebrewKey(key) ? recordOf.has(key) : has(names.items, key));
    const list = sharedListOf(value, knows);
    const gm = value.audience === 'gm';
    const entries = value.entries
      .filter((e) => knows(e.item_key))
      .map((e) => {
        const homebrew = e.source === 'homebrew';
        const entry = {
          id: homebrew ? String(e.hid ?? e.item_key) : e.item_key,
          key: e.item_key,
          origin: homebrew ? 'homebrew' : 'catalog',
          count: e.quantity,
          price_coins: e.price_coins ?? null,
          note: e.player_note ?? ''
        };
        if (gm) {
          entry.gm_note = e.gm_note ?? '';
          entry.gm_only = e.gm_only === true;
        }
        if (homebrew) {
          entry.record = apiRecord(index, recordOf.get(e.item_key), site, 'owner');
        } else {
          const pair = names.items[e.item_key];
          entry.name = { ru: pair[0] || pair[1], en: pair[1] };
        }
        return entry;
      });
    return {
      body: {
        format: 'daggerheart-loot/api-shared-list',
        version: 1,
        audience: value.audience,
        name: list.name,
        money_mode: value.list.money_mode,
        note: list.note ?? '',
        ...(gm ? { gm_note: list.hnote ?? '' } : {}),
        dropped: list.dropped,
        entries
      }
    };
  }

  return {
    listRolls,
    roll,
    drawCatalog,
    listTables,
    getTable,
    searchRecords,
    getRecord,
    getRecords,
    checkFile,
    getFileFormat,
    catalogFacts,
    catalogContext,
    homebrewRecord,
    linkedApiRecords,
    getHomebrewItem,
    getSharedList
  };
}
