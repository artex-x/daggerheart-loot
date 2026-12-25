# ux-review study: information architecture, copy, RU/EN parity, onboarding

## Verdict

The interface text is careful, and most empty and error states give a cause and a next step.
The weak part is the structure. A first-time player does not learn what a page is for.
The action that a player needs most on a shared list is hidden on a phone.
The same entry of a shared list has a different number on a phone and on a laptop.
Lists, the main reason to sign in, have no place in the navigation.

Usability standards: raise them. See "Proposed standards".

Count: P0 0, P1 4, P2 10, P3 5.

Screenshot names below are relative to `scratchpad/flows/` unless the name starts with `shots/`.

## P1

### P1.1 A shared list shows two different numbers for one entry

- Screen: `/s/<token>`.
- Current: from 761 px a row shows the roll number of the record in its book table, as «№ 1».
  Up to 760 px a row shows the position in the list. «Зелье Быстрого Шага» is «№ 1» on the laptop and «4» on the phone.
  On the laptop two entries are «№ 1», and equipment has no number.
- Proposed: show the list position at all widths, as on the owner list page. Remove «№ N» from `/s/` rows.
  No new string.
- Why: a GM says "take number 4". A player on a different device cannot find it.
- Evidence: `d-share-player.png`, `m-share-player.png`, `d-list.png`;
  `app/src/components/TableRows.svelte:141` (`entry.n ?? it.roll`), `SharedListPage.svelte:555` and `:506-509` (`posOf`).
  It is specified: `FEATURES.md`, "Tables and search". See C2.
- Effort: S.

### P1.2 The player cannot find how to tell the owner what they took

- Screen: `/s/<token>` on a phone.
- Current: the page shows a list name, «10 позиций · Обновлено 3 дня назад» and the button «+ Сохранить себе».
  No text says what the reader can do. To send a request, the player presses «Выбрать», ticks a row,
  opens «Ещё», then presses «Отправить запрос владельцу» / "Send a request to the owner".
- Proposed:
  - One line under the title. RU «Отметьте, что берёте, и сообщите владельцу. Вход не нужен.»
    EN "Tick what you take and tell the owner. No sign-in needed."
  - Primary button on the page: RU «Взять предметы», EN "Take items". It opens the selection mode.
  - In the bar, the primary button after a tick: RU «Сообщить, что беру», EN "Tell the owner I take these".
    Move «В список» to the secondary place for this page.
  - «Сохранить себе» becomes secondary.
- Why: the player on a phone is a primary user (`PRODUCT.md`). The current primary action copies the list,
  which needs sign-in. The request needs none.
- Evidence: `m-share-player.png`, `m-share-select.png` (bar shows «В список», «Печать», «Ещё»);
  `app/src/components/SelBar.svelte:254-287`. See C5.
- Effort: M.

### P1.3 Lists have no entry in the navigation

- Screen: header on all pages.
- Current: the header has «Бросок», «Таблицы», «Поиск». Signed in, «Мои списки» is in the menu behind the account initial.
  Signed out, no control leads to `/lists`. The first sign of lists is «В список», then «Новый список» with «нужен вход».
- Proposed (restructure):
  - Fourth job: RU «Списки», EN "Lists".
  - Up to 760 px, one bottom tab bar with «Бросок», «Таблицы», «Поиск», «Списки» replaces the job row under the header.
    It is one navigation model, not a second one. The header keeps the brand, the language and the account.
  - From 761 px, the four jobs stay in the header.
  - `/lists` gets the tabs RU «Списки» and «Мои предметы», EN "Lists" and "My items".
    The account menu keeps «Аккаунт» and «Выйти».
  - Signed out, `/lists` explains the value. RU «Соберите находки в список и отправьте игрокам одной ссылкой.
    Список хранится в аккаунте. Броски, таблицы и поиск работают без входа.»
    EN "Collect finds in a list and send it to your players as one link. The list is kept in your account.
    Rolls, tables and search work without sign-in."
- Why: the list is half of the product promise (`PRODUCT.md`, "Product Purpose"), and players use it as an inventory.
  A GM mid-session needs two presses and must know where to look. The bottom bar is also in thumb reach
  and returns the space of the second header row.
- Evidence: `m-acc-menu.png`, `m-out-add.png`, `m-lists-out.png`; `app/src/components/TabBar.svelte` (`jobs`),
  `AccountMenu.svelte:44`. See C1.
