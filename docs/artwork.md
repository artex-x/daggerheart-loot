# Artwork tooling

`tools/artwork/` converts and installs the catalog's item pictures - the
80% that four artwork operations (`8e7fed1`, `ce0c414`, `37ecc8d`,
`art-to-fix`) each re-derived from prose, one of them leaving a Pillow
script behind in a task directory, since deleted and superseded by this
tool. It is a sibling npm project: its own
`package.json` and lockfile carry `sharp`, so the root `package.json` gains
no dependency and root `npm ci` never installs an image encoder. It also
makes the 160 px row thumbnails under `img/thumb/` ("Thumbnails", below).
`tools/artwork/run.mjs` imports `sharp` only lazily, so the verbs that need
no encoder still run on a machine where `tools/artwork/node_modules/` does
not exist; `tools/artwork/icons.mjs` ("Icons", below) always needs it.

This page covers both callers: the **replacement** path (installing new bytes
over an already-cataloged item's picture) and the **ingest** path (installing
art for a record a source ingest just added). `.claude/prompts/refresh-artwork.prompt.md`
and `.claude/prompts/add-source.prompt.md` are the agent-facing procedures
that cite this page for the command sequence and the settings below; this
page is where those settings live, once.

## One-time setup

```text
cd tools/artwork && npm ci && cd ../..
```

On Windows, `convert` on `PATH` resolves to the OS's own `convert.exe` (the
FAT->NTFS tool), not ImageMagick - a `which convert`/`where convert` probe
is a false positive and proves nothing about an ImageMagick install.

## Verbs

```text
node tools/artwork/run.mjs plan            --uploads <dir> [--repo <dir>] [--map <f>] [--report <f>]
node tools/artwork/run.mjs install         --uploads <dir> [--repo <dir>] [--map <f>] [--report <f>] [--dry-run]
node tools/artwork/run.mjs verify          --uploads <dir> [--repo <dir>] [--map <f>]
node tools/artwork/run.mjs ingest          --uploads <dir> [--repo <dir>] [--map <f>] [--report <f>] [--dry-run]
node tools/artwork/run.mjs thumbs          [--repo <dir>] [--dry-run]
node tools/artwork/run.mjs review          [--port <n>] [--repo <dir>] [--open]
```

`--repo <dir>` defaults to the repository root; point it at a scratch tree
when testing the tool itself - **never** at this repository's own `img/`
and `og/` to "try it out" (Risks, below).

- **`plan`** - matches every file in `--uploads` against `data.js`'s records
  by name (falling back to `--map`'s `assign` table, `{ "<source
  filename>": "<record id>" }`, for anything that does not match) and prints
  what it found: how many sources were accepted, how many distinct assets
  they resolve to, how many records are linked (a shared asset's other
  claimants included), and any unmatched name, ambiguous name, two-sources-
  one-asset collision, or duplicate-bytes pair. `--report <path>` writes the
  same result as JSON. **Needs no encoder** - it hashes and matches names,
  it does not decode images - so run it first, cheaply, before `npm ci` in
  `tools/artwork` if you only want the inventory.
- **`install`** - runs `plan`'s matching again, then refuses (prints every
  reason, writes nothing) if any name is ambiguous, any two sources collide
  on one asset, any two sources share bytes, any input is non-square, any
  input carries a non-fully-opaque alpha channel, or **any of the three
  destinations `img/<asset>.webp`, `img/thumb/<asset>.webp` and
  `og/<asset>.jpg` does not already exist** - this verb replaces, it never
  creates. Past that gate: encodes both formats and the thumbnail,
  decode-checks them, writes each to a `.tmp` sibling and renames it into
  place, then re-encodes from the source a second time and compares all
  three against what was just installed. `--dry-run` stops after the
  refusal checks and geometry/opacity decode, before any write.
- **`verify`** - re-encodes every source in `--uploads` and compares the
  result byte-for-byte against what is currently installed at that pair's
  destination (the WebP, its thumbnail and the JPEG), decode-checking
  format/mode/size on the installed files too.
  Scoped to the pairs this source set resolves to, never the whole `img/`
  tree (see "Determinism is per-run" below) - a bare `verify` with no
  `--uploads` is not a full-catalog audit.
