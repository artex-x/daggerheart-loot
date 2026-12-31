/* The share format, held to what the live app puts on the clipboard.
 *
 * The fixture is not a record of what this module happens to do: it was read
 * out of the running old app through a stubbed clipboard - see
 * tools/capture-share-fixture.mjs - across the shapes the formatter branches on.
 * Character for character, because this text lands in other people's chats and
 * a change to it cannot be recalled.
 *
 * Tests written next to the code would only prove it is self-consistent. This
 * proves the port is faithful, which is the whole point. */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildIndex } from './data.js';
import { esc } from './desc.js';
import { markupHtml, markupText } from './markup.js';
import { dict } from './dict.js';
import { withRecords, type HomebrewRecord } from './homebrew.js';
import type { ListShape } from './lists.js';
import {
  entryNoteBlock,
  qtySuffix,
  share,
  shareBlocks,
  shareList,
  shareName,
  shareRoll,
  shareSelection
} from './share.js';
import type { Lang, Record_ } from './types.js';
import { readLoot } from '../test/loot.js';

const ROOT = join(import.meta.dirname, '..', '..', '..');
const LOOT = readLoot();
const index = buildIndex(LOOT);

interface Captured {
  why: string;
  ru: { name: { text: string }; full: { html: string; text: string } };
  en: { name: { text: string }; full: { html: string; text: string } };
}

const FIXTURE = JSON.parse(
  readFileSync(join(ROOT, 'docs', 'fixtures', 'share', 'records.json'), 'utf8')
) as Record<string, Captured>;

const LANGS: Lang[] = ['ru', 'en'];

const rec = (id: string): Record_ => {
  const r = index.byId.get(id);
  if (!r) throw new Error(`fixture names a record that is not in the data: ${id}`);
  return r;
};

describe('golden share fixtures', () => {
  it('covers the shapes the formatter branches on', () => {
    const why = Object.values(FIXTURE)
      .map((f) => f.why)
      .join(' | ');
    expect(Object.keys(FIXTURE).length).toBeGreaterThanOrEqual(8);
    for (const shape of [
      'consumable',
      'equipment/weapon',
      'equipment/armor',
      'upgrades into'
    ]) {
      expect(why, shape).toContain(shape);
    }
    expect(why).toMatch(/references \d+ card/);
  });

  for (const [id, f] of Object.entries(FIXTURE)) {
    for (const lang of LANGS) {
      it(`${id} (${f.why}) - ${lang}`, () => {
        const it_ = rec(id);
        expect(shareName(it_, lang), 'name').toBe(f[lang].name.text);

        const out = share(it_, index, lang);
        expect(out.text, 'text/plain').toBe(f[lang].full.text);
        expect(out.html, 'text/html').toBe(f[lang].full.html);
      });
    }
  }
});

describe('the two flavors say the same thing', () => {
  it('carries no markup into the plain one', () => {
    /* Not Markdown on purpose: an app that cannot take rich text should get
       readable words rather than stray asterisks and underscores. */
    for (const id of Object.keys(FIXTURE)) {
      for (const lang of LANGS) {
        const { text } = share(rec(id), index, lang);
        expect(text, `${id}/${lang}`).not.toMatch(/<[a-z/]|\*\*|__/);
      }
    }
  });

  it('escapes everything it puts in the rich one', () => {
    const nasty: Record_ = {
      id: 'x1',
      src: 'core',
      kind: 'item',
      en: 'Sword & <Shield>',
      ende: 'a < b && c > d',
      ru: 'Меч и "Щит"',
      rud: 'a < b'
    };
    const { html } = share(nasty, index, 'en');
    expect(html).toContain('Sword &amp; &lt;Shield&gt;');
    expect(html).not.toMatch(/<(?!\/?(b|br|i)>)/);
  });
});

describe('the name outside the app', () => {
  it('spells out a consumable, because the badge does not travel', () => {
    const c = index.searchable.find((r) => r.kind === 'consumable');
    expect(c).toBeDefined();
    if (!c) return;
    expect(shareName(c, 'ru')).toBe(`${c.ru} (расходник)`);
    expect(shareName(c, 'en')).toBe(`${c.en} (consumable)`);
  });

  it('spells out a consumable artifact too, not only a ranked consumable', () => {
    const narvik = rec('voa4_a2');
    expect(narvik.voa_section).toBe('artifact');
    expect(shareName(narvik, 'ru')).toBe('Контракт Нарвиков (расходник)');
    expect(shareName(narvik, 'en')).toBe('Narvik Contract (consumable)');
  });

  it('leaves the name of an item alone', () => {
    const i = index.searchable.find((r) => r.kind === 'item');
    expect(i).toBeDefined();
    if (!i) return;
    expect(shareName(i, 'ru')).toBe(i.ru);
  });
});

