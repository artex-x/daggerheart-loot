/* What a record looks like when it leaves the app.
 *
 * Two flavors of the same message. `text/html` carries the name in bold and
 * the record text's own bold and italics (`markupHtml`); `text/plain` carries
 * the same words with no markup at all (`markupText`) - deliberately not
 * Markdown, because an app that cannot take rich text should receive readable
 * text rather than stray asterisks.
 *
 * This is a public format in the sense that matters: it is pasted into other
 * people's chats, so changing it changes messages nobody can edit afterwards.
 * `docs/fixtures/share/records.json` was captured off the live app through the
 * clipboard - see tools/capture-share-fixture.mjs - and share.test.ts holds this
 * module to it character for character.
 *
 * Pure: it takes the index as data and returns strings. Nothing here touches a
 * clipboard; that is `ClipboardPort`'s job. */

import { dict, type Dict } from './dict.js';
import { refsOf, setBonusOf, setKeyOf, setOf, upgradesTo, type Index } from './data.js';
import { descHtml, esc } from './desc.js';
import { isHomebrewRecord } from './homebrew.js';
import { altLine, descOf, eqLine, nameOf } from './i18n.js';
import { markupHtml, markupText } from './markup.js';
import { FOLD_OWN, foldOwn, relName, relOrder, relText, setFolds } from './label.js';
import type { ListEntryMeta, ListShape } from './lists.js';
import { takenTotal } from './lists.js';
import { moneyMode, priceText, totalText, type MoneyMode } from './money.js';
import type { Lang, Record_ } from './types.js';

/** An attached paragraph: a plain heading and a body. The body is plain text, or
 *  formatted-text source when `md` is set; `lead` is written before the body, then a
 *  colon: plain in the text, bold italic in the HTML, as a feature name. */
export interface ShareBlock {
  head: string;
  body: string;
  md?: true;
  lead?: string;
}

/**
 * What travels with a record: the far end of an upgrade chain, and the full text
 * of any rulebook card the description names. Without them the reader gets a
 * name and has to go looking.
 *
 * Forward along the chain only. "Made from" is useful on the card - it shows
 * where a thing comes from - but in a message to players it is the recipe for
 * something already in their hands.
 *
 * The upgrade's body carries only the lines of its description that this
 * record's own description does not already carry: a chain's rungs repeat
 * the features they keep, and a message should say only what the next rung adds.
 *
 * A set's shared bonus is not a record, so `skip` never drops it: it is written
 * under each member, also when both members are in one message.
 *
 * `skip` holds ids already present elsewhere in the same message, which is how a
 * copied roll of several records avoids repeating a shared upgrade target.
 *
 * The upgrade targets and the set's members fold as the card folds them (`foldOwn`,
 * `setFolds`), so a target that many homebrew records name, or an own set of many
 * members, still writes a message of bounded size.
 */
export function shareBlocks(
  it: Record_,
  index: Index,
  lang: Lang,
  skip: ReadonlySet<string> = new Set()
): ShareBlock[] {
  const t = dict(lang);
  const out: ShareBlock[] = [];

  /* Lines compare as they read, so a plain line and its labeled twin are one line;
     a table line always stays, or a shared separator would break the target's table. */
  const own = new Set(descOf(it, lang).split('\n').map(markupText));
  const targets = relOrder(upgradesTo(index, it), lang).filter((r) => !skip.has(r.id));
  const { shown, more } = foldOwn(targets, FOLD_OWN, it.id);
  for (const into of shown) {
    out.push({
      head: `${t.craftInto}: ${relName(into, lang)}`,
      body: descOf(into, lang)
        .split('\n')
        .filter((line) => line && (line.startsWith('|') || !own.has(markupText(line))))
        .join('\n'),
      md: true
    });
  }
  if (more > 0) {
    out.push({ head: `${t.craftInto}: ${t.andMore.replace('%n', String(more))}`, body: '' });
  }

  for (const key of refsOf(index, it)) {
    const r = index.refs[key] ?? (isHomebrewRecord(it) ? it.cards?.refs?.[key] : undefined);
    if (!r) continue;
    out.push(
      lang === 'ru'
        ? { head: `${r.ru} · ${r.rusub}`, body: r.rud, md: true }
        : { head: `${r.en} · ${r.ensub}`, body: r.ende, md: true }
    );
  }

  const members = setOf(index, it);
  const bonus = setBonusOf(index, it);
  if (members.length || bonus) {
    const head = members.length
      ? `${t.setLabel}: ${relText(members, lang, FOLD_OWN, it.id, setFolds(setKeyOf(index, it)))}`
      : t.setLabel;
    /* The set's name is plain text and never parsed; the bonus is formatted. */
    out.push(
      !bonus
        ? { head, body: '' }
        : lang === 'ru'
          ? { head, lead: bonus.ru, body: bonus.rud, md: true }
          : { head, lead: bonus.en, body: bonus.ende, md: true }
    );
  }

  return out;
}