- **`ingest`** - the counterpart to `install` for a **new-source ingest**: it
  *creates* art for a record a source ingest just added; it never replaces.
  See "The ingest path" below for what it does and the command sequence.
- **`thumbs`** - (re)generates the whole thumbnail set: one
  `img/thumb/<asset>.webp` for every `img/*.webp`.
  It reads the committed 640 px files, not `data.js` and not an upload, and
  writes only `img/thumb/`. A thumbnail whose picture is gone is refused
  (`refused: orphan thumbnail ...`, nothing written); remove it with
  `git rm` - the tool never deletes a committed file. After writing, it
  re-encodes every thumbnail and compares it with the file just written.
  `--dry-run` prints the count and writes nothing.
- **`review`** - serves the image review page ("Image review", below) from a
  read-only server on `127.0.0.1`. It writes nothing and needs no encoder.

## The drop-is-the-ledger precondition

A directory full of images is not an acceptance ledger on its own
(`refresh-artwork.prompt.md` Phase 1's stop) - **unless** it is a drop with
exactly one file per item and a `v<N>` suffix that is provenance rather than
a choice. That is true precisely when all three of these hold; run them
before trusting the drop:

1. **One file per item.** `ls <uploads> | wc -l` matches the number of items
   the drop is supposed to cover.
2. **Every name resolves to exactly one record.** `plan`'s `unmatched` and
   `ambiguous` lists are both empty.
3. **No name appears at two versions.** No two files in the drop normalize
   to the same match key (`plan`'s `duplicateSources` catches identical
   bytes; a same-name-different-version collision surfaces as two sources
   resolving to one asset, in `collisions`).

## Conversion settings

Established independently across three refreshes - identical in
`refresh_artwork.py` (the second and third refresh) and `art-to-fix`'s
`convert.py` - and measured byte-deterministic across repeated runs of the
same encoder within one run. Stated **once, here** - nowhere else in the
repository restates these numbers:

- Apply EXIF orientation.
- Flatten alpha only when the input is fully opaque; a non-opaque alpha
  channel is a hard stop, not a silent flatten.
- Resize to 640x640 with a Lanczos filter.
- WebP: quality 85, maximum encoder effort, lossy.
- JPEG: quality 80, progressive, 4:2:0 chroma subsampling, optimized.
- Thumbnail: the 640 px WebP, resized to 160x160 with a Lanczos filter, WebP
  quality 80, maximum encoder effort, lossy.
- No metadata in the output (EXIF/ICC/XMP stripped).

The thumbnail is made from the 640 px WebP, never from the upload, so
`thumbs` reproduces from the committed file the exact bytes `install` and
`ingest` wrote (on the same encoder build), and `verify` checks it against
the WebP it re-encodes. The cost is two lossy passes; at a 4x downscale the
first pass's artifacts do not survive.

## Determinism is per-run, not byte-identical with what is committed

`sharp` (libvips) will not reproduce the exact bytes the Pillow encoder that
produced the currently committed assets emitted, and that is expected, not a
regression. The verification that matters is re-encoding a source and
comparing it against what this run just installed from that same source -
self-consistent within the run - never a comparison against a different
encoder's or a different run's output. `verify` is deliberately scoped to
the pairs a given `--uploads` set resolves to, never to the whole `img/`
tree, for the same reason: a whole-tree byte comparison would flag every
asset a Pillow-based refresh ever touched as "wrong."

## The replacement command sequence, end to end

```text
node tools/artwork/run.mjs plan    --uploads <drop> --report plan.json
node tools/artwork/run.mjs install --uploads <drop> --report install.json
node tools/build.js
```

An artwork refresh changes the card version of every record whose `og/`
picture changed, through the next `node tools/build.js`
(`card-versions.json`, `docs/specs/META.md` section 8): the record links the
app hands out after the deploy are new URLs to a messenger's cache, so a new
share draws the new picture. A link shared before the refresh keeps its old
card.

## The ingest path

`ingest` is the counterpart to `install` for a **new-source ingest**
(`.claude/prompts/add-source.prompt.md`): it installs art for a record a
source ingest just declared, and it never touches an existing asset.

**The inverted precondition.** `install` replaces, so it refuses when a
destination does not already exist. `ingest` creates, so it refuses when a
destination `img/<asset>.webp`, `img/thumb/<asset>.webp` or
`og/<asset>.jpg` **already exists** -
writing over it would silently destroy another record's art. This is the
same existence check as `install`'s, with the sense flipped.

**Three legal outcomes**, all reported, none of them an error on their own:

- **`creates`** - a source resolves to an asset that is missing from disk.
  Keyed by distinct asset, never by record, exactly like `install`'s `pairs`
  - two brand-new records sharing one not-yet-installed asset still produce
  one set of three files. This is what makes `og/<new-record-id>.jpg` structurally
  unreachable: the destination name only ever comes from the asset, never
  from a record id.
- **`shares`** - a source was matched to a record whose asset already exists
  on disk. No new file is needed; the record is joining an already-arted
  line (legal only inside one `eq.line` - `tests/dataint.js` enforces that
  separately). A `shares` entry carries no filenames at all.
- **`unarted`** - a record with `img: ''`. Legal (`record.test.ts` pins the
  kind glyph it draws); reported so the ingest report is honest about
  which records still need art.

**The blocker an ingest most often hits: `unsourced`.** An asset that is
missing from disk and that no delivered source resolves to, named by asset
and by the record ids waiting on it. Like `unarted`, it does not stop the
run - a partially-arted ingest is normal - but unlike `unarted` it usually
means the ingest is not finished yet.

**The drop.** `--uploads` is a scratch directory that holds image files
only. A delivery folder also carries the draft data, notes, backups and the
book; copy the pictures out of it. Before any other step, count the files
against the records they are for: a delivery note's count is a claim (one
said 142 for a 132-file folder). Deliveries arrive incomplete and are
refilled mid-task, so measure again immediately before `ingest`, never from
a figure taken at planning time.

