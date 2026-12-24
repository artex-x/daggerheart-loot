# UI/UX and visual review: synthesis

This report joins five independent studies and gives one recommended order of work. It changes no code.

## Verdict

The app is stable and consistent. No study found a P0 problem. The weak points are these:

1. **The app loses the reader's place.** Back, search text and roll results are not kept.
2. **The important thing is not the loudest thing.** The roll action, the stat line, the list name and "tell the owner" are weak.
3. **Phones, tablets and short windows get a smaller version of the desktop**, not their own design.
4. **Lists, the main reason to sign in, have no place in the navigation.**

Heuristic scores: 27/40 (flows study), 28/40 (visual study).

## Should the usability standards increase?

Yes. Keep WCAG 2.2 AA. The current bar does not measure speed, continuity or the main action, so the tests pass while users meet these problems.

| New rule | Now | Gate |
|---|---|---|
| Back closes the top dialog or sheet | No rule | Browser state case |
| A return to a page keeps the query and the roll result | No rule | Browser state case |
| Each roll page, record and empty state shows one main action on the first screen | First-screen rule checks content only | Sweep |
| The first-screen test includes 320x640 and 640x360 | 360x640 and 1180x720 | Sweep |
| Touch controls are 44 px on each touch device, at any width | 40 px, only up to 600 px | Sweep target floor |
| Interaction time: 200 ms on desktop, 500 ms at 4x CPU slowdown | No rule | Timed browser case, warn first |
| Result counts and "nothing found" are announced (WCAG 4.1.3) | In AA, not checked | Component test |
| Forced colors keep the current state visible; 320 px is swept | Partly | State case, sweep row |
| Smallest text 13 px, sizes in rem, player text at 7:1 contrast | 11.5 px, px, 4.5:1 | `app/typo`, `app/hues` |

## Coverage and limits

- 592 screenshots: 37 pages, 12 sizes in Russian (320 to 1920 and 640x360), 4 sizes in English. No page scrolled sideways.
- Signed-in flows ran on the test build with its fake backend and seeded users.
- I checked two findings myself in Chrome: the Back problem and the 0 px row gap. The other findings rest on the studies.
- **Not checked:** real provider sign-in, real server errors, two users at the same time, real phones, iOS Safari, touch gestures, screen readers, paper output.

## Findings

"Studies" shows how many of the five found the item independently.

### Wave 1: defects and small changes (recommended first)

| # | Finding | Studies | Effort |
|---|---|---|---|
| 1 | Weapon and armor rows from 1440 px have no gap between picture and name (verified) | visual | S |
| 2 | Back with a record dialog open leaves the page (verified) | flows | M |
| 3 | Search text and roll result are lost after Back or a tab change | flows, copy | S-M |
| 4 | A shared list shows book numbers on desktop and positions on phone; two rows can both be "No. 1" | flows, copy | S |
| 5 | Search and filter results are silent for screen readers | a11y | S |
| 6 | An empty owned list shows only "Add your own item" | visual, responsive | S |
| 7 | The editor cuts the item name at 320-360 px | visual, responsive | S |
| 8 | Phone hides the notes that the GM wrote for players | flows | S |
| 9 | Forced colors show all tabs as current; carets become squares | a11y | S |
| 10 | Unclear copy: "Choose a grip", "apply" for "accept", long request text, two search fields with one name | copy | S |

### Wave 2: phones, touch and main actions

| # | Finding | Studies | Effort |
|---|---|---|---|
| 11 | Tablets and landscape phones get 26-32 px controls | responsive, a11y | M |
| 12 | The record page puts "Add to list" below the first screen on phones | responsive, visual | M |
| 13 | The header is 152 px at 320 px (24% of the screen) | responsive, a11y, visual | S |
| 14 | "Tell the owner I take this" is five steps deep on a phone | flows, copy | M |
| 15 | The core roll page has no visible main action and shows a result before a roll | visual, copy | M |
| 16 | Short windows (640x360) show no name and no action | responsive, visual | M |
| 17 | The editor has no Save in reach from 761 px | responsive | M |
| 18 | Long tables react slowly on a slow phone: grid switch 3.6-4.2 s, filter and search about 1 s (lab estimate) | a11y | M |

### Wave 3: structure and visual redesign

| # | Change | Studies | Effort |
|---|---|---|---|
| 19 | Add "Lists" as a fourth destination; on phones use a bottom bar | flows, copy; bottom bar also responsive, a11y | L |
| 20 | Visual direction "Vault Index, lit": more value contrast, a display face for names, a stat block, flat rows | visual | L |
| 21 | List and detail side by side on wide screens | visual, responsive, flows | L |
| 22 | Owner list: full-width head with the list name, quiet quantity and price fields | visual | M |
| 23 | Text colors and type scale in rem | a11y, visual | M |

Smaller items (about 20 P3 findings) are in the study files.

### A difference of opinion

The flows study says that "Add to list" must never remove an item. The menu shows a check mark, works as a checkbox and offers undo. My recommendation: keep the toggle and rename the menu to "Lists". The trade-off is that a second copy still needs the list page.

## Decisions that this review challenges

Each needs your yes. Nothing changes without it.

| Decision | Recorded reason | Recommendation |
|---|---|---|
| Three header jobs, no Lists, no bottom bar | A bottom bar is a second navigation model; a signed-out tab only asks for sign-in | **Change.** The bar replaces the job row, and the signed-out page can explain lists |
| A roll mode starts at row 1 on each visit | No number must cross between modes | **Change** for Back and tab return only |
| Thumb size follows the width, up to 600 px | Phone first | **Change** to input type |
| Two breakpoints, no other | A small, predictable system | **Add** one height rule |
| Search text is not persisted | Filters are shared by link | **Keep** the rule; hold the query in tab memory |
| A shared row shows the book number | One term for the roll number | **Change** on lists |
| A die is plain; gold marks a choice | A die is an action | **Change**: the main action must be visible |
| Same Label Rule (no icon-only control where a label fits) | Clarity | **Keep**, unless you want the owner list redesign (22) |
| Each print needs sign-in | One print path | **Keep** for now; this is the weakest challenge |

No study asks to change a product law in `CLAUDE.md`.

## Visual direction

- **A (recommended): "Vault Index, lit".** Dark theme, one gold accent, stronger contrast and hierarchy. The art is painted for dark grounds. Trade-off: less distinctive.
- **B: "Card table".** A warm light theme that matches the printed card. More distinctive, but it needs a second dark theme and doubles the visual test matrix.

Tokens and key screens are in `studies/visual.md`.

## Study files

- `studies/flows.md`
- `studies/responsive.md`
- `studies/visual.md`
- `studies/a11y-standards.md`
- `studies/ia-copy.md`