- Effort: L.

### P1.4 The first screen does not say what it is or what happened

- Screen: `/roll/std`, first visit, phone.
- Current: five tiles «1d12 Обычная» ... «5d12 Легендарная» with no verb. Under them «Бросок 1» and four cards
  with «ИЛИ», before any roll. The description «Бросок по таблицам Core и дополнения Hope & Fear.» is hidden up to 760 px.
  The help «Где какая редкость» is inside «Ещё».
- Proposed:
  - Show the caption «Бросить» / "Roll" above the tiles at all widths, as from 761 px.
  - Before the first roll, show no result. Show RU «Выберите редкость: кости бросятся, и вы увидите до четырёх находок.
    Игрок берёт одну из них.» EN "Pick a rarity. The app rolls and shows up to four finds. The player takes one."
  - After a roll, heading: RU «Выпало 40: возьмите один вариант», EN "Rolled 40: take one option".
- Why: a new reader thinks that a roll happened, or that the four cards are all loot.
- Evidence: `m-roll.png`, `shots/roll-std.en.320x640.jpg`, `m-after-roll.png`;
  `StdPanel.svelte:37` (`n = $state(1)`), `DiceBar.svelte:113-121`, `RollPage.svelte:151-153`.
- Note: an empty start changes `FEATURES.md` behaviour and goldens. If the owner keeps the start result,
  label it RU «Пример: строка 1», EN "Example: row 1". The first two points stay.
- Effort: M.

## P2

### P2.1 Manual dice entry is behind «Настроить»

- Screen: roll pages up to 760 px.
- Current: «Настроить» / "Set up" holds «Результат броска (1-60)», the sources and the types.
- Proposed: put a control beside the result heading: RU «Свой бросок», EN "My roll", that opens the number field.
  Keep sources and types in RU «Фильтры», EN "Filters".
- Why: a GM who rolls real dice does not expect the number under "Set up". The word "Filters" already names this job on tables.
- Evidence: `m-roll.png`; `StdPanel.svelte:115-125`, `RollPage.svelte:231-241, 257-259`.
- Effort: M.

### P2.2 The start-page pin reads as a state that the reader did not set

- Screen: page head (desktop) and «Ещё» (phone).
- Current: on the first visit `/roll/std` shows a checked «Открывается при запуске». A press gives
  «Приложение снова будет открываться на обычных правилах», which is the same page.
- Proposed: hide the control on the default section while no pin is set. Name the control as a choice:
  RU «Начинать отсюда», EN "Start here"; active: RU «Стартовая страница», EN "Start page".
- Why: it is one of the first words a new reader sees, and it does nothing there.
- Evidence: `d-roll.png`, `m-pin.png`; `app/src/state/app.svelte.ts:2663-2667`, `dict.ts:229-232`.
- Effort: S.

### P2.3 One thing has four names: own items

- Screen: account menu, editor, tables, search, cards.
- Current: «Мои предметы», «Свои предметы», «Свой предмет», «Хоумбрю», «(HB)».
  EN: "My items", "Own items", "Homebrew", "HB". «Хоумбрю» is also the name of the default source.
- Proposed: the place and the switch are RU «Мои предметы», EN "My items". The adjective is RU «свой», EN "your own".
  The default source is RU «Без источника», EN "No source". The mark "HB" stays on cards.
  Delete sentences then read, for example, «Его 3 предмета останутся без источника.»
- Why: a GM cannot tell if «Хоумбрю» is the section or a folder in it.
- Evidence: `m-hb.png`, `m-hb-new.png`; `dict.ts:651, 654, 677, 696, 801`.
- Effort: M (check the stored source naming and export before the change).

### P2.4 "Save" does not say where the copy is

- Screen: `/s/<token>`, after «Сохранить себе».
- Current: toast «Список «Лавка кузнеца» создан». The new page looks almost the same as the shared page.
- Proposed: button RU «Сохранить в мои списки», EN "Save to my lists" (EN is already this).
  Toast RU «Копия списка «%s» сохранена в «Мои списки»», EN "A copy of "%s" is saved in My lists".
- Why: the player cannot tell the copy from the live list of the GM.
- Evidence: `m-share-saved.png`; `app.svelte.ts:1979` (`listCreated`), `dict.ts:395`.
- Effort: S.

### P2.5 The request text is long and uses three verbs for one outcome