**No renaming pass.** `normalizeName` already folds the typographic
apostrophes (U+2018, U+2019, U+02BC, U+2032) and strips a trailing
` v<N>` suffix, so a drop named `<Name> v<N>.png` matches its record as
delivered. Use `--map`'s `assign` only for a name that `plan` still lists
as unmatched.

**`unarted` is a normal outcome.** Name each unarted record in the
handoff; the record ships with `img: ''` and draws the kind glyph until its
art arrives.

**Ordering.** A record's `img` value must already be in `data.js` before or
in the same change as running `ingest`, because `ingest` reads `data.js` to
know what to create; running it against files without the records to match
leaves everything `unmatched`. Running `tests/run-all.js dataint` before the
records exist would also fail its new `og/` orphan check on any file
`ingest` had already written. The command sequence, in order:

```text
# 1. declare each new record's img in data.js
node tools/artwork/run.mjs ingest --uploads <drop> --dry-run
node tools/artwork/run.mjs ingest --uploads <drop> --report ingest.json
node tools/build.js
node tests/run-all.js dataint
```

`--dry-run` still decodes every input and runs every hard stop (ambiguous
names, collisions, duplicate bytes, non-square, non-opaque alpha, the
inverted precondition) before writing anything, because geometry and opacity
must be provable before a write, not only before a decision to write.

The conversion settings are exactly `install`'s, above - not restated here.

## Thumbnails

Rows draw `img/thumb/<asset>.webp` (`docs/specs/FEATURES.md`, "Records").
The set is committed, not built: CI builds from the commit, and root
`npm ci` carries no encoder. Measured 2026-09-23 on this host: 1057
thumbnails, 2,361,628 bytes in total, a mean of 2,234 bytes, against a
mean of about 34 KB for a 640 px picture; `thumbs` wrote the set in about
60 s. A row draws its picture at 60 CSS px and the lists index strip at
40, so 160 px is sharp up to a pixel ratio of 2.67 and 4; at 3 a row
upsamples by 1.125, which the owner accepted with the size. `install` and
`ingest` keep the set complete; `tests/dataint.js` fails on a missing,
orphan or non-160x160 thumbnail.

## Icons

