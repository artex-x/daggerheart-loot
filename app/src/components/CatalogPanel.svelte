<script lang="ts">
  /* «Вся база»: N random records from the whole catalog (docs/specs/FEATURES.md, "Rolling",
     "Whole catalog"). The first screen holds the count and «Бросить»; «Настроить» holds the
     count by type, the tier, the source, the frames and the reader's own items. Everything
     is page memory: a visit starts with one random record. The pools and the draw are
     `catalogRoll.ts`'s. */
  import { tick, untrack } from 'svelte';
  import Button from './Button.svelte';
  import Chip from './Chip.svelte';
  import ChipRow from './ChipRow.svelte';
  import Empty from './Empty.svelte';
  import Field from './Field.svelte';
  import FoldButton from './FoldButton.svelte';
  import Icon from './Icon.svelte';
  import LoadState from './LoadState.svelte';
  import NumberField from './NumberField.svelte';
  import RollPage from './RollPage.svelte';
  import RollResult from './RollResult.svelte';
  import Seg from './Seg.svelte';
  import SignInPrompt from './SignInPrompt.svelte';
  import Switch from './Switch.svelte';
  import {
    DRAW_BOOKS,
    DRAW_CAP,
    DRAW_TIERS,
    DRAW_TYPES,
    catalogEntries,
    catalogPools,
    clampCount,
    drawAny,
    drawByType,
    ownEntries,
    rerollOne,
    type DrawTier,
    type DrawType
  } from '../lib/catalogRoll.js';
  import type { Dict } from '../lib/dict.js';
  import { CHIP_FOLD_AT, CHIP_FOLD_SHOWN, foldRows } from '../lib/folds.js';
  import { FRAME_ORDER, frameName, type FrameId } from '../lib/frames.js';
  import { EQ_TYPE, nameOf } from '../lib/i18n.js';
  import { srcName } from '../lib/label.js';
  import { plural } from '../lib/plural.js';
  import { shareSelection } from '../lib/share.js';
  import type { Record_ } from '../lib/types.js';
  import type { AppState } from '../state/app.svelte.js';

  interface Props {
    app: AppState;
  }

  const { app }: Props = $props();

  const t = $derived(app.t);
  const index = $derived(app.index);

  /* Page memory (docs/specs/STATE.md): nothing here is stored. */
  let mode = $state<'any' | 'type'>('any');
  let n = $state(1);
  let counts = $state<Record<DrawType, number>>({
    weapon: 1,
    secondary: 1,
    armor: 1,
    item: 1,
    consumable: 1
  });
  let tiers = $state<DrawTier[]>([]);
  let books = $state<string[]>([]);
  let frames = $state<FrameId[]>([]);
  let own = $state(false);
  let srcOpen = $state(false);
  let booksOpen = $state(false);
  let results = $state<string[]>([]);
  let rerolledName = $state<string | null>(null);
  let asking = $state(false);
  let drawn = false;

  const catalog = $derived(index ? catalogEntries(index) : []);
  const store = $derived(app.homebrew);
  const ownShown = $derived(
    !!app.user && store?.status === 'ready' && (index?.rows.get('homebrew')?.length ?? 0) > 0
  );
  const ownRows = $derived(ownShown ? ownEntries(index?.rows.get('homebrew') ?? []) : []);
  const pools = $derived(
    catalogPools(own && ownShown ? [...catalog, ...ownRows] : catalog, {
      tiers,
      books,
      frames
    })
  );
  const size = $derived(
    Object.fromEntries(DRAW_TYPES.map((k) => [k, pools.byType[k].length])) as Record<
      DrawType,
      number
    >
  );
  const total = $derived(DRAW_TYPES.reduce((s, k) => s + size[k], 0));
  const shownN = $derived(clampCount(n, total, 1));
  const shownCounts = $derived(
    Object.fromEntries(DRAW_TYPES.map((k) => [k, clampCount(counts[k], size[k])])) as Record<
      DrawType,
      number
    >
  );
  const drawTotal = $derived(
    mode === 'any' ? shownN : DRAW_TYPES.reduce((s, k) => s + shownCounts[k], 0)
  );

  /* A pool that a tier or source change empties sets its counter to 0. */
  $effect(() => {
    const nextN = shownN;
    const next = shownCounts;
    untrack(() => {
      if (n !== nextN && total > 0) n = nextN;
      for (const k of DRAW_TYPES) if (counts[k] !== next[k]) counts[k] = next[k];
    });
  });

  const shown = $derived(
    index
      ? results.flatMap((id) => {
          const it = index.byId.get(id);
          return it ? [it] : [];
        })
      : []
  );

  const typeOf = (it: Record_): DrawType =>
    it.eq ? it.eq.t : it.kind === 'consumable' ? 'consumable' : 'item';

  /* The types whose pool holds nothing past the records on screen. */
  const spent = $derived.by(() => {
    const taken = new Set(results.map((id) => pools.keyOf.get(id) ?? id));
    return new Set(DRAW_TYPES.filter((k) => pools.byType[k].every((u) => taken.has(u.key))));
  });

  function roll(): void {
    rerolledName = null;
    asking = false;
    results =
      mode === 'any'
        ? drawAny(pools, shownN, app.env.random)
        : drawByType(pools, shownCounts, app.env.random);
  }

  /* One random record on arrival, the table-side single roll; a sign-in return shows the
     draw it carried instead. */
  $effect(() => {
    if (!index || drawn) return;
    drawn = true;
    untrack(() => {
      results = drawAny(pools, 1, app.env.random);
    });
  });

  $effect(() => {
    const back = app.drawReturn;
    if (!back || !index) return;
    untrack(() => {
      results = back.filter((id) => index.byId.has(id));
      app.drawReturn = null;
    });
  });

  async function reroll(i: number, it: Record_): Promise<void> {
    const next = rerollOne(pools, typeOf(it), results, app.env.random);
    if (next === null) return;
    results = results.map((id) => (id === it.id ? next : id));
    const fresh = index?.byId.get(next);
    rerolledName = fresh ? nameOf(fresh, app.lang) : null;
    /* Rule 20: the pressed card is replaced; the focus goes to the new card's «Перебросить»,
       or to «В список» when its pool is spent and that button is disabled. */
    await tick();
    document
      .querySelector<HTMLElement>(`[data-draw="${String(i)}"] .resacts .btn:not(:disabled)`)
      ?.focus();
  }

  async function copyAll(): Promise<void> {
    if (!index) return;
    const { text, html } = shareSelection(shown, index, app.lang);
    const count = shown.length;
    await app.copied(
      () => app.env.clipboard.writeRich({ html, plain: text }),
      (t) => t.drawCopied.replace('%d', String(count))
    );
  }

  function allToList(): void {
    if (app.newListTarget === 'cloud') {
      app.openAddSheet({ kind: 'draw', ids: shown.map((it) => it.id) });
      return;
    }
    asking = true;
  }

  const setActions = $derived(
    shown.length > 1 && drawTotal > 0
      ? [
          ...(app.newListTarget === 'none'
            ? []
            : [
                {
                  icon: 'plus' as const,
                  label: t.drawAllToList,
                  run: allToList,
                  sheet: app.newListTarget === 'cloud',
                  disabled: app.newListTarget === 'wait'
                }
              ]),
          { icon: 'copy' as const, label: t.drawCopyAll, run: () => void copyAll() }
        ]
      : []
  );

  /* Each counted row of «Настроить»: one narrowed row shows its value, several their
     number. */
  const tierWord = (v: DrawTier): string =>
    v === 'A' ? t.voaArtifact : v === 'C' ? t.voaCursed : v;
  const tierLit = $derived.by(() => {
    if (!tiers.length) return '';
    const only = tiers.length === 1 ? tiers[0] : undefined;
    if (only === 'A' || only === 'C') return tierWord(only);
    const words = DRAW_TIERS.filter((v) => tiers.includes(v)).map(tierWord);
    return (tiers.length === 1 ? t.drawTier : t.drawTiers).replace('%s', words.join(', '));
  });
  const bookNames = $derived(
    DRAW_BOOKS.filter((b) => books.includes(b)).map((b) => srcName(b, app.lang))
  );
  /* Two or more book names would truncate the summary line at 360 px: a count stands for them. */
  const bookLabel = $derived(
    bookNames.length > 1
      ? plural(bookNames.length, t.drawBooksN, app.lang)
      : (bookNames[0] ?? '')
  );
  const frameNames = $derived(
    FRAME_ORDER.filter((f) => frames.includes(f)).map((f) => frameName(f, app.lang))
  );
  const lit = $derived.by(() => {
    const rows = [
      mode === 'type' ? t.drawByType : '',
      tierLit,
      bookLabel,
      frameNames.join(', '),
      own && ownShown ? t.ownSwitch : ''
    ].filter(Boolean);
    if (rows.length > 1) return t.setUpN.replace('%d', String(rows.length));
    return rows[0] ?? '';
  });

  const bookFold = $derived(
    foldRows(DRAW_BOOKS, booksOpen, CHIP_FOLD_AT, CHIP_FOLD_SHOWN, (b) => books.includes(b))
  );
  const allBooks = $derived(plural(DRAW_BOOKS.length, t.drawBooksN, app.lang));
  const srcSummary = $derived.by(() => {
    if (!books.length && !frames.length) return t.drawSrcAll.replace('%s', () => allBooks);
    const left = books.length ? bookLabel : allBooks;
    if (!frames.length) return left;
    /* Two or more frame names would truncate the summary line at 360 px: a count stands for them. */
    const right =
      frameNames.length > 1
        ? plural(frameNames.length, t.drawFramesN, app.lang)
        : (frameNames[0] ?? '');
    return t.drawSrcPlus.replace('%s', () => left).replace('%s', () => right);
  });

  /* The own items the tier and type choice admits. */
  const ownMatch = $derived(
    ownRows.filter(
      (e) =>
        (!tiers.length || e.tiers.some((v) => tiers.includes(v))) &&
        (mode === 'any' || shownCounts[e.type] > 0 || counts[e.type] > 0)
    ).length
  );

  const typeLabel = (k: DrawType, d: Dict): string =>
    k === 'item'
      ? d.fItems
      : k === 'consumable'
        ? d.fCons
        : EQ_TYPE[k][app.lang === 'ru' ? 0 : 1];
  const caption = (pool: number): string =>
    pool ? t.drawOf.replace('%d', String(pool)) : t.drawNone;

  function toggle<T>(list: readonly T[], v: T): T[] {
    return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  }

  /* A focused counter of «По типам» stays in view above the on-screen keyboard. */
  function keepInView(e: FocusEvent): void {
    const el = e.target;
    if (el instanceof HTMLInputElement && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'center' });
    }
  }

  const heading = $derived(
    drawTotal === 0
      ? t.drawHeadNone
      : t.drawHead.replace('%s', plural(shown.length, t.hbItemsN, app.lang))
  );
  const status = $derived(
    rerolledName === null ? undefined : t.rerolled.replace('%s', () => rerolledName ?? '')
  );
