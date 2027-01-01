---
name: Daggerheart Loot Generator
description: A dark bilingual catalog of 1748 Daggerheart records, with one gold accent that marks only what was chosen.
colors:
  seal-gold: "#d8ab5e"
  seal-gold-soft: "#f0d091"
  seal-gold-top: "#e2b76c"
  seal-gold-edge: "#e8c27c"
  seal-gold-pressed: "#c99b52"
  seal-gold-pressed-deep: "#b8873f"
  ink-on-gold: "#1a1206"
  vault-ink: "#0b0a10"
  vault-ink-deep: "#14111d"
  vault-wall: "#1b1727"
  vault-wall-lit: "#272139"
  seam: "#3a3353"
  seam-lit: "#3f3758"
  chalk: "#ece8f6"
  chalk-soft: "#cfc8e0"
  ash-violet: "#b2abc8"
  ash-violet-low: "#9b93b3"
  relic-blue: "#7a8ee0"
  philtre-green: "#9ec96a"
  forge-copper: "#d48e6a"
  sigil-rose: "#cf7fa6"
  patina-teal: "#5ec9c4"
  hope-amber: "#e9b949"
  fear-violet: "#8a72d6"
  fear-violet-text: "#9a85dd"
  field-line: "#7d75a0"
  alarm-red: "#e0685f"
  alarm-red-text: "#f0a49d"
  tag-ground: "rgb(10 8 16 / 50%)"
  crop-grid: "rgb(255 255 255 / 22%)"
  paper: "#ffffff"
  paper-ink: "#000000"
  print-gold-light: "#fcec9c"
  print-gold: "#edc659"
  print-die-rim: "#d09101"
  print-die-light: "#fefbd5"
  print-die: "#f7ef83"
  print-strip-line: "#75788a"
typography:
  display:
    fontFamily: "'Source Serif 4', georgia, 'Times New Roman', serif"
    fontSize: "28px"
    fontWeight: 600
    lineHeight: 1.28
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "{typography.display.fontFamily}"
    fontSize: "23px"
    fontWeight: 600
    letterSpacing: "-0.01em"
  section:
    fontFamily: "{typography.display.fontFamily}"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.28
    letterSpacing: "-0.01em"
  title:
    fontFamily: "{typography.display.fontFamily}"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.28
    letterSpacing: "-0.01em"
  body:
    fontFamily: "'Source Sans 3 Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
  control:
    fontFamily: "{typography.body.fontFamily}"
    fontSize: "15px"
    fontWeight: 600
  body-small:
    fontFamily: "{typography.body.fontFamily}"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.55
  data:
    fontFamily: "{typography.body.fontFamily}"
    fontSize: "13px"
    fontWeight: 400
  label:
    fontFamily: "{typography.body.fontFamily}"
    fontSize: "12px"
    fontWeight: 650
    letterSpacing: "0.1em"
  badge:
    fontFamily: "{typography.body.fontFamily}"
    fontSize: "11.5px"
    fontWeight: 650
    letterSpacing: "0.07em"
  numeral:
    fontFamily: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace"
    fontSize: "19px"
    fontWeight: 650
    lineHeight: 1
rounded:
  tag: "6px"
  control: "8px"
  sm: "9px"
  md: "14px"
  pill: "999px"
  print-strip: "2.4cqw"
spacing:
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  panel: "18px"
components:
  button-plain:
    backgroundColor: "{colors.vault-wall}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.sm}"
    padding: "0 18px"
    height: "46px"
  button-plain-hover:
    backgroundColor: "{colors.vault-wall-lit}"
    textColor: "{colors.chalk}"
  button-primary:
    backgroundColor: "{colors.seal-gold}"
    textColor: "{colors.ink-on-gold}"
    rounded: "{rounded.sm}"
    padding: "0 18px"
    height: "46px"
  button-primary-active:
    backgroundColor: "{colors.seal-gold-pressed-deep}"
    textColor: "{colors.ink-on-gold}"
  button-sm:
    backgroundColor: "{colors.vault-wall}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.control}"
    padding: "0 11px"
    height: "32px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.chalk}"
    rounded: "{rounded.sm}"
    padding: "0 18px"
    height: "46px"
  button-danger:
    backgroundColor: "{colors.vault-wall}"
    textColor: "{colors.alarm-red-text}"
    rounded: "{rounded.sm}"
    padding: "0 18px"
    height: "46px"
  button-danger-fill:
    backgroundColor: "{colors.alarm-red}"
    textColor: "{colors.ink-on-gold}"
    rounded: "{rounded.sm}"
    padding: "0 18px"
    height: "46px"
  chip:
    backgroundColor: "{colors.vault-wall}"
    textColor: "{colors.ash-violet}"
    rounded: "{rounded.pill}"
    padding: "7px 12px"
  chip-on:
    backgroundColor: "{colors.seal-gold}"
    textColor: "{colors.ink-on-gold}"
    rounded: "{rounded.pill}"
    padding: "7px 12px"
  badge:
    backgroundColor: "{colors.tag-ground}"
    textColor: "{colors.ash-violet}"
    typography: "{typography.badge}"
    rounded: "{rounded.tag}"
    padding: "3px 7px"
  panel:
    backgroundColor: "{colors.vault-wall-lit}"
    rounded: "{rounded.md}"
    padding: "18px"
  card:
    backgroundColor: "{colors.vault-wall-lit}"
    rounded: "{rounded.md}"
    padding: "13px 15px 14px"
  input-search:
    backgroundColor: "{colors.vault-ink-deep}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "46px"
  number-field:
    backgroundColor: "{colors.vault-ink-deep}"
    textColor: "{colors.chalk}"
    typography: "{typography.numeral}"
    rounded: "{rounded.sm}"
    height: "46px"
    width: "74px"
  tab:
    backgroundColor: "transparent"
    textColor: "{colors.ash-violet}"
    padding: "9px 13px 10px"
  tab-on:
    backgroundColor: "transparent"
    textColor: "{colors.seal-gold-soft}"
    padding: "9px 13px 10px"
  toast:
    backgroundColor: "{colors.seal-gold}"
    textColor: "{colors.ink-on-gold}"
    rounded: "{rounded.pill}"
    padding: "10px 18px"
---

# Design System: Daggerheart Loot Generator

## Overview

**Creative North Star: "The Vault Index"**

The product is a treasury seen through its index. The ground is a deep violet
ink, almost black, with one linear ground at the top of the page: Vault Ink
Deep at the top edge that becomes Vault Ink 520px down and scrolls with the
page. On that ground sit the index cards: panels, record cards and table rows,
each one a slightly lighter violet plate inside a single hairline seam; the rows of a table
and of a list are flat, with one seam between them. Every
artifact carries a colored tag that says what kind of thing it is, and a
numbered seal in tabular figures that says where it stands in its book. Gold is
the seal wax. It appears on the thing a person has chosen, and almost nowhere
else.

The mood is quiet, exact and solemn. Nothing here is staged: the type scale is
small and even, the contrast values were measured rather than guessed, and the
one accent is rationed. The catalog holds 1748 records in two languages, so
density is a requirement, not a preference. The design earns its ceremony from
the numbering and the tagging, which are real information, and never from
ornament.

The UI face is Source Sans 3, self-hosted: the build serves its woff2 files
from its own `/assets/`, and no font service is asked for anything. The face
draws with `font-display: swap`, so the system stack behind it draws until the
file arrives. The print card is set in the same face: the sheet fits its cards
again once the face has loaded, and «Напечатать» waits for that fit, so the
printed card is the same on every machine (owner, 2026-10-29).

**The Clarity Rule.** A control, a state or a section that needs help text, a
tooltip, a legend or an instruction sentence to be understood is a defect. A
label says what its control does. The fix changes the interface so that the
text can go. Removing a help panel or any visible feature needs the owner's
yes first.

`app/src/styles/tokens.css` and `tests/app/typo.js` are normative. This file
records the system they express, in the language a design decision needs. Where
the two disagree, the code is right and this file is stale.

**Key Characteristics:**

- One accent color, spent only on the chosen thing.
- A five-hue tag system that lives on badges alone.
- Tonal depth from a four-step surface ramp, plus exactly one shadow.
- One self-hosted UI face, Source Sans 3, with tabular figures.
- A locked type scale, enforced by a test.
- Monospace only for a value a person types or counts: a number field, a rung,
  a quantity, a price, damage dice. Every label is set in the UI face.
- Two worlds in one product: the dark screen, and the white printed card.

## Colors

A near-monochrome violet ground carrying one warm accent, five categorical tags,
and a two-color duality pair. Every color outside the neutrals has one job.

### Primary

- **Seal Gold** (`#d8ab5e`): the chosen state. A filled chip, a pressed segment,
  the primary button, the lit tab's underline, the focus ring, the toast. It is
  never decoration and never a surface at rest.
- **Seal Gold Soft** (`#f0d091`): gold as text. Links in prose, the lit tab
  label. It exists because a gold fill
  needs dark ink on it, while gold text needs to be lighter than that fill.
- **Ink on Gold** (`#1a1206`): the only color printed on a gold fill. Darker
  than any page surface, chosen against the gold specifically.

### Secondary

The five kind tags. They sit roughly evenly around the wheel with at least 49
degrees between any two, so no tag reads as a paler version of another.
Lightness alone was tried and was not enough to tell steel armor from an
ordinary item.

- **Relic Blue** (`#7a8ee0`): items.
- **Philtre Green** (`#9ec96a`): consumables.
- **Forge Copper** (`#d48e6a`): primary weapons.
- **Sigil Rose** (`#cf7fa6`): secondary weapons.
- **Patina Teal** (`#5ec9c4`): armor.

### Tertiary

