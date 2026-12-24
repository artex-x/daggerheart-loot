<script lang="ts">
  /* A lazy chunk in flight, or failed: `text` with «Повторить», then, once the app is stale,
     «Вышла новая версия» with «Обновить страницу» (docs/specs/FEATURES.md, "Consistency
     rules", rule 6). */
  import LoadState from './LoadState.svelte';
  import type { AppState } from '../state/app.svelte.js';

  interface Props {
    app: AppState;
    failed: boolean;
    /** The line of a first failure. */
    text: string;
    onretry: () => void;
    page?: boolean;
  }

  const { app, failed, text, onretry, page = false }: Props = $props();
  const t = $derived(app.t);
</script>

<LoadState
  {t}
  {failed}
  {page}
  text={app.stale ? t.newVersion : text}
  label={app.stale ? t.reloadPage : undefined}
  onretry={() => {
    if (app.stale) app.reload();
    else onretry();
  }}
/>