describe('what travels with a record', () => {
  it('carries the upgrade forward and not backward', () => {
    /* "Made from" belongs on the card, where it shows where a thing comes from.
       In a message to players it is the recipe for what they already hold. */
    const from = index.searchable.find((r) => r.craft?.some((id) => index.byId.has(id)));
    expect(from).toBeDefined();
    if (!from?.craft) return;

    const into = rec(from.craft[0] ?? '');
    expect(shareBlocks(from, index, 'ru').some((b) => b.head.includes(into.ru))).toBe(true);
    expect(shareBlocks(into, index, 'ru').some((b) => b.head.includes(from.ru))).toBe(false);
  });

  it('drops an upgrade already present elsewhere in the same message', () => {
    const from = index.searchable.find((r) => r.craft?.some((id) => index.byId.has(id)));
    if (!from?.craft) return;
    expect(shareBlocks(from, index, 'ru', new Set([from.craft[0] ?? '']))).toEqual([]);
  });

  it('carries the full text of a referenced card, not a link to it', () => {
    const withRef = index.searchable.find((r) => r.refs?.length);
    expect(withRef).toBeDefined();
    if (!withRef?.refs) return;

    const card = index.refs[withRef.refs[0] ?? ''];
    expect(card).toBeDefined();
    if (!card) return;

    const blocks = shareBlocks(withRef, index, 'ru');
    expect(blocks.at(-1)).toEqual({
      head: `${card.ru} · ${card.rusub}`,
      body: card.rud,
      md: true
    });
    expect(shareBlocks(withRef, index, 'en').at(-1)).toEqual({
      head: `${card.en} · ${card.ensub}`,
      body: card.ende,
      md: true
    });
  });

  it("carries Slow as a referenced card, not in Nightshroud's text", () => {
    const nightshroud = rec('dve66');
    const ref = index.refs['slow'];
    expect(ref).toBeDefined();
    if (!ref) return;
    expect(nightshroud.rud).not.toContain('\n');
    expect(nightshroud.ende).not.toContain('\n');
    expect(shareBlocks(nightshroud, index, 'ru')).toEqual([
      { head: `${ref.ru} · ${ref.rusub}`, body: ref.rud, md: true }
    ]);
    expect(shareBlocks(nightshroud, index, 'en')).toEqual([
      { head: `${ref.en} · ${ref.ensub}`, body: ref.ende, md: true }
    ]);
  });

  it('copies a labeled upgrade line as plain text and as bold italics, never as stars', () => {
    const blade = rec('dve24');
    const block = shareBlocks(blade, index, 'en')[0];
    expect(block?.body).toMatch(/^\*\*\*Overcome Adversity:\*\*\* /);
    const { text, html } = share(blade, index, 'en');
    expect(text).not.toContain('*');
    expect(text).toContain('\nOvercome Adversity: When you make an attack roll');
    expect(html).toContain(
      '<br><b><i>Overcome Adversity:</i></b> When you make an attack roll'
    );
  });

  it('ignores a reference key the data does not have', () => {
    const orphan: Record_ = {
      id: 'x1',
      src: 'core',
      kind: 'item',
      en: 'T',
      ende: '',
      ru: 'Т',
      rud: '',
      refs: ['no-such-card']
    };
    expect(shareBlocks(orphan, index, 'ru')).toEqual([]);
  });

  it('lists every member of a set the record belongs to, with the shared bonus', () => {
    const ember = rec('dve19');
    const spark = rec('dve20');
    const bonus = LOOT.sets?.['ember-spark'];
    expect(bonus).toBeDefined();
    if (!bonus) return;
    const ru = shareBlocks(ember, index, 'ru');
    expect(ru.at(-1)).toEqual({
      head: `Комплект: ${ember.ru}, ${spark.ru}`,
      lead: bonus.ru,
      body: bonus.rud,
      md: true
    });
    const en = shareBlocks(ember, index, 'en');
    expect(en.at(-1)).toEqual({
      head: `Set: ${ember.en}, ${spark.en}`,
      lead: bonus.en,
      body: bonus.ende,
      md: true
    });
    const html = share(ember, index, 'en').html;
    expect(html).toContain(`<br><b><i>${esc(bonus.en)}:</i></b> ${markupHtml(bonus.ende)}`);
    /* Symmetric: Spark's own block names Ember back, in the same order. */
    expect(shareBlocks(spark, index, 'ru').at(-1)).toEqual({
      head: `Комплект: ${ember.ru}, ${spark.ru}`,
      lead: bonus.ru,
      body: bonus.rud,
      md: true
    });
  });

  it('writes the set bonus under each member, also when both are in one roll', () => {
    const { text } = shareRoll([rec('dve19'), rec('dve20')], index, 'ru', 'ИЛИ');
    expect(text.split('Пылающие близнецы:')).toHaveLength(3);
  });

  it('copies an artifact weapon with no tier in its stat line', () => {
    const blade: Record_ = {
      id: 'voa_a9',
      src: 'voa',
      kind: 'equip',
      voa_section: 'artifact',
      en: 'Oath Blade',
      ende: 'Keeps its word.',
      ru: 'Клинок Клятвы',
      rud: 'Держит слово.',
      eq: {
        t: 'weapon',
        cls: 'phy',
        tr: 'strength',
        rg: 'melee',
        dmg: 'd10+6',
        dt: 'phy',
        bu: 2
      }
    };
    expect(share(blade, index, 'ru').text.split('\n')[1]).toBe(
      'Основное оружие · Физическое · Сила · Вплотную · d10+6 физ · Двуручное'
    );
    expect(share(blade, index, 'en').text.split('\n')[1]).toBe(
      'Primary weapon · Physical · Strength · Melee · d10+6 phy · Two-Handed'
    );
  });

  it('copies Ember whole, the set and its bonus last, in both languages', () => {
    const ru = share(rec('dve19'), index, 'ru');
    expect(ru.text.split('\n').slice(-2)).toEqual([
      'Комплект: Уголёк, Искра',
      'Пылающие близнецы: При критическом успехе на Броске Атаки цель временно начинает Пылать. Пока она Пылает, она должна отметить 1 Рану во время своей активации.'
    ]);
    expect(ru.text).toBe(
      'Уголёк\n' +
        'Основное оружие · Ранг 3 · Магическое · Проворность · Вплотную · d8+5 маг · Одноручное\n' +
        'Второй набор: Проворность · Близко · d12+5 маг\n\n' +
        'Раздуть пламя: Потратьте 2 Надежды, чтобы до конца сцены изменить характеристики Уголька: Проворность, Близко, d12+5.\n\n' +
        'Комплект: Уголёк, Искра\n' +
        'Пылающие близнецы: При критическом успехе на Броске Атаки цель временно начинает Пылать. Пока она Пылает, она должна отметить 1 Рану во время своей активации.'
    );
    expect(
      ru.html.endsWith(
        '<br><br><i>Комплект: Уголёк, Искра</i><br><b><i>Пылающие близнецы:</i></b> При критическом успехе на Броске Атаки цель временно начинает <i>Пылать</i>. Пока она <i>Пылает</i>, она должна отметить 1 Рану во время своей активации.'
      )
    ).toBe(true);
    const en = share(rec('dve19'), index, 'en');
    expect(en.text).toBe(
      'Ember\n' +
        'Primary weapon · Tier 3 · Magic · Agility · Melee · d8+5 mag · One-Handed\n' +
        'Second set: Agility · Very Close · d12+5 mag\n\n' +
        "Fan the Flames: Spend 2 Hope to change Ember's statistics until the end of the scene. Agility, Very Close, d12+5.\n\n" +
        'Set: Ember, Spark\n' +
        'Blazing Twins: When you critically succeed on an attack roll, set the target temporarily Ablaze. While Ablaze, they must mark 1 HP when spotlighted.'
    );
    expect(
      en.html.endsWith(
        '<br><br><i>Set: Ember, Spark</i><br><b><i>Blazing Twins:</i></b> When you critically succeed on an attack roll, set the target temporarily <i>Ablaze</i>. While <i>Ablaze</i>, they must mark 1 HP when spotlighted.'
      )
    ).toBe(true);
  });

  it('writes no body line for a set with no bonus', () => {
    const member = (id: string): Record_ => ({
      id,
      src: 'core',
      kind: 'item',
      en: id,
      ende: 'Text.',
      ru: id,
      rud: 'Текст.',
      set: 'pair'
    });
    const small = buildIndex({ items: { core_item: [member('a'), member('b')] } });
    const out = share(member('a'), small, 'ru');
    expect(out.text.endsWith('\n\nКомплект: a, b')).toBe(true);
    expect(out.html.endsWith('<br><br><i>Комплект: a, b</i>')).toBe(true);
  });

  it("carries only what the next rung of a chain adds, and no 'made from'", () => {
    for (const lang of LANGS) {
      const t = dict(lang);
      for (const [id, next] of [
        ['dve24', 'dve25'],
        ['dve25', 'dve26']
      ] as const) {
        const own = new Set((lang === 'ru' ? rec(id).rud : rec(id).ende).split('\n'));
        const added = (lang === 'ru' ? rec(next).rud : rec(next).ende)
          .split('\n')
          .filter((line) => !own.has(line));
        expect(added, `${id} ${lang}`).toHaveLength(1);
        const blocks = shareBlocks(rec(id), index, lang);
        const into = blocks.find((b) => b.head.startsWith(t.craftInto));
        expect(into?.body, `${id} ${lang}`).toBe(added[0]);
        expect(
          blocks.some((b) => b.head.startsWith(t.craftFrom)),
          `${id} ${lang}`
        ).toBe(false);
      }
    }
  });

  it('says nothing about a set for a record outside one', () => {
    const lone = index.searchable.find((r) => !r.set);
    expect(lone).toBeDefined();
    if (!lone) return;
    expect(shareBlocks(lone, index, 'ru').some((b) => b.head.startsWith('Комплект'))).toBe(
      false
    );
  });

  it('appends what the caller adds after what it derived', () => {
    /* This is the seam the list note arrives through: the note belongs to a
       list, and this module does not know what a list is. */
    const note = { head: 'Заметка', body: 'спрятано под половицей' };
    const any = index.searchable[0];
    expect(any).toBeDefined();
    if (!any) return;
    const { text } = share(any, index, 'ru', { extra: [note] });
    expect(text.endsWith(`\n\n${note.head}\n${note.body}`)).toBe(true);
  });
});

