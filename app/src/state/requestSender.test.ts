/* The reader's purchase request: each answer's toast, the sent mark a success
 * leaves on its lines, the request id kept for a replay after `network` only,
 * flow b's question and remembered answer, the sent line under the bar's actions,
 * and the owner's decision heard for this page load's own requests.
 * docs/specs/FEATURES.md, "Purchase requests: the send". */

import { describe, expect, it, vi } from 'vitest';
import { dict, type Msg } from '../lib/dict.js';
import type { NotifyGm } from '../lib/prefs.js';
import { fakeCloud } from '../ports/fake-cloud.js';
import { SEED } from '../ports/fake-cloud-seed.js';
import type { RequestRepository, RequestSent } from '../ports/index.js';
import type { HomebrewRecord } from '../lib/homebrew.js';
import { RequestSender, sentSummary, type TakenSource } from './requestSender.svelte.js';

const ONE = [{ item: 'ci1', qty: 1 }];
const t = dict('ru');
const ADDED: Msg = () => 'Добавлено';

function sender(answers: RequestSent[] = [], notify: NotifyGm = 'ask', canAdd = false) {
  const offered: TakenSource[] = [];
  const records: Record<string, HomebrewRecord> = {};
  const said: [string, boolean | undefined][] = [];
  let n = 0;
  const send = vi.fn<RequestRepository['send']>(() =>
    Promise.resolve(answers.shift() ?? { ok: true })
  );
  const repo: RequestRepository = {
    list: () => Promise.resolve({ ok: false }),
    lines: () => Promise.resolve({ ok: false }),
    send,
    apply: () => Promise.resolve({ ok: false, error: 'network' }),
    decline: () => Promise.resolve({ ok: false, error: 'network' }),
    notices: () => Promise.resolve({ ok: false as const }),
    hideNotices: () => Promise.resolve({ ok: true as const }),
    markRead: () => Promise.resolve({ ok: false, error: 'network' })
  };
  const hooks = {
    newId: () => 'id-' + String(++n),
    say: (msg: Msg, error?: boolean) => {
      said.push([msg(t, 'ru'), error]);
    },
    reread: vi.fn(),
    notifyGm: () => notify,
    setNotifyGm: vi.fn((v: NotifyGm) => {
      notify = v;
    }),
    canAdd: () => canAdd,
    offer: (source: TakenSource) => {
      offered.push(source);
    },
    recordOf: (key: string) => records[key]
  };
  const s = new RequestSender(repo, hooks);
  const ids = (): unknown[] => send.mock.calls.map((c) => c[0]);
  return { s, repo: { send }, hooks, said, ids, offered, records };
}