The installable app's icons (`docs/specs/META.md` section 9) are not item
art, but they use the same encoder. The app has one mark, the vault die
(owner, 2026-10-29): a d12 decagon in `--gold` (`#d8ab5e`) with a lighter
pentagon face in `--gold-soft` (`#f0d091`), the edges and a keyhole through
the face cut as a mask. It replaced the flat key of the home-screen icons,
the emoji key of the tab favicon and the gold star of the header and the
share cards. Four copies draw it from the same path data:
`app/public/icons/icon.svg` (on the `--bg` square), `app/public/icons/favicon.svg`
(on a `--bg` tile with a 96-unit corner radius), the header's inline SVG in
`app/src/components/Shell.svelte`, and `MARK` in `tools/artwork/lib.mjs` for
the share cards; `tools/artwork/lib.test.mjs` holds them to one drawing.
Below 32 px the keyhole reads as a dark dot; the decagon and the lit face
still read on a dark and a light tab strip. The four PNGs beside `icon.svg`
are committed build inputs, like `card/*.svg`. After an edit to the SVG, run
the one-time setup above, then:

```text
node tools/artwork/icons.mjs
```

Expected result: one line per file - `icon-192.png`, `icon-512.png`,
`maskable-512.png` and `apple-touch-icon.png` (180x180) with its byte size.
The SVG renders at 384 dpi and each size is a Lanczos downsample to PNG. The
drawing must stay inside the maskable safe zone, a centered circle of radius
40% of the side (204.8 units of the 512 viewBox; the decagon reaches 198), because the maskable icon
is the same drawing. Commit the SVG and the four PNGs
together.

## The site share cards

`og/_share.jpg` (Russian) and `og/_share_en.jpg` (English) are the 1200x630
pictures of the site's own link previews: `app/index.html`'s head names the
first, the English entry document `en/index.html` the second
(`docs/specs/META.md` section 2). Both are rendered from one SVG template,
`shareCardSvg(lang)` in `tools/artwork/lib.mjs`; the lettering of each
language is the `CARD_TEXT` table beside it. The JPEGs are committed build
inputs, like the icons: the deploy job never renders them.

The text is set in Source Sans 3, the app's UI family (`--ui` in
`app/src/styles/tokens.css`), as static faces: the app loads the variable
face from `@fontsource-variable/source-sans-3`, and fontconfig renders TTF.
`tools/artwork/fonts/` ships the two faces the template uses and the license
(SIL Open Font License 1.1), taken from the Adobe release 3.052R
(`github.com/adobe-fonts/source-sans`, tag `3.052R`, `TTF/` and the root
`LICENSE.md`):

| File | sha256 |
|---|---|
| `SourceSans3-Regular.ttf` | `4644c81b86ec9caaa76b634889968ed3c4f4f52f054855933acc7c2b21e53b0f` |
| `SourceSans3-Semibold.ttf` | `a3f4f8dcf343a8f24dc61951de93f3ba1558b15cd250ba24af8a40e957081b7d` |
| `LICENSE.md` | `89ad2c4f66dd29127527493e729c31e731f111cf10faf5774c3db9275ed0c22c` |

The card stands on the app's page ground: a vertical gradient from `--bg2`
(`#14111d`) at the top to `#0e0c15` at 520 px, the `--bg` value before 2026-12-25: the cards,
the record stubs and the icons keep it, because each messenger already holds them. The title is
`--txt`, «DAGGERHEART» is the header's muted brand line (`--muted2`, letter
spacing 2), and the subtitle is `--muted`. The mark ("Icons" above) stands
in an 84 px box at (50, 258) before the title. Gold is on the mark only, as
in the header (DESIGN.md, "The Seal Rule").

`tools/artwork/cards.mjs` writes a `fonts.conf` that lists only that
directory, and runs itself again with `FONTCONFIG_PATH` and
`FONTCONFIG_FILE` pointing at it before `sharp` loads. On Windows the
second process is necessary: fontconfig reads the variables through the C
runtime, which never sees a `process.env` write made after start-up, and
the render then silently used a host face (measured 2026-09-23). So no host
font can stand in for Source Sans 3: with the fonts directory empty the render has
no glyphs, and the script fails.

To change the text or the layout, edit `CARD_TEXT` or `shareCardSvg`, run
the one-time setup above, then:

```text
node tools/artwork/cards.mjs
node tools/artwork/cards.mjs --check
```

Expected result: one line per card with its size, bytes and ink-pixel
count, then `_share.jpg: ok` and `_share_en.jpg: ok`. `--check` renders both
cards in memory and compares them with the files in `og/`: it fails when more
than 0.5% of the pixels differ by more than 32 in a channel, or when a card
has no text. Bytes are not compared, because encoder builds differ
("Determinism is per-run", above). The script also checks where each title
ends, so a host face that stands in for Source Sans 3 fails in both modes, and write
mode writes neither card when one fails. Open both files and look at them, then
commit both.

The encoding differs from the item pictures' on purpose, because a card is
text: JPEG quality 85, progressive, 4:4:4 chroma subsampling, mozjpeg, no
metadata, rendered at 72 dpi (one SVG unit is one pixel).

A site card's URL carries no version: Telegram keeps the card it cached
for the site root (or `en/`) after a re-render (`docs/specs/META.md`
section 8).

## Image review

A developer page that shows each catalog picture as the site's card, oldest
picture first, so the owner can keep it or mark it for regeneration from the
keyboard. It needs the root `npm ci` (it transpiles `app/src/lib/` with the
root `typescript`) and no encoder.

Start it with `npm run review:images`. Expected output:
`image review: http://127.0.0.1:4791/ (Ctrl+C stops it)`, and the default
browser opens the page (`node tools/artwork/run.mjs review` alone opens
nothing). The first load takes about 4 s while the card code transpiles.
The server only reads: it serves an allowlist of files, the card CSS, the
transpiled `app/src/lib/` modules and the picture dates and hashes.

Each card shows the picture, the site's card head (badges, name, stat chips,
description) in RU or EN, then the image date, the asset, the record id and
the position. A shared picture is one card under its first record, with the
other records named. Beside the card (under it below 900 px) the same
picture is drawn at the sizes the site uses: tile 168, roll card face 380 (a 4:3
crop on the site; the review draws the whole picture), roll row face 96,
a lone roll 300 (`img/`), row 60, row 80 (from 761 px) and lists 40 (`img/thumb/`).

### Keys

| Screen | Key | Action |
|---|---|---|
| Start | Enter, Right | start |
| Start | Shift+Delete | forget all verdicts (asks first) |
| Card | Right | keep |
| Card | Left | mark for regeneration, no comment |
| Card | Shift+Left | open the comment field; Enter marks with the comment, Esc closes it with no mark |
| Card | Up, Backspace | undo |
| Card | Down, Enter | finish now |
| End | C | copy the JSON list |
| End | Up, Down, E | choose a marked record, edit its comment (Enter saves, Esc cancels) |
| End | Esc | back to the cards |
| Every screen | L | switch RU and EN |

A held key and a key with Ctrl, Alt or Meta do nothing. Each action also has
a button, and the card can be dragged past 30% of its width.

The RU/EN toggle in the header is remembered in the browser (localStorage
`dhl-image-review-lang`). It switches the card text and labels; the tool's own
text stays English.

`tools/artwork/review/review.mjs` and the server in `run.mjs` have no unit
test. After a change to either, run the page against the real server
(`node tools/artwork/run.mjs review --port 4792`, so the store of port 4791
stays untouched) and press every key of the table above in a browser, with
the keyboard only.

### Run modes

| Address | Shows |
|---|---|
| `/` | pictures with no valid verdict |
| `/?all=1` | every picture; stored verdicts are shown and a new decision replaces them |
| `/?ids=ci2,q4` | only the pictures of those record ids; combines with `all=1` |

### Verdicts

Each decision is saved at once in the browser's localStorage, key
`dhl-image-review`, per origin: `http://127.0.0.1:4791` by default, so another
`--port` is another store. An entry is
`{ "verdict": "keep" or "regen", "sha256", "at", "comment" }` under the
asset name. It counts only while its `sha256` equals the hash of
`img/<asset>` now, so a regenerated picture shows again. Another browser or
cleared site data starts from zero. Shift+Delete on the start screen forgets
all verdicts; an unreadable store is not overwritten until then.