describe('a ticked selection, off selAsText/selAsHtml in app.js', () => {
  it('joins several records with no OR between them', () => {
    const [a, b] = index.searchable;
    expect(a).toBeDefined();
    expect(b).toBeDefined();
    if (!a || !b) return;
    const { text, html } = shareSelection([a, b], index, 'ru');
    expect(text).toBe([share(a, index, 'ru').text, share(b, index, 'ru').text].join('\n\n'));
    expect(html).toBe(
      [share(a, index, 'ru').html, share(b, index, 'ru').html].join('<br><br>')
    );
    /* shareRoll's own separator, ruled out rather than assumed absent. */
    expect(text).not.toContain('—');
    expect(html).not.toContain('—');
  });

  it('repeats a craft target shared by two selected records, rather than skipping it', () => {
    /* No `skip` set, unlike shareRoll: a selection is a set of things somebody
       is actually taking, not alternatives, so a target the two share is
       written out under each rather than once for the pair. */
    const target = index.searchable[0];
    expect(target).toBeDefined();
    if (!target) return;
    const a: Record_ = {
      id: 'x1',
      src: 'core',
      kind: 'item',
      en: 'A',
      ende: '',
      ru: 'А',
      rud: '',
      craft: [target.id]
    };
    const b: Record_ = {
      id: 'x2',
      src: 'core',
      kind: 'item',
      en: 'B',
      ende: '',
      ru: 'Б',
      rud: '',
      craft: [target.id]
    };
    const marker = `${dict('ru').craftInto}: ${target.ru}`;
    const { text } = shareSelection([a, b], index, 'ru');
    const occurrences = text.split(marker).length - 1;
    expect(occurrences).toBe(2);
  });

  it("carries one block per target, in the list's order", () => {
    const [first, second] = index.searchable.filter((r) => r.kind === 'item');
    expect(first && second).toBeTruthy();
    if (!first || !second) return;
    const a: Record_ = {
      id: 'x1',
      src: 'core',
      kind: 'item',
      en: 'A',
      ende: '',
      ru: 'А',
      rud: '',
      craft: [second.id, first.id]
    };
    const t = dict('ru');
    const heads = shareBlocks(a, index, 'ru')
      .map((b) => b.head)
      .filter((h) => h.startsWith(t.craftInto));
    expect(heads).toEqual([`${t.craftInto}: ${second.ru}`, `${t.craftInto}: ${first.ru}`]);
    expect(shareBlocks(a, index, 'ru', new Set([second.id])).map((b) => b.head)).toEqual([
      `${t.craftInto}: ${first.ru}`
    ]);
  });
});