describe('RequestSender.send', () => {
  it('keeps the selection, says the request was sent and marks the lines sent', async () => {
    const { s, repo, said } = sender();
    const two = [
      { item: 'ci1', qty: 1 },
      { item: 'cc1', qty: 3 }
    ];
    expect(s.isSent('tok', two)).toBe(false);
    await s.send('tok', two);
    expect(repo.send).toHaveBeenCalledWith('id-1', 'tok', two);
    expect(said).toEqual([['Запрос отправлен владельцу списка.', undefined]]);
    expect(s.isSent('tok', [...two].reverse())).toBe(true);
    expect(s.isSent('other', two)).toBe(false);
    expect(
      s.isSent('tok', [
        { item: 'ci1', qty: 1 },
        { item: 'cc1', qty: 2 }
      ])
    ).toBe(false);
    s.dismiss();
    expect(s.isSent('tok', two)).toBe(false);
  });

  it('sends nothing for lines already sent, and asks nothing after an add of them', async () => {
    const { s, repo, said } = sender();
    await s.send('tok', ONE);
    await s.send('tok', ONE);
    s.afterAdd('tok', ONE, ADDED);
    expect(s.asking).toBeNull();
    expect(repo.send).toHaveBeenCalledOnce();
    expect(said).toHaveLength(1);
    s.afterAdd('tok', [{ item: 'ci1', qty: 2 }], ADDED);
    expect(s.asking).not.toBeNull();
  });

  it.each([
    [
      { ok: false, error: 'limit', key: 'request_rate', value: 5 },
      'Слишком много запросов по этой ссылке: подождите минуту.'
    ],
    [
      { ok: false, error: 'limit', key: 'pending_requests_per_list', value: 10 },
      'У владельца уже 10 запросов без ответа. Попробуйте позже.'
    ],
    [
      { ok: false, error: 'limit', key: 'pending_requests_per_list', value: null },
      t.limitOther.replace('%n', '?')
    ],
    [
      { ok: false, error: 'limit', key: 'request_lines', value: null },
      t.limitOther.replace('%n', '?')
    ],
    [
      { ok: false, error: 'network' },
      'Не получилось отправить. Проверьте соединение и попробуйте ещё раз.'
    ],
    [{ ok: false, error: 'refused' }, 'Сервер не принял запрос.']
  ] as [RequestSent, string][])(
    'says an error for %j and keeps the selection',
    async (answer, text) => {
      const { s, hooks, said } = sender([answer]);
      await s.send('tok', ONE);
      expect(said).toEqual([[text, true]]);
      expect(s.isSent('tok', ONE)).toBe(false);
      expect(hooks.reread).not.toHaveBeenCalled();
    }
  );

  it('names the request-lines limit and the ticked count, never the address, in both languages', async () => {
    const lines = Array.from({ length: 101 }, (_, i) => ({ item: 'q' + String(i), qty: 1 }));
    const refusal: RequestSent = {
      ok: false,
      error: 'limit',
      key: 'request_lines',
      value: 100
    };
    const { s, said } = sender([refusal, refusal]);
    await s.send('tok', lines);
    expect(said).toEqual([
      [
        'В запросе может быть не больше 100 позиций, а отмечено 101. Снимите лишние отметки и отправьте ещё раз.',
        true
      ]
    ]);
    const en = dict('en');
    const msg = vi.fn<(m: Msg) => void>();
    const s2 = new RequestSender(
      {
        list: () => Promise.resolve({ ok: false }),
        lines: () => Promise.resolve({ ok: false }),
        send: () => Promise.resolve(refusal),
        apply: () => Promise.resolve({ ok: false, error: 'network' }),
        decline: () => Promise.resolve({ ok: false, error: 'network' }),
        notices: () => Promise.resolve({ ok: false as const }),
        hideNotices: () => Promise.resolve({ ok: true as const }),
        markRead: () => Promise.resolve({ ok: false, error: 'network' })
      },
      {
        newId: () => 'x',
        say: msg,
        reread: vi.fn(),
        notifyGm: () => 'ask',
        setNotifyGm: vi.fn(),
        canAdd: () => false,
        offer: () => undefined,
        recordOf: () => undefined
      }
    );
    await s2.send('tok', lines);
    const said2 = msg.mock.calls[0]?.[0];
    expect(said2?.(en, 'en')).toBe(
      'A request can hold at most 100 items, and 101 are ticked. Untick some and send again.'
    );
    expect(said2?.(en, 'en')).not.toContain('@');
  });

  it('reads the link again for a stale list, with a toast, and for a gone one, without', async () => {
    const { s, hooks, said } = sender([
      { ok: false, error: 'stale' },
      { ok: false, error: 'gone' }
    ]);
    await s.send('tok', ONE);
    await s.send('tok', ONE);
    expect(said).toEqual([['Список изменился. Проверьте выбор и отправьте снова.', true]]);
    expect(hooks.reread).toHaveBeenCalledTimes(2);
  });

  it('sends the same id after network, and a new one after success, a refusal or a changed selection', async () => {
    const { s, ids } = sender([
      { ok: false, error: 'network' },
      { ok: true },
      { ok: false, error: 'network' },
      { ok: false, error: 'refused' }
    ]);
    await s.send('tok', ONE);
    await s.send('tok', ONE);
    await s.send('tok', [{ item: 'ci1', qty: 2 }]);
    await s.send('tok', [{ item: 'ci1', qty: 3 }]);
    await s.send('tok', [{ item: 'ci1', qty: 3 }]);
    expect(ids()).toEqual(['id-1', 'id-1', 'id-2', 'id-3', 'id-4']);
  });

  it('keeps the id for the same lines in another order', async () => {
    const { s, ids } = sender([{ ok: false, error: 'network' }]);
    const two = [
      { item: 'ci1', qty: 1 },
      { item: 'cc1', qty: 3 }
    ];
    await s.send('tok', two);
    await s.send('tok', [...two].reverse());
    expect(ids()).toEqual(['id-1', 'id-1']);
  });

  it('sends nothing for a second press while the first runs, or for no lines', async () => {
    const { s, repo } = sender();
    const first = s.send('tok', ONE);
    expect(s.sending).toBe(true);
    await s.send('tok', ONE);
    await first;
    expect(s.sending).toBe(false);
    await s.send('tok', []);
    expect(repo.send).toHaveBeenCalledOnce();
  });

  it('keeps the selection after a flow b send and joins the add toast', async () => {
    const { s, said } = sender();
    await s.send('tok', ONE, () => 'Добавлено в «Список второго ГМа»');
    expect(s.isSent('tok', ONE)).toBe(true);
    expect(said).toEqual([
      ['Добавлено в «Список второго ГМа». Владелец получил запрос.', undefined]
    ]);
  });
});

