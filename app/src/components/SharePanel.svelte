<script lang="ts">
  /* The share links of an account list, under its «Поделиться» button: a
     players' row and a GM row, both ready when the panel opens. A link is
     made on open only for an audience that never had one; a deleted link
     stays deleted until «Создать ссылку» (docs/specs/FEATURES.md, "Account
     and browser lists"; docs/DECISIONS.md, 2026-09-25, "Share links are made when the
     Share panel opens; a deleted one stays deleted"). */
  import { onMount, tick } from 'svelte';
  import Actions from './Actions.svelte';
  import Button from './Button.svelte';
  import Icon from './Icon.svelte';
  import LoadState from './LoadState.svelte';
  import Panel from './Panel.svelte';
  import { shareOf, type ShareAudience } from '../lib/cloudLists.js';
  import type { Msg } from '../lib/dict.js';
  import { cardVersion, shareHash } from '../lib/hash.js';
  import { gmOnlyCount, itemMeta } from '../lib/lists.js';
  import type { ShareRepository } from '../ports/index.js';
  import type { AppState } from '../state/app.svelte.js';

  interface Props {
    app: AppState;
    listId: string;
  }

  const { app, listId }: Props = $props();

  const t = $derived(app.t);
  const AUDIENCES: readonly ShareAudience[] = ['player', 'gm'];

  /* A row's active link, or null when every link of its audience is deleted. */
  type Row = { id: string; token: string } | null;

  let status = $state<'loading' | 'ready' | 'error'>('loading');
  let rows = $state<Record<ShareAudience, Row>>({ player: null, gm: null });
  let busy = $state<Record<ShareAudience, boolean>>({ player: false, gm: false });
  const rowEls: Partial<Record<ShareAudience, HTMLElement>> = {};

  /* The panel is drawn only with a cloud: `ListPage` opens it on an account list. */
  const shares = (): ShareRepository | null => app.env.cloud?.shares ?? null;

  async function load(): Promise<void> {
    const repo = shares();
    status = 'loading';
    /* A list made a moment ago exists on the server only once the account's
       buffered writes are in. */
    const flushed = (await app.cloudLists?.flushNow()) ?? false;
    const read = repo && flushed ? await repo.list(listId) : { ok: false as const };
    if (!repo || !read.ok) {
      status = 'error';
      return;
    }
    const next: Record<ShareAudience, Row> = { player: null, gm: null };
    /* One audience after the other, so the links are made in a fixed order. */
    for (const audience of AUDIENCES) {
      const found = shareOf(read.shares, audience);
      if (found !== 'none') {
        next[audience] = found === 'stopped' ? null : found;
        continue;
      }
      const made = await repo.create(listId, audience);
      if (!made.ok) {
        status = 'error';
        return;
      }
      next[audience] = { id: made.id, token: made.token };
    }
    rows = next;
    status = 'ready';
  }

  onMount(() => {
    void load();
  });

  async function change(
    audience: ShareAudience,
    run: (
      repo: ShareRepository
    ) => Promise<{ ok: true; row: Row } | { ok: false; refused: boolean }>,
    done: Msg
  ): Promise<void> {
    const repo = shares();
    if (!repo || busy[audience]) return;
    busy = { ...busy, [audience]: true };
    const r = await run(repo);
    busy = { ...busy, [audience]: false };
    if (r.ok) {
      rows = { ...rows, [audience]: r.row };
      app.say(done);
      /* The pressed button is gone with the swap; the focus would fall to the page. */
      await tick();
      const at = document.activeElement;
      if (!at || at === document.body) rowEls[audience]?.querySelector('button')?.focus();
      return;
    }
    app.say((t) => t.shareFailed, { error: true });
    if (r.refused) void load();
  }

  /* A deleted link cannot be made again, so the delete asks first (rule 10). */
  function remove(audience: ShareAudience, id: string): void {
    if (!app.env.dialog.confirm(app.t.shareDeleteConfirm)) return;
    void change(
      audience,
      async (repo) => {
        const r = await repo.revoke(id);
        return r.ok ? { ok: true, row: null } : { ok: false, refused: r.error === 'refused' };
      },
      (t) => t.shareDeleted
    );
  }

  function create(audience: ShareAudience): void {
    void change(
      audience,
      async (repo) => {
        const r = await repo.create(listId, audience);
        return r.ok
          ? { ok: true, row: { id: r.id, token: r.token } }
          : { ok: false, refused: r.error === 'refused' };
      },
      (t) => t.shareCreated
    );
  }

  /* The link's version is what its card draws - the name, the players' note and the count
     the audience sees (a GM link counts every entry) - made at the press. */
  function copy(audience: ShareAudience, token: string): void {
    const l = app.cloudLists?.get(listId);
    const n = l
      ? audience === 'gm'
        ? l.ids.length
        : l.ids.length - gmOnlyCount(l.ids, (id) => itemMeta(l, id))
      : 0;
    const v = l ? cardVersion([l.name, l.note ?? '', n]) : undefined;
    const link = app.linkTo(shareHash(token), v);
    void app.copied(
      () => app.env.clipboard.writeText(link),
      audience === 'player' ? (t) => t.playersShareCopied : (t) => t.gmShareCopied
    );
  }