describe('a list selection, with its taken counts and total', () => {
  const t = dict('ru');
  const meta: Record<string, { qty?: number; gold?: number }> = {
    ci1: { qty: 5, gold: 50 },
    ci2: { qty: 3 }
  };
  const priced = (taken: Record<string, number>, over: Partial<typeof t> = {}) => ({
    metaOf: (id: string) => meta[id] ?? {},
    takenOf: (id: string) => taken[id] ?? 1,
    mode: 'bag' as const,
    t: { ...t, ...over }
  });

  it('carries the taken count and unit price after each name and ends with the total', () => {
    const a = rec('ci1');
    const b = rec('ci2');
    const { text, html } = shareSelection([a, b], index, 'ru', priced({ ci1: 2, ci2: 3 }));
    const pa = share(a, index, 'ru', { suffix: ' ×2 - 5 горстей за штуку' });
    const pb = share(b, index, 'ru', { suffix: ' ×3' });
    expect(text).toBe([pa.text, pb.text, 'Итого: 1 мешок (без цены: 1)'].join('\n\n'));
    expect(html).toBe(
      [pa.html, pb.html, '<b>Итого: 1 мешок (без цены: 1)</b>'].join('<br><br>')
    );
  });

  it('escapes the total line in the rich flavor', () => {
    const { html } = shareSelection(
      [rec('ci1')],
      index,
      'ru',
      priced({ ci1: 2 }, { total: 'A & B' })
    );
    expect(html.endsWith('<br><br><b>A &amp; B: 1 мешок</b>')).toBe(true);
  });

  it('marks the unit price "по" only for a taken count over 1', () => {
    const a = rec('ci1');
    const { text } = shareSelection([a], index, 'ru', priced({ ci1: 1 }));
    expect(text.startsWith(share(a, index, 'ru', { suffix: ' - 5 горстей' }).text)).toBe(true);
  });

  it('writes no total line when no taken entry has a price', () => {
    const b = rec('ci2');
    const { text } = shareSelection([b], index, 'ru', priced({ ci2: 2 }));
    expect(text).toBe(share(b, index, 'ru', { suffix: ' ×2' }).text);
  });
});