describe('RequestSender flow b', () => {
  it('does nothing on never, sends on always, and asks on ask', async () => {
    const never = sender([], 'never');
    never.s.afterAdd('tok', ONE, ADDED);
    expect(never.repo.send).not.toHaveBeenCalled();
    expect(never.s.asking).toBeNull();

    const always = sender([], 'always');
    always.s.afterAdd('tok', ONE, ADDED);
    await vi.waitFor(() => {
      expect(always.said).toEqual([['Добавлено. Владелец получил запрос.', undefined]]);
    });
    expect(always.s.asking).toBeNull();

    const ask = sender([], 'ask');
    ask.s.afterAdd('tok', ONE, ADDED);
    expect(ask.s.asking).toEqual({ token: 'tok', lines: ONE, after: ADDED, carry: {} });
    expect(ask.repo.send).not.toHaveBeenCalled();
  });

  it('sends on «Сообщить» and remembers always, or remembers never and sends nothing', async () => {
    const yes = sender();
    yes.s.afterAdd('tok', ONE, ADDED);
    yes.s.answer(true, true);
    expect(yes.s.asking).toBeNull();
    expect(yes.hooks.setNotifyGm).toHaveBeenCalledWith('always');
    await vi.waitFor(() => {
      expect(yes.repo.send).toHaveBeenCalledWith('id-1', 'tok', ONE);
    });

    const no = sender();
    no.s.afterAdd('tok', ONE, ADDED);
    no.s.answer(false, true);
    expect(no.hooks.setNotifyGm).toHaveBeenCalledWith('never');
    no.s.answer(true, false);
    expect(no.repo.send).not.toHaveBeenCalled();
  });

  it('answers once without remembering, and drops the question on dismiss', () => {
    const { s, hooks, repo } = sender();
    s.afterAdd('tok', ONE, ADDED);
    s.answer(false, false);
    expect(hooks.setNotifyGm).not.toHaveBeenCalled();
    s.afterAdd('tok', ONE, ADDED);
    s.dismiss();
    expect(s.asking).toBeNull();
    expect(repo.send).not.toHaveBeenCalled();
  });
});

describe('RequestSender storage', () => {
  it('writes nothing to localStorage or sessionStorage, over the fake too', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const cloud = fakeCloud(SEED);
    const s = new RequestSender(cloud.requests, {
      newId: () => cloud.lists.newId(),
      say: () => undefined,
      reread: () => undefined,
      notifyGm: () => 'always',
      setNotifyGm: () => undefined,
      canAdd: () => false,
      offer: () => undefined,
      recordOf: () => undefined
    });
    await s.send('player-token-1', ONE);
    s.afterAdd('player-token-1', [{ item: 'cc1', qty: 1 }], ADDED);
    await vi.waitFor(async () => {
      const read = await cloud.shares.read('player-token-1');
      expect(read.ok).toBe(true);
    });
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });
});