- Screen: `/s/<token>` after a send; owner panel.
- Current: «Запрос (1 позиция · 2 шт.) ждёт ответа владельца до 30 дней; когда владелец его откроет - не больше часа.
  Если владелец его примет, взятое спишут из этого списка.» EN uses "apply"; RU uses «принять».
- Proposed: RU «Отправлено: 1 позиция, 2 шт. Владелец подтвердит, и предметы уйдут из списка.»
  EN "Sent: 1 item, 2 pcs. The owner confirms, then the items leave the list."
  Show the time limits only when a request expires.
  EN buttons and lines: "Accept", "Accept what is there", "Request accepted" in place of "Apply" and "applied".
- Why: the four-line text covers the list on a phone. "Apply a request" is not natural English, and the pair of "Decline" is "Accept".
- Evidence: `m-request.png`; `dict.ts:1157, 1215-1227`, `dict.ts:2295, 2350-2362`.
- Effort: S.

### P2.6 Signed out, «В список» gives no reason

- Screen: add-to-list menu.
- Current: a menu with «Списки», then «Новый список / нужен вход». The reason shows after one more press.
- Proposed: open the sign-in prompt at once, with the reason. RU «Войдите, чтобы собрать список и отправить его игрокам.
  Карточку можно и без входа отправить кнопкой «Поделиться».» EN "Sign in to build a list and send it to your players.
  You can send one card with "Share" without sign-in."
- Why: one press less, and the reader learns the no-account path.
- Evidence: `m-out-add.png`; `dict.ts:375, 635`, `AddToList.svelte:376-396`. See C4.
- Effort: S.

### P2.7 Two search fields have one name, and there is no path between them

- Screen: tables, list pages, `/search`.
- Current: the field in one table has the placeholder «Поиск». The tab «Поиск» searches all records.
  A table with no match offers only a reset.
- Proposed: placeholder RU «Найти в таблице», EN "Find in this table"; on lists RU «Найти в списке», EN "Find in this list".
  Empty state button: RU «Искать «%q» везде», EN "Search everywhere for "%q"".
- Why: a GM who does not know the table gets "nothing found" for an item that exists.
- Evidence: `shots/tables.ru.360x740.jpg`, `shots/tables.ru.1440x900.jpg`; `dict.ts:297`, `TablesPage.svelte:926`.
- Effort: S.

### P2.8 The search query is lost on a tab change

- Screen: `/search`, tables.
- Current: the query is component memory. A GM searches, opens «Бросок», returns, and the field is empty.
- Proposed: keep the query of each page in tab memory until a reload. Do not write it to storage.
- Why: mid-session the GM moves between a roll and a search many times.
- Evidence: `SearchPage.svelte:66-68`; `STATE.md`, "Do not persist filters, search text or selections". See C3.
  Verified in code, not in a browser.
- Effort: S.

### P2.9 Copy that reads as an error

- `/search` example chip «лечения зелья». Proposed RU «зелье лечения» (EN "healing potion").
  Check that the query still finds records. Evidence: `d-search-after-back.png`, `dict.ts:318`. S.
- Price switch «Как в книге | Монетами», hint «Например: 150 зол.». The book mode prints handfuls, bags and chests,
  and the label does not say this. Proposed RU «Горстями и мешками | Монетами», EN "Handfuls and bags | Coins".
  The hint shows the same sum in both forms. Evidence: `d-list.png`, `dict.ts:500-501`, `money.ts`. S.

### P2.10 RU and EN disagree on one field name

- Screen: item editor, validation.
- Current: the field is "Burden", the error says "Choose a grip." RU is correct («Хват», «Выберите хват.»).
- Proposed: EN "Choose a burden."
- Evidence: `dict.ts:1858`, `dict.ts:1901`.
- Effort: S.

## P3

1. A reader with no stored language gets Russian at `/`. Show one line when the browser language is not ru, uk or be:
   "This site is also in English" with a button "EN". Do not switch silently. `app.svelte.ts:222-223`. S.
2. Editor «Язык текста: RU - пусто | EN - пусто». Proposed RU «RU (не заполнен)», EN "RU (empty)", and a hint
   RU «Достаточно одного языка.», EN "One language is enough." `m-hb-new.png`. S.
3. «Не получилось сохранить: браузер не дал записать в локальное хранилище» uses a technical term.
   Proposed RU «Не сохранено: браузер запретил сайту хранить настройки или память переполнена.»
   EN "Not saved: the browser blocks site storage, or it is full." `dict.ts:391-392`. S.