describe('entryNoteBlock, the one contextNote block (`git show 23c00a6^:app.js`)', () => {
  it('is a single block off the players’ note, never the GM one', () => {
    const t = dict('ru');
    expect(entryNoteBlock({ note: 'Светится в темноте', hnote: 'Проклят' }, t)).toEqual([
      { head: t.noteHead, body: 'Светится в темноте', md: true }
    ]);
  });

  it('copies a formatted note without markers in the text and with bold in the html', () => {
    const t = dict('ru');
    const extra = entryNoteBlock({ note: '**x** в *темноте*\n- вход' }, t);
    const { text, html } = share(rec('ci1'), index, 'ru', { extra });
    expect(text.endsWith(`\n\n${t.noteHead}\nx в темноте\n- вход`)).toBe(true);
    expect(html).toContain('<b>x</b> в <i>темноте</i><br>• вход');
    expect(text).not.toContain('**');
  });

  it('is empty when the entry carries no players’ note', () => {
    expect(entryNoteBlock({}, dict('ru'))).toEqual([]);
    expect(entryNoteBlock({ hnote: 'Только для мастера' }, dict('ru'))).toEqual([]);
  });
});

describe('qtySuffix, the count after a name in copied text and on a print card', () => {
  it('is empty for no count, zero or one', () => {
    expect(qtySuffix(undefined)).toBe('');
    expect(qtySuffix(0)).toBe('');
    expect(qtySuffix(1)).toBe('');
  });

  it('is a space, the multiplication sign and the count over 1', () => {
    expect(qtySuffix(3)).toBe(' ×3');
  });
});