describe('the sent line and the decision', () => {
  const TWO = [
    { item: 'ci1', qty: 1 },
    { item: 'cc1', qty: 3 }
  ];
  const lineOf = (s: RequestSender, lines = TWO): string | null =>
    s.lineFor('tok', lines)?.(t, 'ru') ?? null;

  it('draws what was sent and how long it waits while the sent mark holds', async () => {
    const { s } = sender();
    expect(lineOf(s)).toBeNull();
    await s.send('tok', TWO);
    expect(lineOf(s)).toBe(
      'Запрос (2 позиции · 4 шт.) ждёт ответа владельца до 30 дней; когда владелец его откроет - не больше часа. Если владелец его примет, взятое спишут из этого списка.'
    );
    expect(lineOf(s, [{ item: 'ci1', qty: 1 }])).toBeNull();
    expect(s.lineFor('tok', TWO)?.(dict('en'), 'en')).toBe(
      "The request (2 items · 4 pcs) waits up to 30 days for the owner's answer; once the owner opens it, no more than an hour. If the owner applies it, what you took comes off this list."
    );
    s.dismiss();
    expect(lineOf(s)).toBeNull();
  });

  it('names one line, and a hundred lines of 99 pieces and three hundred alike', () => {
    expect(sentSummary(ONE)(t, 'ru')).toBe('1 позиция');
    const many = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ item: 'i' + String(i), qty: 99 }));
    expect(sentSummary(many(100))(t, 'ru')).toBe('100 позиций · 9900 шт.');
    expect(sentSummary(many(300))(t, 'ru')).toBe('300 позиций · 29700 шт.');
  });

  it('toasts a decision of a request this page load sent, once, and takes the line', async () => {
    const { s, said } = sender();
    await s.send('tok', TWO);
    said.length = 0;
    s.decided({ id: 'id-1', status: 'declined', partial: false });
    expect(said).toEqual([['Владелец отклонил ваш запрос.', undefined]]);
    expect(lineOf(s)).toBe('Владелец отклонил запрос.');
    expect(s.isSent('tok', TWO)).toBe(true);
    s.decided({ id: 'id-1', status: 'declined', partial: false });
    expect(said).toHaveLength(1);
  });

  it('says nothing for an id it did not send', async () => {
    const { s, said } = sender();
    await s.send('tok', TWO);
    said.length = 0;
    s.decided({ id: 'someone-else', status: 'applied', partial: false });
    expect(said).toEqual([]);
    expect(lineOf(s)).toContain('ждёт ответа');
  });

  it('says the applied and the partial texts', async () => {
    const { s, said } = sender();
    await s.send('tok', TWO);
    await s.send('tok', ONE);
    said.length = 0;
    s.decided({ id: 'id-1', status: 'applied', partial: true });
    s.decided({ id: 'id-2', status: 'applied', partial: false });
    expect(said.map((x) => x[0])).toEqual([
      'Владелец принял ваш запрос частично: взял не всё.',
      'Владелец принял ваш запрос.'
    ]);
    expect(lineOf(s, ONE)).toBe('Владелец принял запрос.');
    expect(lineOf(s)).toBeNull();
  });

  it('draws the partial line while the sent mark holds the decided request', async () => {
    const { s } = sender();
    await s.send('tok', TWO);
    s.decided({ id: 'id-1', status: 'applied', partial: true });
    expect(lineOf(s)).toBe('Владелец принял запрос частично.');
  });

  it('toasts a decision after the ticks changed, and draws no line', async () => {
    const { s, said } = sender();
    await s.send('tok', TWO);
    said.length = 0;
    const changed = [{ item: 'ci1', qty: 1 }];
    expect(lineOf(s, changed)).toBeNull();
    s.decided({ id: 'id-1', status: 'declined', partial: false });
    expect(said).toHaveLength(1);
    expect(lineOf(s, changed)).toBeNull();
  });

  it('an apply followed by a tick change toasts once and leaves no line', async () => {
    const { s, said } = sender();
    await s.send('tok', TWO);
    said.length = 0;
    s.decided({ id: 'id-1', status: 'applied', partial: false });
    /* The revision re-read lowers the stock and clamps the taken count: the ticks change. */
    const clamped = [
      { item: 'ci1', qty: 1 },
      { item: 'cc1', qty: 2 }
    ];
    expect(lineOf(s, clamped)).toBeNull();
    expect(said).toHaveLength(1);
  });

  it('keeps the newest 20 sent ids', async () => {
    const { s, said } = sender();
    for (let i = 0; i < 21; i++) await s.send('tok', [{ item: 'ci1', qty: i + 1 }]);
    said.length = 0;
    s.decided({ id: 'id-1', status: 'declined', partial: false });
    expect(said).toEqual([]);
    s.decided({ id: 'id-2', status: 'declined', partial: false });
    expect(said).toHaveLength(1);
  });

  it('a new send clears the decision', async () => {
    const { s } = sender();
    await s.send('tok', TWO);
    s.decided({ id: 'id-1', status: 'declined', partial: false });
    await s.send('tok', ONE);
    expect(lineOf(s, ONE)).toContain('ждёт ответа');
  });
});