- **Hope Amber** (`#e9b949`) and **Fear Violet** (`#8a72d6`): the two duality
  dice. They color the badge, the die's mark before each die's label on the
  alternate tables (the page's d12 in lines, no letter; the word names the die)
  and the focus ring of the die they belong to, on the alternate tables only.
  This is the one place where a color other than Seal Gold reaches a focus
  treatment, because the ring says which die the person is changing.
- **Alarm Red** (`#e0685f`): destructive actions and the error toast.
- **Alarm Red Text** (`#f0a49d`, `--danger-text`): the same alarm as text on
  the dark ground - a destructive button's label, an error line, a failed save.

### Neutral

- **Vault Ink** (`#0b0a10`): the page ground. The top of the page is one
  linear ground, `linear-gradient(180deg, var(--bg2) 0, var(--bg) 520px)`,
  that scrolls with the page (`background-attachment: scroll`). The share cards, the
  record stubs and the icons keep the older `#0e0c15` (`docs/artwork.md`).
- **Vault Ink Deep** (`#14111d`): input wells, and the top of the page ground. An input is a hole in the plate,
  darker than the plate it sits in.
- **Vault Wall** (`#1b1727`) and **Vault Wall Lit** (`#272139`): the plate ramp.
  Panels and cards fill top-down from Lit to Wall.
- **Seam** (`#3a3353`) and **Seam Lit** (`#3f3758`): the hairline borders. Seam
  outlines a plate; Seam Lit outlines a button or a chip.
- **Field Line** (`#7d75a0`, `--field-line`): the border of a field, 3:1 or more
  on every ground (WCAG 1.4.11).
- **Chalk** (`#ece8f6`): primary text.
- **Chalk Soft** (`#cfc8e0`, `--txt-soft`): prose a step under Chalk - a record's
  description, a help panel, the markup preview.
- **Ash Violet** (`#b2abc8`): secondary text and the resting state of every
  control label. 7:1 or more on every ground.
- **Ash Violet Low** (`#9b93b3`): captions, placeholders and empty states. 5.3:1 on
  Vault Wall Lit, 6.0:1 on Vault Wall and 6.8:1 on the page ground.
- **Fear Violet Text** (`#9a85dd`, `--fear-text`): the fear hue where it is text, 4.97:1 on
  Vault Wall Lit; Fear Violet itself is 4.01:1 there and keeps the die mark and the ring.

### Named Rules

**The Seal Rule.** Seal Gold marks what the person chose: a chip they picked,
the tab they are on, the control they focused, the main action of the panel they
are in. Gold on something nobody selected is wrong. The budget: a gold fill goes
to one primary action per panel and to a choice that narrows the view. A pressed default (such as «Все» or a chip row with every chip on), a
mode toggle and a selection are neutral: a check and a lit `--muted2` border, no gold, on a
catalog row, a list row and a card of `/lists` alike; the row whose record the detail pane
shows takes the same light. The current place in a navigation is gold text on a gold
underline, never a fill. A notice that waits, the list
card's «Новое в списке (N)», is a neutral chip: nobody chose it. A die button
is the main action of `/roll/std`, five of equal weight: a 1px gold border at 55 per cent and
the die's glyph in gold, no fill, no check, no lit state. The «ИЛИ» / "OR" divider
between two roll results is a label, not a choice: a plain word in Ash Violet. A die's mark in a label is
not a button: it takes its die's color (Tertiary). The unique tag is
neutral, the roll number is Chalk on a seam border, and footer links
are Ash Violet and underlined. The site share cards spend gold on the star
alone. Seal Gold Soft on a link in prose is text, outside the fill budget.

**The Tag Rule.** The five kind hues live on the badge and nowhere else. A stat
line stays secondary text. A row does not take a kind color, and neither does a
card border. The tag is the only place a category becomes a color.

**The Ink Rule.** Text on a gold fill is Ink on Gold (`#1a1206`), never a page
surface color and never white.

## Typography

**UI Font:** Source Sans 3 (`'Source Sans 3 Variable'`, from
`@fontsource-variable/source-sans-3`, upright and italic, with full Cyrillic),
with the system stack behind it (`-apple-system`, `BlinkMacSystemFont`,
`Segoe UI`, Roboto).
**Display Font:** Source Serif 4 (`'Source Serif 4'`, `--display`, from
`@fontsource/source-serif-4` at weight 600, with full Cyrillic), with Georgia behind it:
page and section headings and the names of records, on a card, a row and a tile.
The print card uses the UI font too (`var(--ui)`), at its own sizes.
**Numeral Font:** `ui-monospace`, with `SF Mono`, Menlo and Consolas behind it.

**Character:** A serif names things, one neutral workhorse family does everything else, and
a monospace face is reserved for values a person types or counts. The serif is for names
only: a control, a stat and a number never take it, and neither does a list's own name on
`/lists`.

### Hierarchy

- **Display** (`--t-display`, serif 600, 28px): a record's name on a dossier from 761px;
  23px below it.
- **Headline** (`--t-page`, serif 600, 23px, -0.01em): the page title. One per route. In the
  UI font it is the damage that leads a stat block.
- **Section** (`--t-section`, serif 600, 20px): a record name on a
  full card, where the record is the subject of the page rather than one result
  in a grid.
- **Title** (`--t-title`, serif 600, 18px, 1.28, -0.01em): a record name on a card.
- **Body** (`--t-body`, 400, 16px, 1.6): the page default, set on `body` and
  inherited by every control through `font: inherit`. Its measure follows The Measure
  Rule.
- **Control** (`--t-control`, 15px): a control label.
- **Body Small** (`--t-small`, 400, 14px, 1.55): record descriptions and
  secondary prose, and a record name in a table row and a tile (serif 600). A dossier's
  description is 15px at 1.6 in Chalk.
- **Data** (`--t-data`, 13px): a stat line, a meta line, a small control. The
  floor of the scale.
- **Label** (`--t-label`, 650, 13px, 0.1em, uppercase): field captions and
  section labels, in Ash Violet Low.
- **Badge** (`--t-badge`, 650, 13px, 0.07em, uppercase): every tag.
- **Numeral** (`--t-num`, 650, 19px, monospace): the value in a number field.

### Named Rules

**The Type Steps Rule.** The scale is exactly 28, 23, 20, 18, 16, 15, 14 and 13 px, plus the
19 px numeral: the tokens `--t-display` to `--t-badge` and
`--t-num` in `tokens.css`, in `rem`, so the browser's text size moves every step. A
component takes a size from a token, never a literal, and a text line box is unitless. No
text is under 13 px. `tests/app/typo.js` repeats four pages with a root size of 24 px and
measures every rendered element on its routes against that
list and fails on a size that is not in it. A new step is a decision, and it
lands in both places or not at all.

**The Capitals Rule.** Capitals are for section labels and badges only, plus
the header's brand line and the account initial, which are marks. A heading, a
button, a control label and a value keep the case the text has.

**The Numerals Rule.** The roll number and the stat line take the UI face's
tabular figures (`font-variant-numeric: tabular-nums`), so the columns line up
without a second face. A value a person types or counts stays monospace: the
value in a number field, a rung in an upgrade chain, a quantity, a price and
damage dice. A number a person reads as prose takes neither.

**The Whole Message Rule.** A heading, a control label, an error line, a status line and
a toast wrap; they are never cut. A name, a description or a list of chosen values may be
cut to its clamp when one press shows it whole: a roll page's picker shows a long chosen
part on up to two lines at every width (case 130), and a note up to 760px shows four
lines. Exceptions: the editor's
record name, one line with an ellipsis while it has no focus, at every width (owner,
2026-10-29; the heading above it shows the whole name), and the owner's list name, one line
with an ellipsis while it has no focus up to 999px; in the full-width head from 1000px the
field wraps the whole name and grows with it. Source:
https://carbondesignsystem.com/patterns/overflow-content/. `tests/app/typo.js` reads every
heading, button, label, menu item, alert, status and toast of its pages at 1180px.

**The Measure Rule.** Text keeps the measure of its class, named in `tokens.css`, never a
`ch` literal in a component. A line - a page lead, a plate's cause or hint, a sign-in lead,
an error page's sentence, a form hint or error, a warning's lead, a status line, a toast -
is at most `--measure-line` (120ch): one or two sentences take one line while the column
allows it, and a wrap is balanced. A passage - a help panel, a note, a long hint, the
footer's license - is at most `--measure-text` (70ch, about 80 characters a line in both
languages), because its lines are read one after another (WCAG 1.4.8,
https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation.html; GOV.UK,
https://design-system.service.gov.uk/styles/layout/); a passage in a layout column of at
most 80ch, such as the dossier's text and a roll face, takes the column. A box that holds
only a passage is as wide as its text; a box with actions keeps its slot, and its text does
not grow past itself. A note is a passage with one rule of its own: up to 760px its box
fills the row; from 761px the players
note and the GM note of one place (a list's lead line, an entry's row, the rolled entry) are
two equal columns, each at most `--measure-text`, side by side while the group holds two of
5/7 of it (about 50ch) and stacked below that, so every row at one width looks the same; a
pair's boxes take their column, not their text, and are equally tall. A note with no
sibling takes `--measure-line` (about 130 characters a line, past the passage guide, owner
2026-11-19: the width beside a lone note read as the defect). Up to 760px the notes stack
and fold. A row's description has no
measure (The Row Text Rule). A menu item's second line keeps the 28ch of its 320px menu,
the one exception. At 360px every class takes the column. `tests/app/states.js` cases 111,
132 and 133 measure it.

**The Local Font Rule.** Two self-hosted families, from the build's own origin, both imported
in `main.ts`: `@fontsource-variable/source-sans-3`,
preloaded for the Latin and Cyrillic subsets in `app/index.html`, and
`@fontsource/source-serif-4/600.css` for headings and record names, not preloaded. No font
service and no font from another origin, ever; `tests/app/typo.js` fails on a
font request outside `/assets/`. The print card takes the same face, and its
fit runs again once the face has loaded (`FontsPort`); a tab with no cached
face prints in the system stack behind it. Georgia draws the names until the serif arrives.

## Layout

One width governs everything: `--wrap: min(1440px, 100% - 32px)`, less the safe area at the
sides. The header
bar, `main` and the footer all take it, so the brand,
the first control of the picker row (up to 760px) and the first word of the page share a left edge
at every viewport. The 32px
subtraction is the gutter, and `viewport-fit=cover` plus `env(safe-area-inset-*)`
keeps the bars clear of a display cutout. The column grows with the
window from 1213px to 1472px, where it reaches 1440px, and stays 1440px and
centered above that. A window up to 1212px draws as it did at 1180px, with two
exceptions: the record page's dossier is at most 980px from a 1013px window, and the
editor's form is at most 720px from about a 1206px window (The One Width Rule).
320px is the narrowest width a page is built for (WCAG 1.4.10 reflow is defined
at 320); a 280px window scrolls sideways.

The page is a vertical stack: a sticky translucent header (`rgb(11 10 16 / 86%)`
over a 14px backdrop blur) that holds the brand, the language and the account, and the
jobs from 761px (63px; up to 760px and in a short window it leaves on a scroll down
and returns on a scroll up), the content, then the footer. Up to 760px the jobs are a bar
fixed to the window's bottom. Up to 760px the picker row of the roll pages,
the tables and «Хоумбрю» is the first row of `main`, 8px under the header (The Head
Order Rule). `main`
carries 26px of top padding (8px where a picker row is its first child, 12px on the two
list pages up to 760px), 48px of bottom padding, and a 60vh minimum so a
short route does not collapse. `scrollbar-gutter: stable` on `html` reserves the
scrollbar whether a route needs one or not; without it a short page after a long
one shifts the content fifteen pixels sideways.

Content grids auto-fill rather than fix a column count: record tiles at
`minmax(168px, 1fr)`, list cards at `minmax(280px, 1fr)`. Panels carry 18px of
padding with 16px between fields, and the last field in a panel drops its margin
so a one-field panel has no trailing gap.

### Named Rules

**The One Width Rule.** Anything that spans the page takes `var(--wrap)`. A new
full-width element does not invent its own container or its own gutter. From
1472px the column stays 1440px and centered; the dossier, at most 980px (`--dossier-w`), is
centered in it, and a reading surface keeps its measure at the column's left edge: the
editor's form at most 720px (it bites from about a 1206px window), and the account at
most 1100px; from 1440px the editor's preview takes the rest of the column beside the
form; text inside them keeps its class's measure (The Measure Rule).

**The Two Breakpoints Rule.** The system has two, and a third step for the header.
From 761px the brand, the jobs, the language switch and the account
control share one row, and the page head's «Справка» shows its label.
Up to 760px the jobs are the bar at the window's bottom (Navigation). The sticky header is
one row of 63px at every width. One height step serves short windows: at 480px of height or
less (`ViewportPort.short`) the header and the job bar leave on a scroll down at each width,
the header is out of view while a text field has the focus, the record keeps its dock and
its sheet, no search row sticks, and the editor's bar is in the flow. A linked section,
row or card lands `--anchor-gap` (12px) under the header; `--sticky-h`, the
header's measured height, is the page's `scroll-padding-top`, so a focused
control stops clear of it. Up to 600px and on touch every target takes the thumb size (The
Phone-First Rule), row actions take their own line, and a roll card can be the tall face
from 601px (The Roll Page Rule). The catalog adds one step, 1000px: from it the filter
column sits beside the rows; from 761px it draws the wide head (the `h1`, the
group links, «Об этих данных» and «Ещё», then the tabs) with the filters
in the sheet; below 761px the picker row, the sheet and «··· Ещё»
replace them, on the roll pages and «Хоумбрю» too (The Head Order Rule). The roll pages use
the same step: up to 999px one column with the settings folded, from 1000px the control
pane. The list pages fold each row to the compact row up to 760px and draw the
full row from 761px; from 1000px the owner's list page draws its actions beside the name and
one caption row over the columns, and with a mouse its number fields draw no box at rest. The
rows column is a size container: under 760px of it a row's controls take a line under its
text. The print page draws one card per row, at most 420px wide, with a bottom dock up to
760px, and the A4 sheet from 761px. A container step is a component rule, not a system breakpoint. The `viewport` port (`app/src/ports/viewport.ts`) is the one place
that reads the width in code; CSS reads the same two numbers. The port also answers
`large`, from 1440px, for the editor's dossier preview and for the detail pane of the tables
and the search: a component step, not a system breakpoint. Every other media
query in the code belongs to one component and its own measured problem. Do
not add another system breakpoint. `/account` signed in uses the 1000px step too:
one column below it, two from it, in the DOM order of the one column.

**The Roll Page Rule.** The eighteen roll pages share one layout. Up to 760px: a read-only
`h1`, the picker row (the mode picker, «Ещё»), the controls, one results line («Бросок N»,
«Свой бросок» on `/roll/std`, «Настроить»); the pin, the help and the copy of every option are items of «Ещё». One
exception: «Вся база» puts its two set actions, «Все в список» and «Скопировать все», first
in «Ещё» up to 760px and as two buttons of the results line from 761px, where the other
pages keep the copy; its count shares the control line with «Бросить», 40px tall (46px up to
600px: the 44px stepper targets and the box border), and its results
line reads «Бросок: N предметов». From 761px: the head (The Head
Order Rule) with the `h1` «Бросок», the four mode links, the help and «Ещё»; up to 999px one
column as on a phone, with the lead under the head read and not drawn (The First-Screen Rule), from 1000px a 320px control pane and the results. The `h1` names the job
at every width; the lit mode and the tab title name the mode. Before the first roll of a mode
the line reads «Строка 1», after it «Бросок N», so a shown row never reads as a roll. The five
dice stand under the caption «Бросить», each with its die, the count, which is the largest,
and the rarity: 3 + 2 up to 760px, one row of five to 999px, two columns of 64px in the pane.
The roller has one gold primary at most, and a die draws a gold border and no fill (The Seal
Rule). A roll of two is two tall faces in a results column of at least 641px, each in the
middle of its half; a lone result there fills the column as the row face with a 300px picture,
one text column of at most 70 characters (the description, the stats, the rule blocks and a
list's facts) and «В список» at its own width; otherwise the row face, so a
four-result roll shows every name in the first screen at 1180x720. «Бросок по списку» on a
list draws this lone form.

**The Search Head Rule.** `/search` takes the list head of the catalog with one
difference: up to 760px no picker fills the head row, so the `h1` «Поиск» stays
visible with «Ещё» (the pin, its one item) on its row. The search row follows on one
line: the box, «Фильтры», «Выбрать» last. From 761px the page head with the lead and
«Ещё», then the search row and a row of kind chips that ends in the count
line, so a picked kind adds no line above the first result. The start plate has the content
width, as the «Ничего не найдено» plate does (The Field Measure Rule).

**The Dossier Rule.** A record page and the record dialog are one dossier: the
picture beside the text from 560px (40% of the width, square), and 4:3 above it below, at most
40dvh, or 50dvh beside the text in a short window; no plate on a page. The
name is drawn once. Up to 760px, and at each width in a window of 480px of height or less,
the dialog is a sheet at the bottom and the action
row of the page and of the dialog is one dock: a row on the Vault Wall ground under a Seam
line that sticks to the bottom of the window or the sheet at every height, with «В список»,
«Поделиться» and «Ещё»; up to 999px «Печать» and «Изменить» lead «Ещё», on the page and in
the dialog, and on the author's own item «Печать» leads «Ещё» at every width. In the detail pane the action row sticks to the pane's bottom, except while a
sign-in prompt is open in it. On a table
and on the search the dialog and the pane step to the previous and the next row (The Detail
Pane Rule). Equipment stats are
labeled pairs between two Seam lines, the damage first and largest; up to 559px, with five values, the damage takes a row of its own. From 1440px the editor's preview is a
dossier too, with three controls («В список», «Скопировать ссылку», «Поделиться») under
its link state line. «В список», «Поделиться», «Печать» and
«Ещё» are the same four labeled controls on every record surface;
«Изменить» joins for the author; only their place changes up to 999px. Two exceptions. The editor's preview holds its three
controls at every width. A roll result holds three controls in the foot of its card, no
«Печать», and a plain «В список», because the page's gold primary is the roll; «Поделиться»
and «Ещё» there are text alone, «В список» and «Перебросить» drop their icons at 359px and
below, from 601 to 760px and from 1000 to 1120px (a plate of two columns there is narrower than a phone), and up to 760px «Поделиться» leads «Ещё»; on «Вся
база» the three are «Перебросить», «В список» and «Ещё», which holds «Поделиться» first,
because a reroll of one card is the per-card action of a draw. The
copies and «Сохранить себе» live in «Ещё», a `Menu` that opens by the window's room in the
top layer, on a page and in the dialog alike (FEATURES.md "Chrome", the overlay rule).
«В список» is the one
gold primary; an open «Ещё» is not drawn pressed, because gold marks a choice. A label
never gives way to an icon (The Same Label Rule).

**The Head Order Rule.** A page head draws, in this order in the DOM and on the screen:
the heading, the links of the sibling pages where the page has siblings, the help, «Ещё»
with the pin, and the page's primary action at the right end. The pin is an item of «Ещё» at
every width, because a reader sets it once; `/roll/std` offers none while no other page is
pinned, because a press there changes nothing. A page with no siblings has no
links slot, so its «Ещё» follows its heading. From 1000px the head is one row, and where the
row is short the pills wrap inside their own box (the catalog's chips in Russian up to
about 1139px; the four roll pills, «Дополнения ▾» on a second line, in Russian up to about
1029px on a page with the help); from 761px to 999px the pills take the next row, under the heading, the
help, «Ещё» and the primary, so the DOM order is the reading order in each band. A
third level (a table group's books, the homebrew sources) is underlined tabs under the
head; the fifteen supplements (ten took 1331px of tabs, measured 2026-11-07) are one lit tab that opens the table picker's
sheet, and the roll's «Дополнения ▾» opens the roll picker's sheet: one overflow control,
one sheet. Up to 760px a page with siblings reads its heading, not draws it, and the
picker row names the page: the picker, the page's own tools, «Ещё» last (the tables' view
switch, «Новый предмет» on the Items tab; the roll row holds none, because «Настроить»
belongs to the results line). The row sits 8px under the header, 40px tall, 44px on touch, 4px (6px from
601px) above the page's first row, and the picker takes the free width, so «Ещё» holds still
on a switch. The three pages draw one picker face (`--t-small`, two lines at most). The head's geometry follows the band only, never the content: the heading
is constant, so a switch between siblings moves no pill, a row that some contents lack
keeps its reserved space (on «Хоумбрю» from 1000px the Sources, Sets and Rules tabs keep
the Items tab's «Новый предмет» as a hidden, unreachable copy, so the pills wrap at one width
on every tab), late content (a picture, a count) reserves its box, and the
catalog's tab row keeps the height of the tallest group's tabs on every table; the
homebrew sources are not reserved, because they hold the GM's own text (up to 12 names of
80 characters), so `/tables/homebrew` may draw a taller row. From 1000px to 1139px in
Russian the chips take two lines (the rows start at 288px at 1000x720, measured
2026-11-07). The lit link is gold text on a 2px gold underline, with no fill and no check
(The Check Rule), at the weight it has at rest, so lighting it moves no neighbor.

**The Hidden Header Rule.** Up to 760px, and at each width in a window of 480px of height or
less, the whole header leaves on a scroll down and returns on a scroll up, on every page, because a phone reader needs the rows
more than the jobs. It slides in 0.2s, or appears at once under reduced motion. It
is shown at the top of a page, on a short page and after a navigation; a menu, a
sheet, a dialog, a text field or a drag freezes it; a keyboard focus inside brings it back.
The job bar stays on a scroll down; in the short window it goes and comes with the header.
It never leaves the tab order. A focus on a header control keeps the page where it is: the
header's controls carry a negative `scroll-margin-top` that cancels the page's `scroll-padding-top`.

**The Same Label Rule.** A button shows its word. Where space is short the icon goes,
never the word: the five jobs keep their labels at 320px and drop their icons from 761px to
899px, the record dock drops its icons at 340px and below, a roll result's foot where its plate
is narrow (The Dossier Rule), as the picker row's primary does, and «Сохранить в мои списки» /
"Save to my lists" on a players' link at 400px and below. The signed-out account control keeps
«Войти» / "Sign in" at every width. A button with no room for its whole word takes a shorter
one («Ссылка» / "Link" in the editor's phone bar, with a tooltip) or a line of its own
(«Ссылка на фильтры» in the filter sheet up to 480px). Help is a labeled button («Справка» /
"Help"; the catalog's help is named for its panel, «Об этих данных» / "About this data"), an
item of «Ещё» up to 760px. An icon alone is for a universal glyph (dots, close, plus and
minus, arrows, format tools, add to list on a row), with a name and a tooltip. One named
exception: «Заметка» in the owner's list rows from 1000px, because each row repeats the same
word. The account page draws neither the pin nor the help.

**The First-Screen Rule.** At 360x640 and at 1180x720, in Russian and in
English, at scroll 0, the primary content of a route starts no lower than 40%
of the viewport height (256px at 640, 288px at 720); the header counts as a
control above it. At 320x640 and 640x360 the primary content starts in the window, above any
bar fixed to the window's bottom. Named exceptions, measured 2026-12-30: `/roll/std` at
360x640 starts at 312px at most, for the caption over the dice and the rarities on them;
`/s/<token>` on a players' link at 360x640 with its search row starts at 283px, for the line
that says what to do; with a 120-character list
name, which takes three lines at every width, it starts at 357px at 360x640, at 312px at
1180x720 (owner accepted the cost) and at 339px at 640x360, under the job bar's top edge; a GM link, which
says «Ссылка для мастера» under the name, starts at 316px at 360x640 and at 300px at 1180x720;
the owner's list with a 120-character name starts at 347px at 1180x720, because its
full-width head shows the whole name on three lines; and
the owner's list with its folded requests strip and its search row
starts at 304px at 360x640, at 322px at 900x720 and at 355px at 1180x720, because the head
holds the name and the actions over the full width.
From 761px to 999px the rule is checked at 768x1024
and 900x720 too, with two more exceptions: `/tables/*` in a 720px window starts at 291px,
the pills' own row under the heading (The Head Order Rule), held to 294px (measured
2026-11-07, when the supplements' tabs became the picker; it was 334px with their two lines;
owner, 2026-11-05), and `/roll/std` at 304px, the dice in one row over the results (measured
2026-12-30). A design aims at 240px and 270px, so a small face or
line-box difference does not fail the rule. The primary content is the first
roll result on a roll page, the table on `/tables/*`, the item on `/i/` and
`/h/`, the first result on `/search`, the first settings panel on `/account`,
the sheet on `/p/`, the first group head on `/homebrew`, the first card row on
its Sets and Rules tabs, the form in the editor, the first list card on
`/lists`, and the first entry on
`/lists/<uuid>` and `/s/<token>`. Each page marks that element with
`data-primary`, and `tests/app/states.js` ("primary content starts in the
first screen") measures it.

**The Phone-First Rule.** Players use a phone at the table about 80% of the
time; GMs use a laptop about 80% of the time (`PRODUCT.md`, "Users"). The
player surfaces (the shared list, the list page, the item, search, `/lists`)
are designed at 360x640 first, then widened. The GM surfaces (the roller, the
tables, homebrew, print) keep both widths and still pass the First-Screen Rule
on a phone. Every mock and every review checks 360x640 first. Up to 600px, and at every
width on a device whose main input is touch (`pointer: coarse`), every
control a person presses is a thumb target of at least 44x44px (`--thumb`). A control with a box grows its
box; a text link grows its padded box and keeps its line. With a mouse from 601px the small
button is 32px. At every width a target is at least 24x24px or keeps the WCAG 2.5.8 spacing; a link
inside a sentence is the one exception, and a craft or relation line's link counts as one.
From 601px a text control (a bare button, a footer link, the license summary) takes a
24px padded box and gives the growth back, so no line moves. The fold «и ещё N» of a
relation line is the exception: from 601px it keeps the line's height, as the line's links
do, because a 24px box there comes closer than 2px to a badge on the line above ("Badges").
A problem's link in the editor's summary is 24px tall at every width.
Owner, 2026-12-24; sources: Android adaptive app quality, Tier 2 (Touch_Targets), and
Apple's Human Interface Guidelines, Accessibility. `tests/app/sweep.js` and
`tests/app/states.js` cases 109 and 151 hit-test it.

**The 8px Gap Rule.** Two controls that each draw a box (a fill, a border or a field)
stand at least 8px apart on touch, across rows and along a row. The parts of one control
keep their own spacing: a segmented control, a chip group inside `.seg`, a menu, a list
box, the job bar, a stepper. The rows of one list and a text control (a bare button or a
link) are not counted. `tests/app/states.js` case 153 measures it (owner, 2026-12-25).

## Elevation & Depth

Depth is tonal first. Four surface steps (Vault Ink, Vault Ink Deep, Vault Wall,
Vault Wall Lit) and a one-pixel seam do the work, so a plate is read by its
lighter fill and its border rather than by a shadow. Every panel and every card
fills with the same top-down gradient, `linear-gradient(180deg, var(--surface2),
var(--surface))`, which reads as light from above without simulating a source.

There is exactly one shadow token. It lifts panels and cards off the page ground,
and nothing else uses it. Two elements carry their own shadow because they are
not plates: the toast, which floats in the top layer, and the print sheet, which
is paper on a desk. Hover never lifts anything. Hover moves a border to gold.

### Shadow Vocabulary

- **Plate** (`box-shadow: 0 10px 34px -14px rgb(0 0 0 / 85%)`): panels and
  cards, at rest.
- **Float** (`box-shadow: 0 12px 30px -10px rgb(0 0 0 / 70%)`): the toast only.
- **Paper** (`box-shadow: 0 0 0 1px rgb(0 0 0 / 50%), 0 14px 40px rgb(0 0 0 / 45%)`):
  the A4 sheet on screen, removed under print media.

### Named Rules

**The One Shadow Rule.** New work uses the Plate shadow or no shadow. A second
elevation step is a change to the system, not a component decision.

## Shapes

Rectangles with gently rounded corners, at five radii and no more: 14px for a
plate (panel, card, modal, menu, a table or list row, a tile), 9px for a full-size
control (button, search box, number field, focus ring, the skip link), 8px for a
compact control (small button, icon button, a 30px field, a 40px thumbnail), 6px
for a tag and the picture crop frame, and 999px for anything that is one choice in a row
(a chip, a segment, the toast).

Borders are one pixel and a seam color, except where a border states something:
a gold-tinted border marks a filter that has a value, and a border at about 45 per
cent alpha echoes its own tag's hue. A border is solid (The Drop Rule).

A ticked row or tile is lit and neutral: the Vault Wall Lit ground, the
`--muted2` border and the checked box. Never gold, never a one-side stripe (The
Seal Rule: nobody chose a value there, the reader picked a row).

Artwork is square, except the record page and the dialog up to 760px and the roll
card face from 601px, which crop it to 4:3. A record image is `aspect-ratio: 1` with `object-fit: cover`:
96px beside the text on a roll result's row face, full width and up to 420px on a
plate card, 60px in a table row, always over the art well (`--art-well`, `#1d1a27`; the print
card keeps `#0a0810`) so a transparent PNG keeps a ground.

### Named Rules

**The Pill Rule.** A pill means "one of these, choosable". A rounded rectangle
means "a thing". Do not round a card to a pill or square a chip.

**The Drop Rule.** A dashed border means "drop here": it marks a place that takes a
dragged thing, and nothing else is dashed. The app has no such place: the list's drop
mark is a 2px gold line, so the screen draws no dashed border. The print card's 0.4mm
cut border is a cut line on paper, the one exception. `tests/derived.js` ("Dashed means
drop") enforces it. Owner, 2026-11-05; sources: the Scottish Government Design System's
file upload (https://designsystem.gov.scot/components/file-upload) and IBM Carbon's file
uploader (https://v10.carbondesignsystem.com/components/file-uploader/usage/).

## Components

### Buttons

- **Shape:** 9px radius at full size (46px tall, 0 18px padding); 8px radius at
  small size (32px tall, 44px on touch and up to 600px, 0 11px padding, 13px text).
- **Plain:** Vault Wall fill, Seam Lit border, Chalk label at 15px weight 600.
  The default.
- **Primary:** a top-down gold gradient (`#e2b76c` to Seal Gold), an `#e8c27c`
  border, Ink on Gold label at weight 700. One per panel.
- **Hover:** border to Seal Gold and fill to Vault Wall Lit. The primary variant
  brightens by 7 per cent instead. No transform, ever.
- **Pressed and open:** `.on` gives a plain button a gold border and a gold
  label; a primary button darkens to `#c99b52`/`#b8873f` and takes an inset
  shadow. That is the one pushed-in state in the system.
- **Toggle:** gold label on a 45 per cent gold border with no fill. This is the
  filter button once a filter holds a value.
- **Ghost and Danger:** a transparent fill beside a primary action; an Alarm Red
  border with Alarm Red Text for a destructive one, the outlined default.
- **Danger fill (`danger-fill`):** the one irreversible press of a confirm: an
  Alarm Red fill and border with an Ink on Gold label (the error toast's pair,
  about 5.6:1). Its one caller is the account delete's «Удалить навсегда».
- **Icons:** every icon inside a button renders at 15px whatever its own
  attributes say. Dice are the single exception and keep their own silhouette,
  because squaring them makes a d4 look heavier than a d20.
- **Icon and label:** an icon and its label share one center: the control is
  `inline-flex` with `align-items: center`, the icon sits in one square box,
  and one gap separates the two. The icon's center is within 1px of the center
  of the label's first line box (`tests/app/typo.js` measures the pressed switches
  and chips at 360 and 1180).

### Chips

- **Style:** pill, Vault Wall fill, Seam Lit border, Ash Violet label at 13px
  weight 540; at least 44x44px on touch and up to 600px, the label centered.
- **Chosen:** Seal Gold fill, Ink on Gold label at weight 650, for a choice
  that narrows the view, with the `check` icon before the label (The Check Rule).
- **Pressed default:** a chip that stands for no narrowing («Все») takes the
  neutral pressed state of the segmented control below, not gold (The Seal
  Rule).
- **Dice:** not chips and never lit, because a die is an action (The Roll Page Rule).
- **A row with every chip on:** each chip takes the neutral pressed state; a row
  narrowed draws the chips left on in gold.
- **A filter row:** «Все» neutral pressed, then the values; a press from «Все»
  picks one value, the last pick off returns to «Все». This is the model of every
  filter row, the catalog's and search's three kinds included.
- **Hover:** border to Seal Gold, label to Chalk.
- **A filter row in a column or a sheet:** the chips fill each line (`ChipRow fill`), labels
  centered, so a lone chip is a full-width bar and no row is ragged; «и ещё N» keeps its width.
  The filter column and sheet and the roll settings do it; the `/search` kinds row and the
  navigation links do not (owner, 2026-12-30). The roll settings do not stretch from 761 to
  999px, where one line holds two chips and each would read as a large button.
- **Semantics:** a chip that navigates is an anchor carrying `aria-current`; a
  chip that toggles is a button carrying `aria-pressed`. Middle-click keeps
  working on the navigating kind.
- **Sibling links:** the roll modes, the catalog's groups and the four homebrew tabs
  (with their counts, tabular, in `--muted2`) are links in the page head (The Head
  Order Rule), text at 14px weight 600 with no pill and no fill: Ash Violet at rest, Chalk on
  hover, Seal Gold Soft on a 2px gold underline for the current place. Up to 760px the roll's three are one picker in the picker row, and a long name
  takes two lines.
- **Neutral pressed (`Chip neutral`):** the `check` icon before the label, the
  Vault Wall Lit fill, a Chalk label at weight 600 and a lit `--muted2`
  border, the icon and the label on one center. A filter row's «Все» is its
  caller; a picked value chip stays gold.
- **Two-level navigation:** the catalog's group chips in the head row, then the book
  or section of the group as underlined tabs under the head: Ash Violet text, the current tab
  gold text on a 2px gold underline. Each level is a group named for
  assistive technology («Группа», the group's name, «Источник»). The supplements'
  fifteen books are the table picker: one current tab, the open book's name and a chevron,
  that opens the picker's sheet.

### Segmented control

- **Style:** a pill track (Vault Wall, Seam border, 3px padding) holding pill
  buttons at 13px weight 650 with 0.05em tracking. A label stands in the middle of its part.
- **Width, one rule for every page:** from 601px the track ends after its last option. Up to
  600px the track of a field (a form, the account's Display section, the roll settings, a
  note switch) fills the field in equal parts, a long word widening its own part. A grid of
  boxes is the only other form. A toggle of the header or of a toolbar hugs its options at
  every width.
- **Room beside a pressed label:** 5px a side in a field's track and in the tables view switch,
  and a press changes no width: the unpressed option pays for the check in padding. Up to 340px a
  field's track takes a 10px check and 3.5px a side.
- **One line per part:** where equal parts break a label (the editor's «Без ранга», the text
  language, «Линия улучшений»), up to 600px the long part takes its label's width and the others
  share the rest. Where no track fits (the editor's equipment type and «Хват», a tier with six
  options), the field takes the grid of boxes, and up to 340px three boxes stack in one column.
  Up to 340px the editor's form is 10px wider a side.
- **Chosen:** Seal Gold fill, Ink on Gold label, for a choice that narrows the
  view, with the `check` icon before the label (The Check Rule).
- **Neutral pressed:** a mode toggle (the language switch, the tables list or
  grid switch, the print color or black-and-white switch) passes `neutral`:
  the pressed button takes the `check` icon before its label, a Vault Wall Lit
  fill, a Chalk label and a lit `--muted2` border, and no gold. It is the picker
  of a form field too (the homebrew editor, the import's «Если уже есть:», every
  picker of the account's Display section); gold stays for a choice that narrows a
  view.
- Every button carries `aria-pressed`, including the ones whose original did
  not.
- **A long choice:** five options or more in the editor, and its equipment type and «Хват», draw, where no row fits them, as
  a grid of bordered boxes with 8px gaps, not a track: two columns up to 600px and from 800 to
  999px (an odd last box spans both), and for the trait four columns elsewhere. The range keeps
  its track from 601px except from 800 to 999px.
- **In a form up to 600px** two, four and five options of a track hold one row. A list
  row's note switch keeps the same compact insets.

### Cards

- **Corner:** 14px, with `overflow: clip` so a programmatic scroll cannot move
  the contents.
- **Background:** the plate gradient, a Seam border, the Plate shadow.
- **Padding:** 13px 15px 14px, with 8px between rows of content.
- **Layout:** `full` stacks the image above the body, or, as a dossier (the record
  page, the dialog, the editor's preview from 1440px), sets it beside the text (The
  Dossier Rule); `face` is a roll
  result: the picture 4:3 with a fade, the body drawn over its foot, and the row face,
  96px beside the text, wherever the roll does not sit on one line (The Roll Page
  Rule). Its action row is the foot of the same plate.
- **Row:** a table row and a list row are flat: no box, one Seam divider under each and one
  over the first; hover fills Vault Wall. The picture is 60px, and 80px from 761px. A ticked
  row and the row in the detail pane take the Vault Wall Lit fill and a lit `--muted2` line;
  a GM-only entry keeps its box on the Vault Ink Deep ground.
- **Relation lines:** «Получается из», «Улучшается до», the set line and its bonus,
  and the tier ladder draw on the full record card only (`full`: the record page,
  `/h/`, the dialog, the editor preview); `face`, rows and tiles draw
  none. A homebrew name draws the plain bordered badge «Хоумбрю» after it on the same
  line; a catalog name draws none. The full card also draws the tier chip of loot with
  a numeric tier; `face` does not.
- **Grid tile:** two columns up to 600px; the art, the name and a second line
  (the stat line, else the other-language name). A table of more than one
  kind labels the tile with its kind badge where the colored dot used to be;
  hue lives on a labeled badge (The Tag Rule).
- **Art well:** every screen picture (card, row, table tile, list cover, editor
  thumbnail) sits in `ArtWell`: the `--art-well` square with the glyph of the
  record's kind at 42% of the well in Seam Lit, hidden from assistive
  technology. Armor is a shield, a weapon is crossed swords, a consumable is a
  flask, and any other item is a gem (`kindGlyph`). A record with no picture,
  or a broken one, shows the glyph alone; a picture that loads covers it. No
  surface draws a placeholder picture; the color print card draws the glyph
  on a light well (`#ebe7f0`, glyph `#3a3350`).
- **Entrance:** a 0.28s `pop` (10px up, 0.985 to 1) on
  `cubic-bezier(0.2, 0.8, 0.3, 1)`, cancelled under reduced motion.
- **List card:** the lists index's card is the plate with the name, the meta line, up
  to six thumbs and the neutral «Новое в списке (N)» chip inside its link, and its
  actions in a labeled «Ещё: <name>», text alone in the card's top right corner (the name
  keeps clear of it); in the selection mode a pick box takes that corner. No `overflow` clip: the menu opens past the card.
- **Image review:** the page under `tools/artwork/review/` draws this card
  head from the same CSS and label code. A change to it follows
  `docs/artwork.md`, "The card follows the site's card".

### Badges

- **Style:** uppercase 11.5px at weight 650 with 0.07em tracking, 6px radius, on
  a 50 per cent black ground inside a hairline border.
- **Variants:** the five kind hues, plus tier, source, roll number (the UI
  face's tabular figures, Chalk on a Seam Lit border), unique (Ash Violet on Seam
  Lit, like the tier tag; its word says it is a property), and the Hope and Fear pair. Neither the roll number nor
  the unique tag is gold: nobody chose them (The Seal Rule). An own item written
  in the other language than the interface draws a small language tag («EN», «RU»)
  after its row's tags: a hairline box, no fill, no capitals rule. On a roll card face the
  roll number is drawn over the picture of the tall face and hidden on the row face,
  where the results line names the roll.
- **One box:** a badge is an inline block: it never splits across lines, a long label
  wraps inside its border, and in running text it keeps 2px from the lines around it.
- **The default book:** «Core» draws on the full record card only; every other source
  keeps its tag.

### Inputs

- **Search:** full width, 46px tall, a Vault Ink Deep well, a Field Line border,
  9px radius.
- **Number field:** a 46px row holding a monospace input at 19px weight 650
  between two 40px steppers; a lone field fills its column up to 480px (The Stepper
  Rule). Every text and number field is 16px up to 600px, so iOS does not zoom the page on
  focus (the list row's position, price and quantity, the note box, «Взять», the
  add-to-list menu's two fields).
- **Select:** 38px (44px touch), a Vault Ink Deep well, a Field Line border, 9px radius.
  Where the engine can style it, the popup is the menu panel (Surface, `--line2`, 14px
  radius, shadow) with 36px rows (44px up to 760px); the chosen row has the engine's
  check, no gold. «Источник», «Раздел» and «Комплект» open a panel with a search box
  from 8 of the reader's entries.
- **Focus:** border to Seal Gold plus the global 2px ring (`--focus-ring`) at
  offset 0, on the box for a number field or a quantity group. A position field
  inside a row draws the ring inside itself. On the duality fields the border and
  the ring take that die's own color. Forced colors draw the ring too.
- **Placeholder:** Ash Violet Low at full opacity.
- **Disabled:** one opacity, `--disabled-opacity` (0.5), for every control.

### Navigation

- **Jobs:** four real links, «Бросок» / "Roll", «Таблицы» / "Tables",
  «Поиск» / "Search", «Списки» / "Lists" and «Хоумбрю» / "Homebrew",
  each with its icon before the label (the die, the
  table, the magnifier, the list, the wrench), at 14px weight 560 in Ash Violet with a 2px transparent bottom
  border. The lit job turns that border gold and the label Seal Gold Soft. Forced colors keep
  the current place visible: its underline takes `Highlight` and the others `Canvas`.
  «Бросок» stands for the eighteen roll pages and opens the last one of the tab. «Списки»
  carries a gold count of new purchase requests, «99+» past 99.
- **Job bar:** up to 760px the jobs are one bar fixed to the window's bottom on the header's
  ground: one row of columns, a 20px icon over a 13px label, 56px and the safe area, the lit
  job under a 2px gold line at the top. A selection bar, a dock or the editor's bar takes
  its place, so a phone draws one bar. A label that does not fit, at a large text size or in
  a window under 301px, moves to a second row and is never cut.
- **Picker row:** up to 760px the first row of `main` on the eighteen roll pages, the
  tables and «Хоумбрю», 8px under the header (the one picker face above). On a roll
  page the picker names the mode («Обычные правила ▾»); it opens a sheet titled «Бросок»
  with the three own modes, the caption «Дополнения» and the fifteen supplements, 44px rows,
  the open one gold with `aria-current`, the body scrolling at a short window. From 761px
  the same four controls are the page head's links after «Бросок»: «Обычные правила»,
  «Альтернативные таблицы», «Вся база» and the button «Дополнения ▾», which shows the open
  supplement's name and opens the same sheet, centered. The lit one takes the gold underline
  of the current place.
- **Header:** sticky, translucent, blurred, with a one-pixel seam under it, one row of 63px.
  The DOM order is the brand, the language switch, the account control, then the jobs from
  761px, which the row draws after the brand, so the Tab order there differs
  from the visual order (WCAG 2.4.3).
- **Brand:** the vault die - a d12 decagon in Seal Gold with a Seal Gold Soft
  face and a keyhole cut through it, with a 35 per cent gold drop shadow -
  beside a two-line wordmark: «Лут» in Russian, «Loot» in English, over
  «DAGGERHEART». The wordmark follows the language in the header only; the tab
  title and the manifest keep their names. At 340px and below, or 21.25em (so a larger text
  size hides it on a wider phone), «DAGGERHEART» is not drawn. The same mark is the favicon, the
  app icon and the share cards' mark (`docs/artwork.md`, "Icons").
- **Account control:** 8px after the language switch, on the switch's own
  track - a person glyph and «Войти» signed out, a gold-soft initial in a
  circle with a chevron signed in, with the gold ring on the account page and while
  its menu is open.

- **List head:** `/homebrew` draws the catalog's: up to 760px the picker row (the shared
  picker face) with the `h1` read, not drawn; from 761px the head with the four tabs as links with their
  counts, «Ещё» with the pin, and the primary.

### Filter chips and the count line

- **Catalog:** the filters are a 250px column beside the rows from 1000px,
  sticky under the header and scrolling inside itself, and a sheet
  below it. Each row is «Все» (the neutral pressed default) and the value
  chips; a picked value is gold. No pill row at 360px or in the mid band: the
  count line under the search row names the chosen values in text, cut to one
  line, and the count, never cut.
- **Own items:** `/homebrew` draws the catalog's column and sheet and no pill row
  at any width.
- **List pages:** both list pages draw the filter as the sheet at every width
  (`ListFind`), and the count on the page's meta line («Показано 3 из 14»), not
  on a line of its own. No pill row draws anywhere.

### Sheet

- `Sheet`: a native `<dialog>` opened with `showModal()`, `min(100%, 560px)` wide and
  centered, at most `min(85dvh, 640px)` tall. Up to 760px it is attached to the bottom with
  its top corners at the plate radius; from 761px it sits in the middle of the window with
  four round corners and the plate shadow, the record dialog's shape and place, so every
  modal from 761px has one shape (owner, 2026-11-06). Its head (the title, the caller's
  controls, «Закрыть» with the close icon) and its foot stay; the body
  scrolls. No grab handle: nothing drags it. Its callers: the filter sheet (the
  catalog below 1000px, both list pages at every width), the table and tab
  pickers, the bulk move, the list page's «Цены выбранных», the editor's
  preview and the share page's add sheet.
- Every modal draws one scrim, `--scrim` (`rgb(6 4 12 / 78%)`), and no blur: the dark veil
  already parts the modal from the page, depth stays tonal, and a blur of the page costs a
  phone a frame for no meaning (2026-11-06).
- The crop dialog takes the sheet's shape and place at every width and keeps the window's
  height, which its square stage needs on a landscape phone. Under 481px of height from 600px
  of width its stage stands on the left and the zoom and the buttons on the right, so «Готово»
  stays in the window.
- The record dialog has the sheet's look up to 760px and is not a `Sheet`: one
  element at every width, so a window that crosses 760px remounts nothing. «Ещё» is
  a `Menu` at every width, in the dialog too. Both close with `DialogClose`.

### Selection bar

- `SelectionBar`: one shape on every list page, pinned to the bottom of the
  screen on a page of any length (fixed; the footer keeps its height clear under the
  page, 2026-11-06), the header's translucent ground (`--sticky-bg`) under a `--muted2`
  top border and a blur; no gold ground. From 761px: «Все», a tri-state box with its label
  always visible, the polite summary («Выбрано: N»), the page's actions and «Снять
  выделение» last; where they do not share a line, the actions take the second. Zero ticks:
  the actions off, the clear on.
- Up to 760px the bar is one row of at most 72px: the count with the total under it, the
  page's one main action and «Ещё» with the rest, «Снять выделение» its last item. The total
  wraps and is never cut; under 360px it is the first, inert line of «Ещё», because the cell
  has no room for it. «Все» stands above the rows (`SelAll`), in the place of «Выбрать».
  The owner's list bar holds «Печать» of the ticked entries, before «Скопировать текст», and
  its removal reads «Убрать (N)», because an undo returns it.
  The main action is gold where it is the page's next step: «В список» on the tables,
  the search and own items, «Сообщить, что беру» on a players' link. «Цены» of the owner's
  list and «Скачать JSON» of `/lists` are plain.
- The owner's list page and the lists index draw their own bars in the same place
  (`app.pageBar`).
- The add-to-list menu is a popover at every width, headed «Списки» with the record's name
  under it, a neutral row per list with a check where it holds the record and its count in
  words. «В список» draws the check in place of the plus while a list holds the record, and
  its name says so. A panel a bar action opens is a `Sheet`, because the bar is pinned and a
  panel under it would grow past the window.
- The share page's add is such a panel (`AddSheet`, signed in): «В список» is a primary
  button with the caret and `aria-haspopup="dialog"`, and it opens a `Sheet` of one layout at
  every width. The lead says what is added; the field «Список» draws the menu's rows open
  (`ListRows`, one choice, the check and no fill, C61) in a box that scrolls inside
  `min(30dvh, 340px)`; before a choice a line says to choose and «Добавить» is off. After
  a choice the summary and its warning line (the warning color, because a held line blocks
  nothing) come into view above the foot, then two independent folds, closed at each
  opening, each panel under its own button: the table (four columns up to 600px with the
  price under the name, five from 601px) and the two copy toggles (44px targets on touch and up to
  600px). The foot is a ghost «Отмена» and the primary «Добавить», last. The other pages
  keep the one-press menu.

### Compact row

- Up to 760px a list entry is one press target of about 77px: the 44px picture
  with the true list number on a plate at its foot, the name at 15px in the serif
  on up to two lines, the meta line at 13px (the kind badge, the price or another
  book's tag, the note and GM-only marks), one 13px line cut with an ellipsis (the stats of
  equipment take up to two), and a 20px chevron. In the selection of a players' link the
  press ticks the row, and no chevron draws. The whole body is one `<button aria-expanded>`; a press unfolds
  the full row under it. Unfolded, the head drops its one line and the full row
  shows each fact once.
- The quantity is a target apart from the button: a 44x44px field on the
  owner's page, the text «×2» on `/s/`, laid on the body's reserved last column.
- On `/s/` a folded row with a players' note adds one cut line under it: the eye, «Для
  игроков:» and the text without its formatting. It replaces the note mark; a GM note alone
  keeps the mark, and the owner's page keeps the mark.
  No remove control on the folded row: removing is in the unfolded row's «Ещё».
- The rows are flat ("Cards", "Row"). The drop mark is a 2px gold line on the divider.
- A search result up to 760px takes the same lower badges, and its book as plain text.
- The unfolded owner's row up to 440px draws its two fields and «Заметка», «Ещё» in two equal
  columns, 16px apart.

### Forms

- A choice of up to five options holds one row; its width follows "Segmented control".
- A field is `FormField`: its caption, the control, its error line. An optional
  field carries the muted word «необязательно» after the caption, outside the
  `<label>`; a required field carries no mark, and no legend explains marks.
- A field's error is its own sentence that names the fix. The summary at the top
  of a form names the field first.
- A field has no «?» unless it states a constraint of the site and has no room
  for a caption (`FEATURES.md`, rule 15). A caption under a field states a fact
  the person must know before typing, at the data size in Ash Violet.
- The editor's sticky bar: the buttons of a long form stick to the
  bottom of the window at every width, on the Vault Wall ground under a Seam top border, with
  the safe-area padding; a window of 480px of height or less leaves them in the flow. From
  761 to 799px, where the preview stands under the form, the bar also holds «Предпросмотр». It holds
  one gold button. A menu may hold a single danger action where the bar has no
  room: a danger button in a sticky bar invites a mis-tap.
- The preview sheet: up to 760px the live card moves from the column into a
  `Sheet`. The card draws in one place per band, never twice.

### Empty state

- `Empty`: a plate with a Seam border (`--line`) on the Vault Wall ground (`--bg2`),
  `--gap-plate` (16px) under the block above it on every page - twice a chip row's gap, so
  it reads as the next block. Beside the filter column the column and the plate share that
  top. The catalog adds the kind glyph in its art well (the only picture), the heading
  «Ничего не найдено», one cause sentence and a primary reset while a filter is chosen. Every
  nothing-found plate has that title; on the search page, the own items and both list pages it
  has the glyph and a primary button, and the lists, sources, sets and rule cards draw the title
  alone. In a
  window of 480px of height or less the glyph goes and the plate is tighter, so its button is
  in the first screen.
- A search's start state: the glyph, a title («Какую добычу ищете?»), one sentence and example
  queries as chips; the syntax lives in the examples, not in an instruction.
- A search's nothing-found state: the cause (the query, the picked kinds or both) and
  one reset («Сбросить фильтры» or «Очистить поиск»). A plate holds one primary at most.
- A signed-out page that needs an account draws `SignInPrompt`: the plate with the kind
  glyph, the lead and one «Войти». A prompt that answers a press is the compact or boxed form.

### Error page

- `ErrorPage`: the cause as the page's `h1`, one sentence that names the address or
  the way out, the actions with the primary first. No icon and no plate: the heading
  already says what happened. Exception: a joke heading (the Ranger, the Rogue) names no
  cause; the sentence under it holds the cause, and the status region says both.
- It covers every page-level failure: an unknown address of this build
  (`NoPage`), a missing record (`NoItem`), a retired print link, a failed print set
  read (primary «Повторить»), the editor's missing item and a page that threw. The
  page's name stays in the tab title.

### Toast

- **Style:** a fixed plate 26px off the bottom, centered, and 26px above the selection
  bar, a dock, the editor's bar or the job bar while one shows; inside a modal up to 760px,
  26px above the record dialog's dock or the sheet's foot: Vault Wall fill, a
  1px Ash Violet Low (`--muted2`) border, Chalk text, `--r` corners and the
  Float shadow, entering on a 0.2s rise. No toast is gold. The error flavor is
  the Alarm Red fill with Ink on Gold text (about 5.6:1). The action flavor
  holds a Vault Wall Lit button with a Seam Lit border, 44px tall on touch and up to 600px.
- **Width:** as wide as its text, at most the line measure (The Measure Rule) and the
  window less 16px a side; a long
  name wraps inside it, so it stays a few lines high at 360px.
- **Time:** The Reading Time Rule.
- **An action that opens a sheet** (`open`: the accepted request's «В список») never takes
  the focus when the toast appears. The press parks the toast: it leaves the slot while
  the sheet is open, keeps the time it had left, and returns with that time and the focus
  on its button when the sheet closes with no add; an add, or another toast with an action,
  drops it. Pressed inside the record dialog, it closes the dialog first.
- It is a `popover="manual"` element so it survives the inertness of a native
  `<dialog>`, and it is `display: none !important` under print. It carries `role` and
  `aria-live` at all times; an idle toast stays in the accessibility tree as a clipped 1px
  box with no border, shadow or motion, so a screen reader hears its first message. It rises above an open menu or popover that reaches the bottom 80px of
  the window (`--overlay-clear`).

### Signature component: the print card

The second world. A print card is 63x88 mm of white paper inside a 0.4mm dashed
`#c9c4d2` cut border, nine to an A4 sheet in a 3x3 grid with 2mm gutters and
14.5mm by 8.5mm sheet margins. Inside, the card is a container-query system:
every dimension is written in `cqw`, so the composition scales with the card
rather than with the viewport. The artwork fills a square region at the top,
masked to fade at both edges, over a blurred and darkened copy of itself. A
color card with no picture draws the kind glyph in dark ink on a light well,
where Figma node `714-42387` leaves blank paper. The
tier plate and the burden mark sit at fixed `cqw` offsets; the burden mark draws
the node's hands with fingers. The card is set in Source Sans 3: the rules text
starts at 4.0cqw (7.1 pt) on the standard card and 4.6cqw (5.7 pt) on the compact
card, and stops at 2.6cqw and, on the compact color card, 3.7cqw (4.5 pt); four
catalog cards go under that floor (`DEBT.md` D131). Compact black-and-white text
shrinks to 2.6cqw before it is cut. A list item prints an en dash. The bottom
line holds the source alone, right-aligned in the whole width. When the picture
gives way to a long text, the text moves up to just under the marks drawn over the
art, and no mark covers a tag or the name: text still cut at its floor there goes
under the floor, a named shortfall (`FEATURES.md`, "Print"). Text is fitted by
measuring the rendered box, which is why reduced motion sets transition duration
to `0s` rather than removing transitions: a zero duration still applies the end
state on the same frame, and the fitting routine reads layout back immediately.
In black and white the rules text also grows into the space the picture would
have taken, to a cap under the name's size. An opt-in compact sheet lays
sixteen cards at 44x63 mm in a 4x4 grid with the same 2 mm gutters and 19.5 by
14 mm margins, in either layout; the card is the same composition at 70%,
apart from its rules text, which starts and stops at its own sizes.
Small text has a paper floor under its `cqw` size, `max(<design>cqw, 4.5pt)`
for labels and the tier word and 5pt for values and numbers, so a field over the
floor keeps its Figma size. The weights step down from 900 (the name and the tier number)
through 700 for numbers and 600 for strip values to 500 for labels. The
damage strip's cells sit between the ribbon's own dividers and ornament
lines, so the ribbon frames every label and value instead of crossing it.
Labels print in tracked capitals and values as the data writes them, so case
tells the two apart. Each threshold arrow grows from its box's right notch:
a dark arrow in a gold rim that continues the frame in color, a solid black
arrow in black and white.

The card prints in its own paints, named in the frontmatter: paper white and ink black,
Figma's tier-tag gold (`#fcec9c` to `#edc659`), the die (a `#d09101` rim over
`#fefbd5` to `#f7ef83`), the threshold strip's `#75788a` line and its 2.4cqw corners.
None of them is a screen color.

Color and black-and-white are two distinct layouts, not one layout with the
color removed. The vectors the two layouts share in shape (the tier banner, the
threshold box, the ribbons, the dice) are drawn inline from the exported files'
paths and take each layout's paints from `card-vectors.css`; the editor's
preview draws the card larger by multiplying its `mm` and `pt` values, never by
a transform.

### Named Rules

**The Row Text Rule.** A row's text takes the free width of its row: a description is cut
only when it is longer than its clamp, never while width remains. The cap of 70ch went
because a 1440px `/search` row was 54% empty (measured 2026-11-05). It is the row class of
The Measure Rule: a clamped snippet with no measure. The clamp is three lines up to
600px and from 1000px, and two lines between; a cut always has one press to the whole,
the record. From 1000px the description's line height is 1.55, so a long second line has
room for the eye's return. Rows stay one column at every width, and the layouts from 360px
to 760px do not change. Owner, 2026-11-05.
`tests/app/states.js` case 106 measures it: at most 16% of described rows clamp, and the
long rules text of the Vault of Ages, the `/s/` rows and the `mt` weapon rows is logged,
not counted (owner, 2026-12-10). From 1440px the tables and `/search` are logged too: the
rows are narrower beside the pane, which shows the whole text (The Detail Pane Rule). The ceiling was 15% until the longer RU rest wording
(`docs/specs/I18N.md`, "Rules") put 15.33% of the searched rows over it (owner,
2026-12-22).

**The Detail Pane Rule.** From 1440px, in a window over 480px of height, `/tables/*` and
`/search` show the picked record in a pane at the right of the rows in place of the dialog:
420px wide, sticky under the header, as tall as the window leaves, scrolling inside, with the
record's action row stuck to its bottom. Its head
holds «N из M», previous, next and «Открыть страницу»; its body is the dossier with the
picture above the text, at most 200px tall. No record opens by itself, and before the first
press the pane says what a press does. The address does not change, the pane is no layer for
Back, and a mouse press leaves the focus on the row; a keyboard press moves it into the pane
and Escape returns it. The row of the shown record is lit (The Seal Rule). Below 1440px the
dialog holds the same previous and next. The stats are one sentence at every width.
`tests/app/states.js` case 154 measures it.

**The Field Measure Rule.** A search box is at most 720px from 761px, and the controls of
its row follow it on the same line; up to 760px it takes the row's free width. The measure is
for the box alone: a plate takes the content width, so two plates of one page have one width
(owner, 2026-12-30). Source:
Android adaptive app quality, Tier 2, UI_Secondary_Elements
(https://developer.android.com/docs/quality-guidelines/adaptive-app-quality/tier-2).

**The Stepper Rule.** A lone number field fills its column up to 480px: «-» at its left
edge, «+» at its right edge, the value centered between them, 46px tall; a button at its
limit is disabled, and the value stays a text field. A field in a row with its button
keeps its content width. Owner, 2026-11-05. Source:
https://playbook.ebay.com/design-system/components/numeric-stepper.

**The Escape Rule.** Escape undoes the last layer a person opened: it closes a menu, a popover,
a sheet or a dialog, and only that on its press. With no layer open, in a selection it clears
the ticks, and at 0 ticks it leaves the selection mode where the page has one; an open
«Настроить» folds. The focus stays on its control, or goes to «Выбрать» when the mode ends. A
text field that holds text takes its own Escape first. Source:
https://developer.android.com/docs/quality-guidelines/adaptive-app-quality/tier-2
(Keyboard_Exit). `tests/app/states.js` case 125 measures it; the rule's home is
`FEATURES.md` "Chrome".

**The Check Rule.** Every pressed chip and segment draws the check before its label, a
gold pick and a neutral default alike: gold says "this narrows the view", the check says
"this is on". A pressed chip or segment keeps its unpressed width: it gives up in padding what
the 13px check and its 4px gap take, so a press moves no neighbor (the grid forms have fixed
columns). A state never rests on color alone. A link chip marks a place and draws
none: the sibling links of a page head, the tabs and the table chips show the current
place by their underline and by `aria-current`, and a navigation does not
look like a toggle. The table picker sheet's group chips up to 760px are the same table
chips: the shown group takes the underline and `aria-pressed`, and no check (2026-11-06). Sources: https://developer.android.com/develop/ui/compose/components/chip,
https://developer.apple.com/design/human-interface-guidelines/accessibility.

**The Reading Time Rule.** A toast stays long enough to read twice: 4000ms for a notice,
7000ms for an error or a toast with an action, 10000ms for one that carries an email
address or more than 80 characters, in either language. Every toast holds while a pointer,
a finger or the focus is on it, and runs on with the time it had left. A notice said while
an error or an action toast shows waits for it; the new-request toast waits behind every
other one. A retry press, and a list create after a refused name, closes the error it
answers, so its result never waits behind
the old failure (the Clarity Rule). The toast floats above the selection bar. Owner, 2026-11-05; sources: Flutter's
`SnackBar.duration` (https://api.flutter.dev/flutter/material/SnackBar/duration.html) and
Apple's Human Interface Guidelines, Accessibility. `tests/app/states.js` case 108 measures
it.

## Do's and Don'ts

### Do:

- **Do** spend Seal Gold only on the chosen thing: a picked chip, the current
  tab, a focused control, the main action of a panel.
- **Do** take a text size from the ten type tokens and depth from the four surface
  steps, the one-pixel seam and the Plate shadow; add a new step to `tokens.css`
  and `tests/app/typo.js` in the same change when one is truly needed.
- **Do** set a roll number and a stat line in the UI face's tabular figures,
  and a value a person types or counts in the monospace face.
- **Do** keep the five kind hues on badges alone.
- **Do** span the page with `var(--wrap)` and nothing else.
- **Do** let the global `:focus-visible` ring reach the control. Override
  `outline-offset` alone, and only where clipping proves it necessary.
- **Do** grow touch targets at 600px rather than shipping a pointer-sized target
  to a phone.
- **Do** weigh each control against the real use cases: consistent with the sibling
  pages, a sensible default over a control, one form over two modes, and a departure
  only for a use case the existing pattern cannot serve (owner, 2026-12-03).

### Don't:

- **Don't** drift toward a neon dark mode: no saturated purple or cyan glow, no
  gradient text, no colored drop shadow. The ground is violet, which makes this
  a short slide, and the palette's restraint is what keeps 1748 records legible.
- **Don't** drift toward a SaaS dashboard: no generic blue accent, no oversized
  rounded cards, no illustrated empty states (the only picture an empty state
  draws is the kind glyph in its art well), no marketing gradient. The density
  these tables need is the opposite of that language.
- **Don't** add a second shadow step, a third system breakpoint, or a sixth
  radius.
- **Don't** move a control on hover. Hover changes color and border, never
  position or scale.
- **Don't** link a font service or load a font from another origin. The one
  UI face comes from the build's own `/assets/`.
- **Don't** put a kind color on a row, a card border, or body text.
- **Don't** translate a book name: «Core» and «Hope & Fear» stay Latin in
  Russian, on chips, tabs and tags.
- **Don't** set white text on a gold fill. Ink on Gold is the only text color
  there.

## Proposed rules

These candidates come from official design guidance (owner, 2026-11-05); re-checked against the
shipped rules on 2026-11-06, when the owner had said yes to none of them. None is a rule yet: each needs the
owner's yes, its code and its check in the batch that builds it. A reviewer may cite one as a finding with its
source.

| Rule | Source | Draft | Check | Built by |
|---|---|---|---|---|
| The Tablet Screen | https://developer.android.com/docs/quality-guidelines/adaptive-app-quality/tier-2 (test devices) | The First-Screen Rule adds 1024x640, Russian and English, as a third viewport: logged first, then asserted route by route at 256px. | `FIRST_SCREEN` gains the viewport with logged rows; each route past 256px is named to the owner | a later task |
| The Error Line | https://developer.apple.com/design/human-interface-guidelines/accessibility ("Minimize use of time-boxed interface elements") | An error that a person must act on is also a line on the page, not a toast alone. | an audit of the error toasts of `FEATURES.md` rule 2, each with its page line | a later task |
| Window size classes | https://developer.android.com/develop/ui/compose/layouts/adaptive/window-size-classes | Not proposed: the project's 600, 760 and 1000px steps follow the same principle; the detail pane uses the 1440px step of the editor's preview. | - | - |
| A step of ten | https://developer.apple.com/design/human-interface-guidelines/steppers | Not proposed: a Shift-press step of ten is a shortcut with no label (The Clarity Rule). | - | - |
| A 24px gutter | https://primer.style/product/getting-started/foundations/layout/ | Not proposed: from 1280px a 24px gutter would move every number of the 1440px column for 8px a side. | - | - |

## Notes

Kept exceptions, each with its reason (checked 2026-11-06):

- **Detector:** `impeccable detect --json --no-inline-ignores app/src` reports nothing; the
  config holds no ignore and no source holds an `impeccable-disable` comment. Every literal it
  would flag is a frontmatter entry: the primary button's gold steps, Chalk Soft, the crop
  grid, and the print card's paints and corner.
- **`404.html`:** the host's script-free not-found page keeps the system face and draws no die
  mark. A self-hosted face there needs its own `@font-face` path outside the build's hashed
  assets; the page holds a heading, a cause and two links in each language.
- **Static pages:** `/pages/*.html` (install, privacy, terms, ai, developers, in each language) keep the system
  face for the same reason: `tools/build-pages.js` writes them outside the Vite build and does
  not know the hashed woff2 name (owner, 2026-11-06). Their links of their own line, and the
  links of `404.html`, take the target size of The Phone-First Rule.
- **Header order:** from 761px the Tab order differs from the visual order (Navigation,
  "Header").
- **Capitals:** every `text-transform: uppercase` outside the print card and the badge is a
  field caption, a column or section label, the ladder and relation labels or the brand line,
  inside The Capitals Rule; no control label is set in capitals. The account button's
  initial (`Shell.svelte` `.ini`) is one letter in capitals, not a label.
