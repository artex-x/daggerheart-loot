<script lang="ts">
  /* Says a result count once the reader stops typing (docs/specs/FEATURES.md, "Tables and
     search"). The value it mounts with is not said: a kept query arrives with the page, and
     nobody typed it. */
  import { untrack } from 'svelte';
  import StatusRegion from './StatusRegion.svelte';

  interface Props {
    /** The count line, or `''` while nothing narrows the page. */
    text: string;
  }

  const { text }: Props = $props();

  const WAIT_MS = 800;

  let said = $state('');
  let key = $state(0);
  let seen = untrack(() => text);

  $effect(() => {
    const next = text;
    if (next === seen) return;
    if (!next) {
      seen = next;
      said = '';
      return;
    }
    const timer = setTimeout(() => {
      seen = next;
      said = next;
      key++;
    }, WAIT_MS);
    return () => {
      clearTimeout(timer);
    };
  });
</script>

<StatusRegion text={said} {key} />