describe('the add offer of an accepted request', () => {
  const FULL = { id: 'id-1', status: 'applied', partial: false } as const;
  const CARRY = { ci1: { qty: 1, gold: 30, note: 'Видно игрокам' } };

  it('offers the add on a full accept of a request sent by hand, and says nothing else', async () => {
    const { s, said, offered, records } = sender([], 'ask', true);
    records['hb_axeaaaaaaaaaaaaa'] = { id: 'hb_axeaaaaaaaaaaaaa' } as HomebrewRecord;
    const lines = [
      { item: 'ci1', qty: 1 },
      { item: 'hb_axeaaaaaaaaaaaaa', qty: 2 }
    ];
    await s.send('tok', lines, undefined, CARRY);
    said.length = 0;
    s.decided(FULL);
    expect(said).toEqual([]);
    expect(offered).toEqual([
      { lines, carry: CARRY, records: { hb_axeaaaaaaaaaaaaa: records['hb_axeaaaaaaaaaaaaa'] } }
    ]);
  });

  it('keeps the plain toast for a decline, a partial accept, a busy sheet and unready lists', async () => {
    const plain = async (
      decision: { id: string; status: 'applied' | 'declined'; partial: boolean },
      canAdd: boolean
    ): Promise<[string[], number]> => {
      const { s, said, offered } = sender([], 'ask', canAdd);
      await s.send('tok', ONE);
      said.length = 0;
      s.decided(decision);
      return [said.map((x) => x[0]), offered.length];
    };
    expect(await plain({ id: 'id-1', status: 'declined', partial: false }, true)).toEqual([
      ['Владелец отклонил ваш запрос.'],
      0
    ]);
    expect(await plain({ id: 'id-1', status: 'applied', partial: true }, true)).toEqual([
      ['Владелец принял ваш запрос частично: взял не всё.'],
      0
    ]);
    expect(await plain(FULL, false)).toEqual([['Владелец принял ваш запрос.'], 0]);
  });

  it('offers nothing for an owner flow a request, whether the add came before or after the send', async () => {
    const after = sender([], 'always', true);
    after.s.afterAdd('tok', ONE, ADDED);
    await vi.waitFor(() => {
      expect(after.s.isSent('tok', ONE)).toBe(true);
    });
    after.said.length = 0;
    after.s.decided(FULL);
    expect(after.offered).toEqual([]);
    expect(after.said).toEqual([['Владелец принял ваш запрос.', undefined]]);

    const before = sender([], 'ask', true);
    before.s.afterAdd('tok', ONE, ADDED);
    before.s.answer(false, false);
    await before.s.send('tok', ONE);
    before.s.decided(FULL);
    expect(before.offered).toEqual([]);
  });

  it('offers nothing after a by-hand send whose lines an add then took into a list', async () => {
    const { s, offered, said } = sender([], 'never', true);
    await s.send('tok', ONE);
    s.afterAdd('tok', ONE, ADDED);
    said.length = 0;
    s.decided(FULL);
    expect(offered).toEqual([]);
    expect(said).toHaveLength(1);
  });

  it('offers for each of two by-hand requests, and forgets the oldest past 20 sends', async () => {
    const { s, offered } = sender([], 'ask', true);
    for (let i = 0; i < 21; i++) await s.send('tok', [{ item: 'ci1', qty: i + 1 }]);
    s.decided({ id: 'id-1', status: 'applied', partial: false });
    expect(offered).toEqual([]);
    s.decided({ id: 'id-2', status: 'applied', partial: false });
    expect(offered).toHaveLength(1);
  });
});
