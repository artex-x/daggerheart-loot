/* A tag and a path are two different things, off app.js.
 *
 * `srcLabel` is the tag: one leaf naming the book, community, or setting a
 * record comes from. It goes on the `.badge src` chip, which always sits
 * inside a listing or a card that already supplies the surrounding context -
 * a community record names the community instead of the book, because beside
 * other communities the book is obvious and the community is what tells them
 * apart. A tag never carries a path.
 *
 * `whereFrom` is the path: where the record lives in the navigation - the
 * group, its sub-table, and (for the two tables sectioned by a value the
 * record carries) the record's own section leaf. It goes where the reader has
 * no surrounding context: the line under a record-page heading, a print
 * card's source line, and a share stub's subtitle. A path must be complete.
 *
 * `badgeKind` is the class the badge takes, which is not the same vocabulary as
 * `kindOf` in data.ts: that answers "what does this count as when filtering",
 * and this answers "which of the two colors does the chip take". Equipment
 * carries an item badge, because on a card it is a thing you have. */

import { dict } from './dict.js';
import { frameName } from './frames.js';
import type { FrameId } from './frames.js';
import { isHomebrewKey, isHomebrewRecord } from './homebrew.js';
import { realmName } from './realms.js';
import { sectionLeaf } from './sectionProps.js';
import { voaMark } from './sections.js';
import { EQ_TYPE, descOf, eqRowParts, eqWord, nameOf } from './i18n.js';
import { markupText } from './markup.js';
import { SUB_LABEL, groupOf } from './tables.js';
import type { Dict } from './dict.js';
import type { IconName } from './icons.js';
import type { EquipKind, Kind, Lang, Record_, TableId } from './types.js';

export function badgeKind(it: Record_): 'item' | 'cons' {
  return it.kind === 'consumable' ? 'cons' : 'item';
}

/** Returns the glyph the art well draws for a record's kind: the equipment type
 *  first, then the consumable, then any other item (DESIGN.md, "Cards"). */
export function kindGlyph(kind: Kind, t: EquipKind | undefined): IconName {
  if (t === 'armor') return 'kindArmor';
  if (t === 'weapon' || t === 'secondary') return 'kindWeapon';
  if (kind === 'consumable') return 'kindConsumable';
  return 'kindItem';
}

/** Whether a record belongs to a campaign frame - `it.frame` names it, or
 *  `it.src` marks the table as a whole one.
 *
 *  D11, paid off: this used to guard six sites that hid a frame record's tier
 *  and switched its source label to a full path, on the strength of a comment
 *  ("presented as setting material") that turned out to assert intent with no
 *  evidence behind it - an identical piece of armor prints its tier when it
 *  sits in `eq` and hides it when it sits in a frame table, and nothing a
 *  reader can see explains the difference. The owner settled on printing the
 *  tier like any other equipment (Q6); this predicate is kept for what still
 *  legitimately needs it - locating a frame record in a fixture or a test,
 *  and `whereFrom`'s own path-building, which is a different question (where
 *  a record sits in the navigation, not what it hides). */
export function isFrameRecord(it: Record_): boolean {
  return !!it.frame || it.src === 'frame';
}

export interface Badge {
  /** The modifier on `.badge` in style.css, which is what colors it. */
  cls: string;
  text: string;
  /** A hover explanation, where the live app gives one. */
  title?: string;
}

/**
 * The badges on a card, in the order the live app prints them.
 *
 * Three of them are conditional and each says something no other line does.
 * Equipment names the kind of gear rather than "item", because on a card that
 * is what you have. "Уникальное" marks a piece the book prints at one tier -
 * not a gap in the data, but a thing you cannot take one tier higher, and the
 * word is the one the "Линия" filter uses. The `tier` badge is the mark of the
 * artifacts and cursed objects of Vault of Ages: those are sections that exist nowhere
 * else, while a tier is already in the stat row or in the table heading.
 */
export function cardBadges(it: Record_, lang: Lang, t: Dict): Badge[] {
  const out: Badge[] = [];

  const type = it.eq?.t ?? it.eqType;
  if (type) {
    out.push({ cls: `eq-${type}`, text: eqWord(EQ_TYPE, type, lang) });
    /* A named thing rather than a rung on a ladder. */
    if (it.eq && !it.eq.line) out.push({ cls: 'uniq', text: t.unique, title: t.uniqueHint });
  } else {
    out.push({ cls: badgeKind(it), text: it.kind === 'consumable' ? t.cons : t.item });
  }

  const mark = voaMark(it, t);
  if (mark) out.push({ cls: 'tier', text: mark });

  return out;
}

/**
 * The dictionary key a rarity's name is under.
 *
 * Only `very_rare` differs, and it differs in the one place a dictionary key
 * cannot carry an underscore. Two screens name rarities - the dice buttons on
 * Core rules and the chips on the alternate tables - so the mapping is here
 * rather than in both.
 */
export function rarityKey(r: string): keyof Dict {
  return r === 'very_rare' ? 'veryRare' : (r as keyof Dict);
}