</script>

<RollPage
  {app}
  {index}
  sub=""
  help={null}
  rolled=""
  {heading}
  {status}
  {setActions}
  said={shown}
  {lit}
  empty={index ? undefined : t.noData}
>
  {#snippet controls()}
    <div class="ctl">
      {#if mode === 'any'}
        <div class="cnt">
          <NumberField
            value={shownN}
            min={Math.min(1, total)}
            max={Math.min(DRAW_CAP, total)}
            label={t.drawCount}
            stepDownLabel="{t.drawCount}: {t.stepDown}"
            stepUpLabel="{t.drawCount}: {t.stepUp}"
            onchange={(v: number) => {
              n = v;
            }}
          />
        </div>
      {/if}
      <Button variant="primary" disabled={drawTotal === 0} onclick={roll}
        ><Icon name="die" />{t.roll}</Button
      >
    </div>
  {/snippet}

  {#snippet settings()}
    <Field label={t.drawHow}>
      <Seg
        neutral
        label={t.drawHow}
        options={[
          { value: 'any', label: t.drawAny },
          { value: 'type', label: t.drawByType }
        ]}
        value={mode}
        onchange={(v: 'any' | 'type') => {
          mode = v;
        }}
      />
      {#if mode === 'any'}
        <p class="cap">{caption(total)}</p>
      {:else}
        <div class="types" onfocusin={keepInView}>
          {#each DRAW_TYPES as k (k)}
            {@const name = typeLabel(k, t)}
            <div class="type">
              <span class="tname">{name}<small>{caption(size[k])}</small></span>
              <NumberField
                value={shownCounts[k]}
                min={0}
                max={Math.min(DRAW_CAP, size[k])}
                label={name}
                stepDownLabel="{name}: {t.stepDown}"
                stepUpLabel="{name}: {t.stepUp}"
                onchange={(v: number) => {
                  counts[k] = v;
                }}
              />
            </div>
          {/each}
        </div>
      {/if}
    </Field>

    <div class="frow" role="group" aria-labelledby="cat-tier">
      <span class="lbl" id="cat-tier">{t.tier}</span>
      <ChipRow>
        <Chip
          label={t.allShort}
          neutral
          on={!tiers.length}
          onclick={() => {
            tiers = [];
          }}
        />
        {#each DRAW_TIERS as v (v)}
          <Chip
            label={tierWord(v)}
            on={tiers.includes(v)}
            onclick={() => {
              tiers = toggle(tiers, v);
            }}
          />
        {/each}
      </ChipRow>
    </div>

    <div class="fold">
      <Button
        variant="bare"
        size="sm"
        caret
        expanded={srcOpen}
        controls={srcOpen ? 'cat-src' : undefined}
        onclick={() => {
          srcOpen = !srcOpen;
        }}>{t.source}<span class="sum">{srcSummary}</span></Button
      >
      {#if srcOpen}
        <div id="cat-src">
          <div class="frow" role="group" aria-labelledby="cat-books">
            <span class="lbl" id="cat-books">{t.drawBooks}</span>
            <ChipRow>
              <Chip
                label={t.allShort}
                neutral
                on={!books.length}
                onclick={() => {
                  books = [];
                }}
              />
              {#each bookFold.rows as b (b)}
                <Chip
                  label={srcName(b, app.lang)}
                  on={books.includes(b)}
                  onclick={() => {
                    books = toggle(books, b);
                  }}
                />
              {/each}
              {#if DRAW_BOOKS.length > CHIP_FOLD_AT}
                <FoldButton
                  open={booksOpen}
                  more={t.andMore.replace('%n', String(bookFold.more))}
                  {t}
                  ontoggle={() => {
                    booksOpen = !booksOpen;
                  }}
                />
              {/if}
            </ChipRow>
          </div>
          <div class="frow" role="group" aria-labelledby="cat-frames">
            <span class="lbl" id="cat-frames">{t.subFrames}</span>
            <ChipRow>
              {#each FRAME_ORDER as f (f)}
                <Chip
                  label={frameName(f, app.lang)}
                  on={frames.includes(f)}
                  onclick={() => {
                    frames = toggle(frames, f);
                  }}
                />
              {/each}
            </ChipRow>
          </div>
        </div>
      {/if}
    </div>

    {#if app.user && store?.status === 'error'}
      <div class="own">
        <LoadState {t} failed text={t.hbLoadFailed} onretry={() => void store.load()} />
      </div>
    {:else if ownShown}
      <div class="own">
        <Switch
          label={`${t.ownSwitch} (${String(ownMatch)})`}
          on={own}
          onchange={(v: boolean) => {
            own = v;
          }}
        />
      </div>
    {/if}
  {/snippet}

  {#snippet results(openRecord, openSettings)}
    {#if asking && app.newListTarget === 'prompt'}
      <SignInPrompt
        {app}
        boxed
        lead={t.signInToCreateShort}
        after={{
          hash: '#/roll/catalog',
          action: { do: 'addDraw', ids: shown.map((it) => it.id) }
        }}
        oncancel={() => {
          asking = false;
        }}
      />
    {/if}
    {#if drawTotal === 0}
      <Empty title={t.drawEmpty}>
        <p class="esub">{t.drawEmptySub}</p>
        <Button size="sm" onclick={openSettings}>{t.drawChange}</Button>
      </Empty>
    {:else if index && shown.length}
      <div class="draw" class:faces={shown.length === 1} data-primary>
        <div class="grid">
          {#each shown as it, i (it.id)}
            {@const off = spent.has(typeOf(it)) ? t.rerollNone : null}
            <RollResult
              {app}
              {index}
              {it}
              onopen={openRecord}
              reroll={{
                id: String(i),
                off,
                onclick: () => void reroll(i, it)
              }}
            />
          {/each}
        </div>
      </div>
    {/if}
  {/snippet}
</RollPage>

<style>
  /* The count shares its control line with «Бросить» (DESIGN.md, "The Roll Page Rule"). */
  .ctl {
    display: flex;
    gap: 8px;
    flex: 1 1 auto;
    min-width: 0;
  }

  .ctl :global(.btn.btn.primary) {
    flex: 1 1 auto;
    justify-content: center;
  }

  .cnt {
    flex: 0 0 auto;
  }

  /* Beside the count, «Бросить» takes the box's height; alone it keeps the page's 40 px. */
  .cnt + :global(.btn.btn.primary) {
    height: auto;
  }

  .cnt :global(.numbox input[type='text']),
  .cnt :global(.numbox button),
  .type :global(.numbox input[type='text']),
  .type :global(.numbox button) {
    height: max(38px, var(--thumb));
  }

  .cnt :global(.numbox input[type='text']),
  .type :global(.numbox input[type='text']) {
    width: 48px;
  }

  .cap {
    margin: 6px 0 0;
    font-size: var(--t-small);
    color: var(--muted);
  }

  .types {
    margin-top: 8px;
  }

  .type {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 6px 0;
    border-bottom: 1px solid var(--line);
  }

  .type:last-child {
    border-bottom: 0;
  }

  .tname {
    display: flex;
    flex-direction: column;
    min-width: 0;
    font-size: var(--t-data);
    font-weight: 600;
  }

  .tname small {
    font-size: var(--t-small);
    font-weight: 400;
    color: var(--muted);
  }

  .type :global(.numbox) {
    flex: none;
  }

  .frow {
    margin-bottom: 14px;
  }

  .lbl {
    display: block;
    font-size: var(--t-label);
    font-weight: 650;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--muted2);
    margin-bottom: 6px;
  }

  .fold {
    margin-bottom: 14px;
  }

  .fold > :global(.btn) {
    width: 100%;
    justify-content: flex-start;
  }

  .sum {
    margin-left: auto;
    font-size: var(--t-small);
    font-weight: 400;
    color: var(--muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  #cat-src {
    margin-top: 10px;
  }

  .own {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }

  .esub {
    margin: 0;
  }

  /* One result names the `faces` container, so it draws the tall face where it fits; more
     sit as row faces, two columns from a 641 px column (DESIGN.md, "The Roll Page Rule"). */
  .draw {
    container: draw / inline-size;
  }

  .draw.faces {
    container-name: faces;
  }

  .grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }

  @container draw (min-width: 641px) {
    .grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .draw.faces .grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