Pictures come oldest first by the committer date of the last commit that
touched `img/<asset>.webp`; an uncommitted picture follows every dated one.
Decisions in one run reach the end screen as the list below, with earlier
marks whose picture is unchanged.

### The list format

The end screen and C give one JSON object, written with
`JSON.stringify(obj, null, 2)`.

| Part | Value |
|---|---|
| key | the id of the first record that claims the picture |
| value | the comment, a string of 1 to 500 characters, or `null` |
| key order | catalog order |
| empty list | `{}` |

```json
{
  "ci2": "lettering on the whistle",
  "ci8": null
}
```

The format is stable. A change to it is a new documented format, never a
silent one. The re-check address is `/?ids=` followed by the keys joined by
commas.

### The owner's loop

1. Run `npm run review:images` and review the oldest pictures.
2. Press Down to finish, then C to copy the list.
3. Regenerate the listed pictures. The number of keys is the expected item
   count of "The drop-is-the-ledger precondition", check 1.
4. Install the drop with the replacement command sequence above.
5. Open `/?ids=<the keys>` to check the new pictures.

### The card follows the site's card

The page takes from the site, by construction: the card CSS (`/card.css` is
the `<style>` blocks of `RecordCard.svelte`, `Badge.svelte` and `Seg.svelte`)
and the labels (`/app/src/lib/*.js` is `app/src/lib/*.ts` transpiled on
request). It does not take the structure of the card head: `renderCard` in
`tools/artwork/review/review.mjs` builds it by hand.

The rule, for the same commit:

- A change to the card head of `RecordCard.svelte` (the derivations from
  `const t = $derived(dict(lang))` to `const badges`, or the markup from
  `card-meta` to `card-desc`), to `Badge.svelte` or to `Seg.svelte` checks
  `renderCard`.
- A change to the size, radius or file of item art in `RecordCard.svelte`,
  `TableRows.svelte`, `RowMain.svelte` or `ListCard.svelte`, or a new place that
  draws item art, checks `REVIEW_ART_SIZES` in `tools/artwork/lib.mjs`.

Guards in `tools/artwork/lib.test.mjs`:

| Guard | A failure means |
|---|---|
| every class in `REVIEW_CARD_CLASSES` is a selector in the real CSS | a component renamed or dropped a class `renderCard` uses; update `renderCard` and the list |
| the sha256 of `cardHeadSource` equals `CARD_HEAD_SHA256` | the card head changed; check `renderCard`, then set the constant to the hash in the message |
| the label modules transpile, load and give the measured values for `q4` | `app/src/lib/` imports outside itself, or a label changed |
| each `REVIEW_ART_SIZES` declaration is found in its source rule | the site draws item art at another size or file; update the table |

## Risks

- Never run `install`, `ingest` or `verify` against this repository's own
  `img/` and `og/` to "try the tool out." Point `--repo` at a scratch tree.
  `sharp`'s output differs from the currently committed Pillow-encoded bytes
  (see above); a real run here would rewrite or create committed assets for
  no reason.
- `thumbs` is the one verb that runs against this repository's own `img/`,
  because it writes only `img/thumb/` from the committed files. Run it when
  the set is missing or the thumbnail settings change, never "to try it":
  another encoder build rewrites every file. Commit the whole set.
- A picture replaced outside `install` or `ingest` (a hand copy, another
  tool) keeps its old thumbnail, and no gate sees it: `tests/dataint.js`
  checks only that each thumbnail exists, has a picture and is 160x160,
  because root `npm ci` carries no encoder to compare pixels. Change a
  picture only through `install` or `ingest`, which write the thumbnail
  from the new WebP.
- `plan` needs no encoder; `install`, `ingest`, `verify` and `thumbs` do.
  If `tools/artwork/npm ci` cannot resolve `sharp`'s prebuilt binary on a
  given machine, `plan` is still useful there.
- `og/` is not derived from `img/`: `tools/artwork/run.mjs`'s `encodePair`
  writes the WebP and the JPEG as siblings from one original delivery
  buffer, and `verify` re-encodes from that same original; the originals
  live in untracked drop directories, so neither folder is recoverable from
  the other or from the repository - why both stay tracked whatever the
  generated-artifact policy elsewhere says.