4. A failed list load shows «Список не загрузился» and «Не получилось загрузить списки аккаунта.». The second line
   repeats the first. Proposed RU «Проверьте соединение и повторите.», EN "Check your connection and retry."
   `m-hold-list.png`. S.
5. «Когда беру из чужого списка» does not say what the setting does. Proposed RU «Сообщать владельцу, что я беру»,
   EN "Tell list owners what I take"; answers RU «Спрашивать | Всегда | Никогда», EN "Ask | Always | Never".
   `m-account.png`, `dict.ts:541-544`. S.

## Proposed standards

Add these to `PRODUCT.md` or `DESIGN.md` as acceptance lines:

1. At 360 px, each page states in one visible line what it is for, or its content makes it clear without game knowledge.
2. The main job of the page audience is never inside «Ещё».
3. A number, name or label that people say aloud is the same at all widths and on all links.
4. Each destination has a visible path for a signed-out reader.
5. One concept has one name in each language. Keep a short glossary in `I18N.md`.
6. Test each main flow with a reader who did not see the app: roll, open a shared list, take an item, build a list.

## Challenged decisions

Proposals only. None changes a data law or a frozen route id.

### C1 Three jobs, no Lists, no bottom bar

- Rules: `docs/decisions/2026-10-29-the-header-has-three-jobs-and-a-mode-row.md`;
  `2026-09-26-homebrew-is-reached-from-the-account-menu.md`.
- Recorded reasons: a bottom bar is "a second navigation model on the phone"; a tab for a signed-out reader
  "only asks to sign in"; the owner wants account things behind the account control.
- Why change: the bottom bar in P1.3 replaces the job row, so there is one model. The signed-out lists page can
  explain the value (P1.3 text), which is onboarding, not a wall. A list is the daily work of a player, not an account setting.

### C2 A shared row shows «№ N» from 761 px

- Rule: `docs/specs/FEATURES.md`, "Tables and search", search row.
- Recorded reason: one term «№ N» for the roll number on each page; the compact row keeps the list number for space.
- Why change: on a list, the reader needs the list position. One number now has two meanings (P1.1).

### C3 Search text is not kept

- Rule: `docs/specs/STATE.md`, "Do not persist filters, search text or selections".
- Recorded reason: filters are shared by link instead.
- Why change: the reason is about sharing and storage. Tab memory is not persistence, and the query has no link form (P2.8).

### C4 Two steps to the sign-in from «В список»

- Rule: `docs/specs/FEATURES.md`, "Lists": the prompt opens from «Новый список», "two steps, kept".
- Recorded reason: the spec states that it is kept; I found no further reason.
- Why change: signed out, the menu has one row. The first press can explain the value (P2.6).

### C5 The reader actions of a shared list fold into «Ещё» up to 760 px

- Rule: `DESIGN.md`, "The Phone-First Rule", as cited at `SelBar.svelte:255-256`.
- Recorded reason: the rare actions of a reader share one menu, as on the owner page.
- Why change: the request is not rare for a player. It is the only action that changes the game state (P1.2).

### C6 Each print needs sign-in

- Rule: `docs/decisions/2026-10-08-every-print-is-a-stored-set-long-print.md`.
- Recorded reason: the owner chose one path; long print addresses were rejected.
- Why change: a new GM meets a sign-in wall on «Печать» for public catalog cards, before any value from an account.
  Proposal: signed out, print the current selection from tab memory, with no address and no stored set.
  Own items and shared print links keep sign-in. This needs no new backend. Weakest of the six; the owner decides.
- Evidence: `m-print-out.png`.

## Not checked

- No browser. I read code and the screenshots of other agents. Interactions come from code.
- The `shots/` capture had only roll and table pages when I started; I used `flows/` for the other screens.
  I did not open each file, and I saw few screens from 761 to 1000 px and no 1920 px screen.
- Signed-in screens in English: checked in the dictionary, not on screen.
- Real sign-in, real server errors, real phones, screen readers, printed output.
- Record text in `data.js` (not interface copy), the static pages in `pages/`, the MCP and API texts.
- Homebrew import, sources, sets, rule cards and bulk actions: strings read in part, flows not reviewed.
- Russian game terms: I did not fetch daggerheart.su. No finding here changes a game term.
- Kept defects in `DEBT.md` (for example D152, D162) are not repeated.