/**
 * The name as it reads outside the app.
 *
 * A bare name loses the Item/Consumable badge that the card shows, so for a
 * consumable it is spelled out - the one place the suffix appears.
 */
export function shareName(it: Record_, lang: Lang): string {
  const t = dict(lang);
  return nameOf(it, lang) + (it.kind === 'consumable' ? ` (${t.cons.toLowerCase()})` : '');
}

function statLine(it: Record_, lang: Lang): string {
  const t = dict(lang);
  return eqLine(it, lang, {
    tier: t.tier,
    thresholds: t.eqTh,
    armorScore: t.eqScore
  });
}

/** A record's name, safe to use as a downloaded or shared file's name - the
 *  live `safeFileName` (`git show 23c00a6^:app.js`): strip the characters Windows and
 *  macOS both refuse in a filename, keep everything else. The bare name, not
 *  `shareName`'s consumable suffix - live's own `safeFileName` calls `nameOf`
 *  directly, not `nameForShare`. */
export function imageFileName(it: Record_, lang: Lang): string {
  return nameOf(it, lang).replace(/[\\/:*?"<>|]/g, '') + '.png';
}

/**
 * Both flavors of the message.
 *
 * Equipment leads with its stat line, tight under the name: the numbers belong
 * to the heading rather than to the prose, and someone scanning a pasted message
 * reads them before the feature. Attached blocks are italic rather than bold -
 * bold stays reserved for names, so a wall of pasted entries still reads as a
 * list - and each gets a blank line, because flush against the description they
 * ran together.
 *
 * `extra` is appended after the derived blocks. It exists for the note a list
 * entry carries: the note belongs to the list, and this module does not know
 * what a list is.
 *
 * `suffix` is appended to the name itself, inside the bold run - the live
 * `itemLine` (`git show 23c00a6^:app.js`) is one bold run of name plus quantity plus
 * price, not a name followed by separate runs.
 */
export function share(
  it: Record_,
  index: Index,
  lang: Lang,
  opts: {
    skip?: ReadonlySet<string>;
    extra?: readonly ShareBlock[] | undefined;
    suffix?: string;
  } = {}
): { text: string; html: string } {
  const name = shareName(it, lang) + (opts.suffix ?? '');
  /* The second stat set stands under the stat line. */
  const stats = [statLine(it, lang), altLine(it, lang, dict(lang))].filter(Boolean);
  const desc = descOf(it, lang) || '';
  const blocks = [...shareBlocks(it, index, lang, opts.skip), ...(opts.extra ?? [])];

  const text =
    name +
    stats.map((line) => '\n' + line).join('') +
    (desc ? '\n\n' + markupText(desc) : '') +
    blocks.map((b) => '\n\n' + b.head + (b.body ? '\n' + blockText(b) : '')).join('');

  const html =
    '<b>' +
    esc(name) +
    '</b>' +
    stats.map((line) => '<br>' + esc(line)).join('') +
    (desc ? '<br><br>' + descHtml(it, lang) : '') +
    blocks
      .map((b) => '<br><br><i>' + esc(b.head) + '</i>' + (b.body ? '<br>' + blockHtml(b) : ''))
      .join('');

  return { text, html };
}

/** Returns a block's body as plain text: a formatted body without its markers. */
function blockText(b: ShareBlock): string {
  return (b.lead !== undefined ? b.lead + ': ' : '') + (b.md ? markupText(b.body) : b.body);
}

/** Returns a block's body as flat HTML: a formatted body with its bold and italics. */
function blockHtml(b: ShareBlock): string {
  return (
    (b.lead !== undefined ? '<b><i>' + esc(b.lead) + ':</i></b> ' : '') +
    (b.md ? markupHtml(b.body) : esc(b.body).replace(/\n/g, '<br>'))
  );
}

/**
 * A whole roll as one message.
 *
 * A roll offers several options and the player picks one, so the GM wants to
 * paste them together with the OR spelled out rather than send them one at a
 * time. Every record in the roll is in the skip set, so a craft chain or a
 * rulebook card that two of them share is written once rather than repeated
 * under each.
 */
export function shareRoll(
  items: readonly Record_[],
  index: Index,
  lang: Lang,
  or: string
): { text: string; html: string } {
  const skip = new Set(items.map((it) => it.id));
  const parts = items.map((it) => share(it, index, lang, { skip }));
  return {
    text: parts.map((p) => p.text).join(`\n\n- ${or} -\n\n`),
    html: parts.map((p) => p.html).join(`<br><br><b>- ${or} -</b><br><br>`)
  };
}

/**
 * A ticked selection as one message - `selAsText`/`selAsHtml` in `git show 23c00a6^:app.js`.
 *
 * A set, not alternatives: unlike `shareRoll`, there is no `skip` and no OR
 * between entries. A roll offers options a player picks one of; a selection
 * is a list of things somebody is actually taking, so a craft target two of
 * them share is written out under each rather than once for the group.
 *
 * Two kinds of caller. The selection bar on a table or search page passes no
 * `priced`, and the message is the live one, byte for byte. The shared list
 * page's bar and the own list's batch bar pass `priced`: each name then
 * carries its taken count and unit price (`priceTail`), the way `shareList` writes them,
 * and the message ends with the total line when any taken entry has a price.
 */
export function shareSelection(
  items: readonly Record_[],
  index: Index,
  lang: Lang,
  priced?: {
    metaOf: (id: string) => ListEntryMeta;
    takenOf: (id: string) => number;
    mode: MoneyMode;
    t: Dict;
  }
): { text: string; html: string } {
  const parts = items.map((it) => {
    if (!priced) return share(it, index, lang);
    const taken = priced.takenOf(it.id);
    const suffix =
      qtySuffix(taken) +
      priceTail(priced.metaOf(it.id).gold, taken, priced.mode, lang, priced.t);
    return share(it, index, lang, { suffix });
  });
  let text = parts.map((p) => p.text).join('\n\n');
  let html = parts.map((p) => p.html).join('<br><br>');
  if (priced) {
    const ids = items.map((it) => it.id);
    const line = totalText(
      takenTotal(ids, priced.metaOf, priced.takenOf),
      priced.mode,
      lang,
      priced.t
    );
    if (line) {
      text += '\n\n' + line;
      html += '<br><br><b>' + esc(line) + '</b>';
    }
  }
  return { text, html };
}

/**
 * The one block `contextNote` attaches (`git show 23c00a6^:app.js`): while a list is
 * open, copying one of its entries appends the players' note it carries
 * there. The GM's own note never travels - it stays with the list. Lives
 * here, not on the list page, so the roll card and the record modal can pass
 * the same thing the list page's own rows do.
 */
export function entryNoteBlock(meta: ListEntryMeta, t: Dict): ShareBlock[] {
  return meta.note ? [{ head: t.noteHead, body: meta.note, md: true }] : [];
}

/** Returns the count that follows a name in copied text and on a print card. */
export function qtySuffix(qty: number | undefined): string {
  return qty && qty > 1 ? ` ×${String(qty)}` : '';
}

/**
 * Returns the price that follows a name and its count in copied text: the
 * unit price, marked "за штуку" / "each" when the count is over 1, so a pasted line
 * never reads as the price of the whole stack.
 */
export function priceTail(
  gold: number | undefined,
  qty: number | undefined,
  mode: MoneyMode,
  lang: Lang,
  t: Dict
): string {
  if (!gold) return '';
  const price = priceText(gold, mode, lang);
  return ` - ${qty && qty > 1 ? t.eachPrice.replace('%s', price) : price}`;
}

/**
 * A whole list as one message - the live `listAsText`/`listAsHtml` (app.js
 * 1609-1647). The list's own note (the players' one; the GM's stays home)
 * sits right under the name as a preamble, then every known entry, each
 * carrying its quantity and price in the same bold run as its name
 * (`itemLine`), its derived blocks, and its own note last.
 *
 * It is the players' text: an entry marked «Только для мастера» stays home
 * with the GM notes. `skip` holds only the shown entries, so a shown entry
 * still writes its upgrade line to a GM-only record - the record's own data,
 * not the fact that the list holds it.
 */
export function shareList(
  list: ListShape,
  index: Index,
  lang: Lang,
  t: Dict
): { text: string; html: string } {
  const shown = list.ids.filter((id) => list.meta?.[id]?.gmOnly !== true);
  const skip = new Set(shown);
  const mode = moneyMode(list);

  const noteText = list.note ? `\n\n${t.noteHead}\n${markupText(list.note)}` : '';
  const noteHtml = list.note
    ? '<br><br><i>' + esc(t.noteHead) + '</i><br>' + markupHtml(list.note)
    : '';

  const parts = shown
    .map((id): Record_ | undefined => index.byId.get(id))
    .filter((it): it is Record_ => it != null)
    .map((it) => {
      const meta: ListEntryMeta = list.meta?.[it.id] ?? {};
      const suffix = qtySuffix(meta.qty) + priceTail(meta.gold, meta.qty, mode, lang, t);
      return share(it, index, lang, { skip, suffix, extra: entryNoteBlock(meta, t) });
    });

  return {
    text: [list.name + noteText, ...parts.map((p) => p.text)].join('\n\n'),
    html: ['<b>' + esc(list.name) + '</b>' + noteHtml, ...parts.map((p) => p.html)].join(
      '<br><br>'
    )
  };
}
