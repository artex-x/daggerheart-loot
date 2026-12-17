# Grandam's Bags: translation notes (B0)

Purpose: the terms, the evidence and the open points behind `ru` and `rud` in `gb-draft.json`, for the B0 review.

## Evidence base

- Shipped corpus: `data.js` at 148bfabc.
- Skill `daggerheart-ru-terms`.
- `ru.daggerheart.su/rule/terms-translation`, `/rule` and `/rule/fate-roll-optional`, read 2026-12-17 through WebFetch (a model summary of the page).
- `docs/specs/I18N.md` and `git show 5516bc1e:issues/mighty-treasures/...`. No notes or verdicts for Fitzgibbon's or Formidable Flasks exist in git history; `I18N.md` holds the Formidable Flasks rules.

## Terms taken from the corpus or the site

| English | Russian | Evidence |
|---|---|---|
| Very Close, Close, Far, Melee | Близкой, Средней, Далекой дистанции; Вплотную | site, corpus, skill (no "ё" in "Далекой") |
| mark / clear Stress, clear a Hit Point, spend / gain Hope, GM gains a Fear | отметить / очистить Стресс, очистить Рану, потратить / получить Надежду, Мастер получает Страх | corpus (hc42, w76, cm63) |
| once per rest / long rest / scene / session | один раз до следующего отдыха / за продолжительный отдых / за сцену / за сессию | corpus majority ("за продолжительный отдых" 75 hits, "до следующего продолжительного отдыха" 47) |
| Duality Dice, Hope Die, Fear Die | Кости Дуальности, Кость Надежды, Кость Страха | site, w55, w46 |
| duality roll, Duality Roll | Бросок Костей Дуальности | w69 |
| Fate Roll (Hope) | Бросок Судьбы с Костью Надежды | site `/rule/fate-roll-optional` ("бросок судьбы", the player rolls the Hope or the Fear die); capitals as other named rolls |
| Instinct / Finesse / Presence / Knowledge / Strength / Agility Roll | Бросок Инстинкта / Искусности / Влияния / Знания / Силы / Проворности | site |
| critical success; success with Hope | критический успех; преуспеваете с Надеждой | cc58, hi51, w70 |
| next spotlight | следующей активации | voa1_t2d, voa3_t4c |
| PC; adversary | персонаж игрока; противник | hi50, ci31 |
| Vulnerable, Restrained | Уязвим, Обездвижен | site |

Weapon and feature labels use `***Имя:*** `. Label casing follows the English label (all title case here).

## New renderings (all doubtful)

Holiday names, one rendering each:

| English | Russian | Records | Alternative |
|---|---|---|---|
| Mistletoe | Омела | gb1 | none |
| Yule Goat | Йольский Козёл | gb22 | "Рождественский Козёл" |
| Figgy Pudding | Инжирный Пудинг | gb23 | "Фигги-пудинг" |
| Krampus | Крампус | gb15 | none |
| Grandam | Бабуля | gb14 | "Бабушка", "Прабабка" |

Condition: Frostbitten is «Обморожен» (feature label Frostbite: «Обморожение»). `dve11` "Frosting" also has the label «Обморожение», with the condition «Охлаждён»; the collision is one of labels only. Alternative: «Окоченение» / «Окоченел».

Record names:

| Id | English | Russian | Doubt and alternative |
|---|---|---|---|
| gb2 | Ancestor's Mittens | Рукавицы Предка | hi46 "Рукавицы"; "Варежки Предка" |
| gb3 | Snow Bag | Снежный Мешочек | "Мешок Снега" |
| gb5 | Stocking of Endless Gifts | Чулок Бесконечных Подарков | "Носок" |
| gb6 | Flask of Comfort | Фляга Уюта | "Фляга Утешения"; "Уют" matches gb7 |
| gb8 | Party Cracker | Праздничная Хлопушка | "Хлопушка-Сюрприз" |
| gb10 | Gum's Carton of Endless Eggnog | Пакет Гама с Бесконечным Эгг-ногом | "Gum" is read as a name ("Гам"); eggnog: "гоголь-моголь" |
| gb12 | Ribbon of the Runaway Sleigh | Лента Сбежавших Саней | "Лента Неудержимых Саней" |
| gb15 | Krampus's Runaway Sack | Сбежавший Мешок Крампуса | "Беглый Мешок" |
| gb16 | Pet Acorn | Жёлудь-Питомец | "Ручной Жёлудь" |
| gb17 | The Old Top Hat | Старый Цилиндр | none |
| gb20 | Mask of the Grey Mare | Маска Серой Кобылы | none |
| gb21 | Tannenweb Staff | Посох Еловой Паутины | coined word (Tanne = fir); transliteration "Танненвеб" |
| gb24 | Miser's Judgment | Суд над Скрягой | review: "Judgement" is «Суд» in voa1_t2b; «Приговор Скряге» was the draft |

Feature labels: "Уют" (Comforting), "Пинта", "Фонтан", "Путеводный Свет", "Катание на Санях", "Последний Рубеж", "Зимняя Пелена", "Список Непослушных", "Под Ногами", "Собственная Жизнь", "Космический Коллапс", "Жуткий Узор", "Рифмы и Веселье", "Паучий Залп", "Огненная Скачка" (Blazing Ride), "Липкие Пальцы", "Тройная Расплата".

Wording:

- gb6 Irish Coffee: "Кофе по-ирландски" (the usual Russian name).
- gb7 "rolls to avoid the elderly": "броски, чтобы избежать общения с пожилыми людьми"; "общения" is added for grammar.
- gb10 "pincer": «клапан», one of the four folded flaps of the carton (book art). "клешня" (a claw) misread it.
- gb10 "10 gallons" is «40 литров» (I18N metric rule; mw28 renders one gallon as «4 литра»). This is the one number that differs from the English.
- gb4 "regain a Hit Point": "очистить ... Рану".

## English-source observations (not changed)

- gb6 "Choose one of the following to apply to each PC" is read as one choice for the party; the table's "serve each PC a drink" also allows a choice per PC.
- gb7 has a capital after a semicolon.
- gb8 "Roll a d6" does not say who rolls; the list lines say "On 1".
- gb8, gb10 write "Close Range" and "Very Close range" with mixed capitals.
- gb10 "after consuming clear a Stress" lacks a comma; "pincers" is unexplained.
- gb24 "spend 3 Hope" and the others name no actor; the Russian uses "вы".

## For B1

- `tools/desc-style.mjs`: add the condition forms «Обмороженной», «Обморожена» and the English "Frostbitten". "Vulnerable" and "Restrained" are Core.
- The longest Russian `rud` is gb8, 802 characters (EN 679).

## Checks run

- A script compared `gb-draft.json` with `records-draft.json`: only `ru` and `rud` differ. Numbers (except the gb10 volume, see "Wording"), line shape and `***` counts match in all 24. The only Latin letters are the bare dice "d6" (gb8) and "d4" (gb22), as in the English. No typographic punctuation.
- No morphology check ran.