/**
 * The name a source *key* takes, off `srcName` in app.js - not a record's own
 * source, which `srcLabel` below already names. The equipment facet's `src`
 * row picks a value out of `EQ_SRC` (the sixteen books plus the four frames), a
 * share link's adds `community`, and each needs a name for the key alone, with
 * no record behind it.
 */
export function srcName(key: string, lang: Lang): string {
  const t = dict(lang);
  const named: Partial<Record<string, string>> = {
    core: t.srcCore,
    hnf: t.srcHnf,
    wondrous: t.srcWond,
    dread: t.srcDread,
    voa: t.srcVoa,
    dv: t.srcDv,
    arazo: t.srcArazo,
    mwt: t.srcMwt,
    ph: t.srcPh,
    lr: t.srcLr,
    vh: t.srcVh,
    fa: t.srcFa,
    ff: t.srcFf,
    mt: t.srcMt,
    gb: t.srcGb,
    bw: t.srcBw,
    community: t.srcComm
  };
  /* Anything not one of the sixteen books above or `community` is assumed to be
     a frame id - the same assumption `EQ_SRC` bakes into the facet's own value list. */
  return named[key] ?? frameName(key as FrameId, lang);
}

/**
 * The source line on a print card, off `git show 23c00a6^:app.js`.
 *
 * A table row's badge names the community, because other communities sit
 * beside it and the book is obvious. A card leaves the table and goes to the
 * table alone, so a community record also names the book it came from; a Many
 * Worlds Tavern record likewise names the supplement before its realm. A
 * frame record used to get the same treatment (D11, paid off) - the tag
 * `srcLabel` gives it is already the frame's own name, not a generic word, so
 * it names the card's source exactly as any other piece of equipment's tag
 * does.
 */
export function printSrc(it: Record_, lang: Lang): string {
  return it.src === 'community' || it.src === 'homebrew' || it.src === 'mwt'
    ? whereFrom(it, lang)
    : srcLabel(it, lang);
}

/** Whether `srcLabel` gives the record «Core»: the default book, unmarked on a compact surface
 *  (docs/specs/FEATURES.md, "Records"). */
export function isCoreBook(it: Record_): boolean {
  return it.src === 'core' && !it.frame && !it.realm;
}

export function srcLabel(it: Record_, lang: Lang): string {
  const t = dict(lang);
  if (it.frame) return frameName(it.frame, lang);
  if (it.realm) return realmName(it.realm, lang);
  switch (it.src) {
    case 'core':
    case 'hnf':
    case 'wondrous':
    case 'dread':
    case 'voa':
    case 'dv':
    case 'arazo':
    case 'mwt':
    case 'ph':
    case 'lr':
    case 'vh':
    case 'fa':
    case 'ff':
    case 'mt':
    case 'gb':
    case 'bw':
      return srcName(it.src, lang);
    case 'frame':
      /* `it.frame` is checked, and returned on, above - reachable here only
         without one (a campaign-frame record with a frame id never falls
         through to this line; `FrameId`, an A9 tightening, is what lets the
         type checker prove it). */
      return t.srcFrame;
    case 'community':
      return (lang === 'ru' ? it.community_ru : it.community) ?? t.srcComm;
    case 'homebrew':
      /* A named source reads as its name with the Latin mark, the default source as its
         own word (docs/specs/FEATURES.md, "Homebrew"). */
      return isHomebrewRecord(it) && it.book
        ? t.hbTag.replace('%s', it.book[lang])
        : t.srcHomebrew;
    default:
      return it.src;
  }
}

const EQ_TABLE_OF = {
  weapon: 'eq_weapon',
  secondary: 'eq_secondary',
  armor: 'eq_armor'
} as const;

/**
 * Which table a record is printed in, off `tableIdOf` in app.js.
 *
 * Starting inventory, Vault of Ages, Arazo's Artifacts, Many Worlds Tavern, Pistolheart, The Last
 * Round Table, Mighty Treasures, Grandam's Bags, Bog Witch and campaign frames are checked before equipment on purpose:
 * their pieces carry stat blocks but live in their source tables, and sending
 * the "show in the table" link to a weapons table would land the reader in a
 * section their record is not in.
 */
export function tableOf(it: Record_): TableId | null {
  if (it.src === 'homebrew') return 'homebrew';
  if (it.frame || it.src === 'frame') return 'other_frames';
  if (it.starting) return 'other_starting';
  if (it.src === 'voa') return 'voa';
  if (it.src === 'arazo') return 'arazo';
  if (it.src === 'mwt') return 'mwt';
  if (it.src === 'ph') return 'ph';
  if (it.src === 'lr') return 'lr';
  if (it.src === 'vh') return 'vh';
  if (it.src === 'fa') return 'fa';
  if (it.src === 'ff') return 'ff';
  if (it.src === 'mt') return 'mt';
  if (it.src === 'gb') return 'gb';
  if (it.src === 'bw') return 'bw';
  if (it.eq && !it.roll) return EQ_TABLE_OF[it.eq.t];
  if (it.src === 'wondrous') return 'wondrous';
  if (it.src === 'dread') return 'dread';
  if (it.src === 'dv') return 'dv';
  if (it.src === 'community') return 'community';

  /* What is left is the roll tables, which are keyed by book and by kind. */
  if (it.src === 'core') return it.kind === 'consumable' ? 'core_consumable' : 'core_item';
  if (it.src === 'hnf') return it.kind === 'consumable' ? 'hnf_consumable' : 'hnf_item';
  return null;
}