describe('a second stat set', () => {
  it('stands under the stat line in the copied text and html, in both languages', () => {
    for (const [lang, label] of [
      ['ru', 'Второй набор: '],
      ['en', 'Second set: ']
    ] as const) {
      const { text, html } = share(rec('q73'), index, lang);
      expect(text.split('\n')[2]).toContain(label);
      expect(html).toContain('<br>' + label);
    }
  });

  it('adds nothing to a record without one', () => {
    expect(share(rec('ci1'), index, 'en').text).not.toContain('Second set');
  });
});

describe('shareList, off listAsText/listAsHtml of the live app', () => {
  const list = (): ListShape => ({
    name: 'Клад дракона',
    ids: ['ci1', 'ci2'],
    note: 'Лавка закрыта до утра',
    hnote: 'Только для мастера - не для игроков',
    meta: { ci2: { qty: 2, gold: 750, note: 'Светится в темноте', hnote: 'Проклят' } }
  });

  it('writes the name, the list’s own players’ note, then every entry with its suffix', () => {
    const t = dict('ru');
    const l = list();
    const { text, html } = shareList(l, index, 'ru', t);

    const ci1 = rec('ci1');
    const ci2 = rec('ci2');
    const a = share(ci1, index, 'ru', { skip: new Set(l.ids) });
    const b = share(ci2, index, 'ru', {
      skip: new Set(l.ids),
      suffix: ' ×2 - 7 мешков 5 горстей за штуку',
      extra: [{ head: t.noteHead, body: 'Светится в темноте', md: true }]
    });

    expect(text).toBe(
      [`${l.name}\n\n${t.noteHead}\n${l.note ?? ''}`, a.text, b.text].join('\n\n')
    );
    expect(html).toBe(
      [`<b>${l.name}</b><br><br><i>${t.noteHead}</i><br>${l.note ?? ''}`, a.html, b.html].join(
        '<br><br>'
      )
    );
    /* The GM's own note never leaves the list. */
    expect(text).not.toContain(l.hnote);
    expect(html).not.toContain(l.hnote);
  });

  it('copies the list note without markers in the text and with bold in the html', () => {
    const t = dict('ru');
    const l: ListShape = { name: 'X', ids: [], note: '**x** закрыта\n- вход со двора' };
    const { text, html } = shareList(l, index, 'ru', t);
    expect(text).toBe(`X\n\n${t.noteHead}\nx закрыта\n- вход со двора`);
    expect(html).toBe(
      `<b>X</b><br><br><i>${t.noteHead}</i><br><b>x</b> закрыта<br>• вход со двора`
    );
  });

  it('has no note preamble and no suffix on a plain, unnoted list', () => {
    const t = dict('ru');
    const plain: ListShape = { name: 'Пустой', ids: ['ci1'] };
    const { text } = shareList(plain, index, 'ru', t);
    expect(text).toBe(
      [plain.name, share(rec('ci1'), index, 'ru', { skip: new Set(['ci1']) }).text].join('\n\n')
    );
  });

  it('reads a priced entry in coins when the list is set to coin mode', () => {
    const t = dict('ru');
    const l: ListShape = { ...list(), money: 'coin' };
    const { text } = shareList(l, index, 'ru', t);
    expect(text).toContain('750 зол.');
  });

  it('writes the English unit price with "each" after a count over 1', () => {
    const { text } = shareList(list(), index, 'en', dict('en'));
    expect(text).toContain(' ×2 - 7 bags 5 handfuls each');
  });

  it('drops an id the data does not know, silently', () => {
    const t = dict('ru');
    const l: ListShape = { name: 'X', ids: ['ci1', 'nonexistent'] };
    const { text } = shareList(l, index, 'ru', t);
    expect(text).toBe(
      [l.name, share(rec('ci1'), index, 'ru', { skip: new Set(l.ids) }).text].join('\n\n')
    );
  });

  it('leaves a GM-only entry out of the text and the HTML, as it leaves out the GM notes', () => {
    const t = dict('ru');
    const l: ListShape = { ...list(), meta: { ci2: { qty: 2, gmOnly: true } } };
    const { text, html } = shareList(l, index, 'ru', t);
    const shown = share(rec('ci1'), index, 'ru', { skip: new Set(['ci1']) });
    expect(text).toBe([`${l.name}\n\n${t.noteHead}\n${l.note ?? ''}`, shown.text].join('\n\n'));
    expect(text).not.toContain(rec('ci2').ru);
    expect(html).not.toContain(rec('ci2').ru);
  });

  it('keeps the upgrade line of a shown entry whose upgrade is a GM-only entry', () => {
    const t = dict('ru');
    const from = index.searchable.find((r) => r.craft?.some((id) => index.byId.has(id)));
    const into = from?.craft?.find((id) => index.byId.has(id));
    expect(into).toBeDefined();
    if (!from || !into) return;
    const head = shareBlocks(from, index, 'ru').find((b) =>
      b.head.includes(rec(into).ru)
    )?.head;
    expect(head).toBeDefined();
    if (!head) return;
    const both: ListShape = { name: 'X', ids: [from.id, into] };
    expect(shareList(both, index, 'ru', t).text).not.toContain(head);
    const hidden: ListShape = { ...both, meta: { [into]: { gmOnly: true } } };
    const { text } = shareList(hidden, index, 'ru', t);
    expect(text).toBe(
      [hidden.name, share(from, index, 'ru', { skip: new Set([from.id]) }).text].join('\n\n')
    );
    expect(text).toContain(head);
  });

  it('writes a list with no GM-only entry as before', () => {
    const t = dict('ru');
    const l: ListShape = { name: 'X', ids: ['ci1', 'ci2'], meta: { ci1: { qty: 2 } } };
    const skip = new Set(l.ids);
    expect(shareList(l, index, 'ru', t).text).toBe(
      [
        l.name,
        share(rec('ci1'), index, 'ru', { skip, suffix: ' ×2' }).text,
        share(rec('ci2'), index, 'ru', { skip }).text
      ].join('\n\n')
    );
  });
});

