<script lang="ts">
  /* The way back and the page's heading on one row: the item editor and the print page,
     which draw no `PageHead` (docs/specs/FEATURES.md, "Homebrew" and "Print"). */
  import Icon from './Icon.svelte';

  interface Props {
    href: string;
    label: string;
    title: string;
    /** Takes the press before the link does (the print page steps back in history). */
    onback?: ((e: MouseEvent) => void) | undefined;
  }

  const { href, label, title, onback }: Props = $props();
</script>

<div class="crumb">
  <a class="back" {href} onclick={onback}><Icon name="back" />{label}</a>
  <h1 class="ttl" tabindex="-1" {title}>{title}</h1>
</div>

<style>
  /* The way back and the heading on one row (`.page-h`, `.page-sub`). */
  .crumb {
    display: flex;
    align-items: baseline;
    gap: 10px;
    min-width: 0;
    margin-bottom: 4px;
  }

  .back {
    display: inline-flex;
    align-items: center;
    flex: none;
    gap: 4px;
    min-height: max(24px, var(--thumb));
    margin-block: min(0px, calc((24px - var(--thumb)) / 2));
    color: var(--muted);
    font-size: var(--t-small);
    text-decoration: none;
  }

  .back:hover {
    color: var(--txt);
  }

  .ttl {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    min-width: 0;
    margin: 0;
    overflow: hidden;
    font-size: var(--t-page);
    font-family: var(--display);
    font-weight: var(--display-weight);
    letter-spacing: var(--h-page-spacing);
    line-height: 1.25;
    overflow-wrap: anywhere;
  }

  /* Up to 760 px a name that does not fit beside the way back takes its own line, so it has
     the whole width. A short one stays beside it: a second line would push the editor's and the
     print page's first card out of the first screen at 360x640. */
  @media (max-width: 760px) {
    .crumb {
      flex-wrap: wrap;
      row-gap: 0;
    }
  }

  /* A 60-character name keeps to its three lines at 320 px. */
  @media (max-width: 340px) {
    .ttl {
      font-size: var(--t-section);
    }
  }
</style>