/**
 * Where a record sits, as the line under the heading says it: the group, its
 * sub-table, and - for the tables sectioned by a value the record itself
 * carries, `other_frames` by `frame`, `community` by `community` and the tables
 * of `SECTION_PROP` (`mwt` by `realm`, `ph` by `vol`, `ff` by `family`) - the
 * record's own section leaf. Vault of Ages names its artifacts and cursed objects
 * the same way; its other sections are tiers, which the page says itself.
 *
 * The group and sub names are the same ones the table page's own chips read,
 * off `tables.ts`'s `groupOf`/`SUB_LABEL` - not a second copy of the taxonomy.
 * A group's sub only prints where the book actually has more than one table:
 * `SUB_LABEL` has no entry for a single-table group's own id, which is what
 * `groupOf`/`SUB_LABEL`'s own shape already encodes. The page's top row is
 * `TABLE_NAV`, which puts the supplements under one chip; the path keeps the book,
 * because every stub under `i/` prints it.
 */
export function whereFrom(it: Record_, lang: Lang): string {
  if (isHomebrewRecord(it)) {
    const t = dict(lang);
    return [t.srcHomebrew, it.book?.[lang], it.book?.section?.[lang]]
      .filter(Boolean)
      .join(' · ');
  }
  const table = tableOf(it);
  if (!table) return srcLabel(it, lang);

  const t = dict(lang);
  const head = t[groupOf(table).label];
  const subKey = SUB_LABEL[table];
  const base = subKey ? `${head} · ${t[subKey]}` : head;

  const leaf =
    it.frame || it.community ? srcLabel(it, lang) : voaMark(it, t) || sectionLeaf(it, lang);
  return leaf ? `${base} · ${leaf}` : base;
}

/** The most homebrew records a folded relation draws besides the record itself. */
export const FOLD_OWN = 3;

/** Returns a record's name in a relation: a homebrew record's with the Latin mark «(HB)». */
export function relName(it: Record_, lang: Lang): string {
  const name = nameOf(it, lang);
  /* A replacer function, so a name holding `$&` keeps its characters. */
  return isHomebrewRecord(it) ? dict(lang).hbTag.replace('%s', () => name) : name;
}

/** Returns the catalog records in their order, then the homebrew ones by name in `lang`. */
export function relOrder(list: readonly Record_[], lang: Lang): Record_[] {
  return [
    ...list.filter((r) => !isHomebrewRecord(r)),
    ...list
      .filter((r) => isHomebrewRecord(r))
      .sort((a, b) => nameOf(a, lang).localeCompare(nameOf(b, lang), lang))
  ];
}

/** Returns what a folded relation draws: every record `folds` passes over, the record
 *  `self` and the first `keep` other records, in `list`'s order; `more` counts the rest.
 *  By default only homebrew records fold; an own set folds every member. */
export function foldOwn(
  list: readonly Record_[],
  keep: number,
  self?: string,
  folds: (r: Record_) => boolean = isHomebrewRecord
): { shown: Record_[]; more: number } {
  let own = 0;
  const shown = list.filter((r) => {
    if (!folds(r) || r.id === self) return true;
    own += 1;
    return own <= keep;
  });
  return { shown, more: list.length - shown.length };
}

/** Returns which members of the set `key` fold: every one under an own set, whose members
 *  may be catalog records, else only the homebrew ones (docs/specs/FEATURES.md, "Records"). */
export function setFolds(key: string | undefined): (r: Record_) => boolean {
  return key !== undefined && isHomebrewKey(key) ? () => true : isHomebrewRecord;
}

/** Returns a relation as text: `relOrder`, `foldOwn` (which keeps `self`, and folds what
 *  `folds` names), the `relName`s comma-joined, then `andMore` for the rest. */
export function relText(
  list: readonly Record_[],
  lang: Lang,
  keep: number,
  self?: string,
  folds?: (r: Record_) => boolean
): string {
  const { shown, more } = foldOwn(relOrder(list, lang), keep, self, folds);
  const head = shown.map((r) => relName(r, lang)).join(', ');
  return more > 0 ? head + ' ' + dict(lang).andMore.replace('%n', String(more)) : head;
}

/** Returns the one line of a list's compact row: the stats of a weapon or armor, else the
 *  first line of the text with no markup, else `''` (docs/specs/FEATURES.md, "Lists"). */
export function rowLine(it: Record_, lang: Lang, t: Dict): string {
  const stats = eqRowParts(it, lang, {
    tier: t.tier,
    thresholds: t.eqTh,
    armorScore: t.eqScore
  }).join(' · ');
  if (stats) return stats;
  const text = markupText(descOf(it, lang) || '');
  return (
    text
      .split('\n')
      .map((l) => l.trim())
      .find(Boolean) ?? ''
  );
}