describe('homebrew records in copied text', () => {
  const hb = (id: string, over: Partial<HomebrewRecord>): HomebrewRecord => ({
    id,
    src: 'homebrew',
    kind: 'item',
    en: id,
    ende: '',
    ru: id,
    rud: '',
    ...over
  });

  it('drops an upgrade line its own plain line already says, and keeps a table whole', () => {
    const target = rec('dve25');
    const labelled = target.ende.split('\n').find((l) => l.startsWith('*')) ?? '';
    expect(labelled).toMatch(/^\*\*\*[^*]+:\*\*\* /);
    const own = hb('hb_plainaaaaaaaaaaa', { ende: markupText(labelled), craft: ['dve25'] });
    const ix = withRecords(index, [own], []);
    const body = shareBlocks(ix.byId.get(own.id) ?? own, ix, 'en')[0]?.body ?? '';
    expect(body.split('\n')).not.toContain(labelled);

    const table = '| A | B |\n|---|---|\n| 1 | 2 |';
    const into = hb('hb_tableintoaaaaaaa', { ende: '| X | Y |\n|---|---|\n| 3 | 4 |' });
    const from = hb('hb_tablefromaaaaaaa', { ende: table, craft: [into.id] });
    const ix2 = withRecords(index, [from, into], []);
    expect(shareBlocks(ix2.byId.get(from.id) ?? from, ix2, 'en')[0]?.body).toBe(
      '| X | Y |\n|---|---|\n| 3 | 4 |'
    );
  });

  it('writes one upgrade block per homebrew target, catalog first and homebrew by name, each with (HB)', () => {
    const own = [
      hb('hb_baaaaaaaaaaaaaaa', { ru: 'Яшмовый вирд', en: 'Ash Wyrd', craft_from: ['dve24'] }),
      hb('hb_aaaaaaaaaaaaaaaa', { ru: 'Альфа', en: 'Zulu Wyrd', craft_from: ['dve24'] })
    ];
    const ix = withRecords(index, own, []);
    expect(shareBlocks(rec('dve24'), ix, 'ru').map((b) => b.head)).toEqual([
      `Улучшается до: ${rec('dve25').ru}`,
      'Улучшается до: Альфа (HB)',
      'Улучшается до: Яшмовый вирд (HB)'
    ]);
    expect(shareBlocks(rec('dve24'), ix, 'en').map((b) => b.head)).toEqual([
      `Upgrades to: ${rec('dve25').en}`,
      'Upgrades to: Ash Wyrd (HB)',
      'Upgrades to: Zulu Wyrd (HB)'
    ]);
  });

  it('folds the homebrew upgrade blocks past the third into one «и ещё N» line', () => {
    const own = Array.from({ length: 15 }, (_, i) => {
      const n = String(i + 10);
      return hb(`hb_fold${n}aaaaaaaaaa`, {
        ru: `Мешок ${n}`,
        en: `Sack ${n}`,
        rud: `Строка ${n}.`,
        ende: `Line ${n}.`,
        craft_from: ['ci1']
      });
    });
    const ix = withRecords(index, own, []);
    expect(shareBlocks(rec('ci1'), ix, 'ru')).toEqual([
      { head: 'Улучшается до: Мешок 10 (HB)', body: 'Строка 10.', md: true },
      { head: 'Улучшается до: Мешок 11 (HB)', body: 'Строка 11.', md: true },
      { head: 'Улучшается до: Мешок 12 (HB)', body: 'Строка 12.', md: true },
      { head: 'Улучшается до: и ещё 12', body: '' }
    ]);
    expect(shareBlocks(rec('ci1'), ix, 'en').map((b) => b.head)).toEqual([
      'Upgrades to: Sack 10 (HB)',
      'Upgrades to: Sack 11 (HB)',
      'Upgrades to: Sack 12 (HB)',
      'Upgrades to: and 12 more'
    ]);
    expect(share(rec('ci1'), ix, 'en').text).toMatch(/Upgrades to: and 12 more$/);
  });

  it("writes a frozen copy's set bonus under «Комплект» when no other member is the reader's", () => {
    const copy = hb('hb_copyaaaaaaaaaaaa', {
      set: 'hb_ownsetaaaaaaaaaa',
      cards: {
        sets: {
          hb_ownsetaaaaaaaaaa: { ru: 'Свой', en: 'Own', rud: 'Бонус.', ende: 'A bonus.' }
        }
      }
    });
    expect(shareBlocks(copy, index, 'ru')).toEqual([
      { head: 'Комплект', lead: 'Свой', body: 'Бонус.', md: true }
    ]);
    expect(share(copy, index, 'en').text).toMatch(/\nOwn: A bonus\.$/);
  });

  it("writes the account's own set on a book item, folded past the third member, and its own rule card", () => {
    const ids = ['q1', 'q2', 'q23', 'q35', 'ci1'];
    const ix = withRecords(
      index,
      [],
      [],
      [
        {
          key: 'hb_aldersetaaaaaaaa',
          kind: 'set',
          ru: 'Комплект Ольхи',
          rud: 'Бонус.',
          items: ids
        },
        {
          key: 'hb_alderrulecardaaa',
          kind: 'ref',
          ru: 'Клеймо',
          rusub: 'Свойство',
          rud: 'Перебросьте.',
          items: ['q1']
        }
      ]
    );
    const blocks = shareBlocks(rec('q1'), ix, 'ru');
    expect(blocks).toContainEqual({
      head: 'Клеймо · Свойство',
      body: 'Перебросьте.',
      md: true
    });
    const set = blocks.at(-1);
    expect(set).toMatchObject({ lead: 'Комплект Ольхи', body: 'Бонус.' });
    expect(set?.head).toMatch(new RegExp('^Комплект: ' + rec('q1').ru + ', .* и ещё 1$'));
    expect(shareBlocks(rec('q1'), index, 'ru').some((b) => b.head.startsWith('Комплект'))).toBe(
      false
    );
  });

  it("reads a frozen copy's rule card from the card it carries", () => {
    const card = {
      ru: 'Клеймо',
      en: 'Brand',
      rusub: 'Свойство',
      ensub: 'Feature',
      rud: 'Перебросьте кость.',
      ende: 'Reroll a die.',
      url: ''
    };
    const copy = hb('hb_copyaaaaaaaaaaaa', {
      refs: ['hb_cardaaaaaaaaaaaa'],
      cards: { refs: { hb_cardaaaaaaaaaaaa: card } }
    });
    expect(shareBlocks(copy, index, 'ru')).toEqual([
      { head: 'Клеймо · Свойство', body: 'Перебросьте кость.', md: true }
    ]);
  });
});