</script>

<Panel style="margin-bottom:16px">
  <h2 class="sharehead">{t.share}</h2>
  {#if status === 'loading' || status === 'error'}
    <LoadState
      {t}
      failed={status === 'error'}
      text={t.shareLoadFailed}
      onretry={() => void load()}
    />
  {:else}
    {#each AUDIENCES as audience (audience)}
      {@const row = rows[audience]}
      <div class="sharerow" bind:this={rowEls[audience]}>
        <div class="who">
          <b>{audience === 'player' ? t.shareLinkPlayers : t.shareLinkGm}</b>
          <span class="what">{audience === 'player' ? t.shareNoGm : t.shareWithGm}</span>
          {#if row}
            <a class="sharelink" href={app.href(shareHash(row.token))}
              >{app.href(shareHash(row.token))}</a
            >
          {:else}
            <span class="stopped">{t.shareStopped}</span>
          {/if}
        </div>
        <Actions>
          {#if row}
            <Button
              size="sm"
              onclick={() => {
                copy(audience, row.token);
              }}><Icon name="copy" />{t.shareCopy}</Button
            >
            <span class="del"
              ><Button
                size="sm"
                variant="bare"
                disabled={busy[audience]}
                onclick={() => {
                  remove(audience, row.id);
                }}>{t.shareDelete}</Button
              ></span
            >
          {:else}
            <Button
              size="sm"
              disabled={busy[audience]}
              onclick={() => {
                create(audience);
              }}>{t.shareCreate}</Button
            >
          {/if}
        </Actions>
      </div>
    {/each}
  {/if}
</Panel>

<style>
  /* No gold in the panel: copying a link narrows nothing (DESIGN.md, "The Seal Rule"). */
  .sharehead {
    margin: 0 0 8px;
    font-size: var(--t-body);
    font-weight: 650;
  }

  .del :global(.btn) {
    color: var(--danger-text);
  }

  .what {
    display: block;
    margin: 2px 0 4px;
    font-size: var(--t-data);
    color: var(--muted);
  }

  .sharerow {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    padding: 10px 0;
    border-top: 1px solid var(--line);
  }

  .sharehead + .sharerow {
    border-top: 0;
    padding-top: 2px;
  }

  .sharerow:last-child {
    padding-bottom: 0;
  }

  .who {
    flex: 1 1 220px;
    min-width: 0;
  }

  .who b {
    display: block;
    font-size: var(--t-small);
  }

  .sharelink,
  .stopped {
    display: block;
    font: var(--t-data)/1.4 var(--mono);
    color: var(--muted2);
    overflow-wrap: anywhere;
  }

  /* The link as a target: 44 px on touch, else 24 px; the panel grows. */
  .sharelink {
    display: flex;
    align-items: center;
    min-height: max(24px, var(--thumb));
  }
</style>
