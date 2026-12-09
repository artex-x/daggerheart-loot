// Builds the randomizer mocks (option B only) into issues/randomizer/mocks/. Run: node build.js
const fs = require('fs');
const path = require('path');
const { card, page, fr, phoneHead, deskHead, stepper } = require('./lib.js');
const OUT = 'E:/dev/daggerheart-loot/issues/randomizer/mocks';
fs.mkdirSync(OUT, { recursive: true });

const FOLD =
  '<div style="position:absolute;top:640px;left:0;right:0;border-top:1px dashed var(--ann);font-size:11.5px;color:var(--ann);text-align:right;padding-right:6px">640</div>';
const PAGES = [
  ['option-b-roll-mode.html', '360: режим и набор'],
  ['option-b-edges.html', '360: края и список'],
  ['option-b-sheet.html', '360: «Настроить», варианты'],
  ['option-b-desktop.html', '1280']
];
const nav = (here) =>
  `<p class="doc"><a href="index.html">Обзор</a> · ${PAGES.map(([f, t]) => (f === here ? `<b>${t}</b>` : `<a href="${f}">${t}</a>`)).join(' · ')}</p>`;
const scr = (inner, opts = {}) =>
  `<div class="scr${opts.dk ? ' dk' : ''}"${opts.h ? ` style="min-height:${opts.h}px"` : ''}>${inner}${opts.fold === false || opts.dk ? '' : FOLD}</div>`;

/* ---------- shared pieces ---------- */
const SET = ['q41', 'dve2', 'q254', 'voa2_t2c', 'hc15', 'cc20'];
const ANY6 = ['cc27', 'voa1_t2f', 'hc15', 'q254', 'cm26', 'dve2'];
const cards = (ids, opts = {}) =>
  ids
    .slice(0, opts.n || ids.length)
    .map((id) =>
      card(opts.swap && id === opts.swap[0] ? opts.swap[1] : id, {
        max: 55,
        mark: opts.swap && id === opts.swap[0] ? 'new' : ''
      })
    )
    .join('');
// The first-screen control: the total count and the gold button, one 40 px line as the live
// /roll/dragons_vault control row (first card at 246 px). The value is a bare number (decision 18);
// «+» stops at 10, the validator cap of «Любые».
const ctrl = (n, off) =>
  `<div class="row new" style="margin-top:6px" id="ctrl"><div class="num"><span class="${n === 0 ? 'x' : ''}">−</span><span class="v">${n}</span><span class="${n >= 10 ? 'x' : ''}">+</span></div><button class="btn gold grow"${off ? ' disabled' : ''}>⚄ Бросить</button></div>`;
const bPicker = (more) =>
  `<div class="row"><span class="pick new">Вся база ▾</span><button class="btn${more ? ' lit' : ''}">··· Ещё</button></div>`;
const setUp = (lit, open) =>
  `<button class="btn${lit ? ' lit' : ' plain'}"${open ? ' style="border-color:var(--line2)"' : ''}>⚙ ${lit || 'Настроить'} ▾</button>`;
const resLine = (n, btn) => `<div class="rl"><h2>Бросок: ${n}</h2>${btn || ''}</div>`;

const TIERS = ['1', '2', '3', '4', 'Артефакты', 'Проклятые предметы'];
// The filter-row pattern, as the tables' «Ранг» row: «Все» is the neutral pressed default; picks are gold, several allowed.
const tierChips = (on, opts = {}) => {
  const picked = on === 'Все' || !on ? [] : [].concat(on);
  return (
    (opts.first ? '<div class="lbl" style="margin-top:0">' : '<div class="lbl">') +
    'Ранг</div><div class="chips">' +
    `<span class="chip new${picked.length ? '' : ' nt'}">Все</span>` +
    TIERS.filter((t) => !(opts.lean && t === 'Проклятые предметы'))
      .map(
        (t) =>
          `<span class="chip${picked.includes(t) ? ' on' : ''}${t === 'Проклятые предметы' ? ' new' : ''}">${t}</span>`
      )
      .join('') +
    '</div>'
  );
};
const T2 = { weapon: 140, secondary: 39, armor: 32, item: 93, consumable: 74 };
const typeRows = (p, v = {}, opts = {}) =>
  stepper('Основное оружие', p.weapon, v.weapon || 0, opts.weapon || {}) +
  stepper('Вторичное оружие', p.secondary, v.secondary || 0, opts.secondary || {}) +
  stepper('Броня', p.armor, v.armor || 0, opts.armor || {}) +
  stepper('Предметы', p.item, v.item || 0, opts.item || {}) +
  stepper('Расходники', p.consumable, v.consumable || 0, opts.consumable || {});
const SET_V = { weapon: 2, secondary: 1, armor: 1, consumable: 2 };
const fold = (label, value, open, mark) =>
  `<div class="fold${mark ? ' new' : ''}"><span>${label}</span><small>${value} ${open ? '▾' : '▸'}</small></div>`;
// «Сколько»: a two-way switch (Seg.svelte, as «Как в книге» / «Монетами»): «Любые» keeps the one count of the first
// screen; «По типам» shows a count per type, and the first screen shows their sum.
const howMany = (typed, inner) =>
  `<div class="lbl" style="margin-top:0">Сколько</div><div class="seg new"><span class="${typed ? '' : 'on'}">Любые</span><span class="${typed ? 'on' : ''}">По типам</span></div>${typed ? inner : ''}`;
const ctrlTyped = (n) =>
  `<div class="row new" style="margin-top:6px"><button class="btn gold grow" data-sum="${n}">⚄ Бросить</button></div>`;
const BOOKS = [
  'Core',
  'Hope &amp; Fear',
  'Wondrous Environments',
  'Dread GM Toolbox',
  'Vault of Ages',
  "The Dragon's Vault",
  "Arazo's Artifacts",
  'Many Worlds Tavern',
  'Pistolheart',
  'The Last Round Table',
  'Escape the Veiled Halls',
  "Fitzgibbon's Antiques &amp; Oddities",
  'Formidable Flasks',
  'Предметы сообществ'
];
const FRAMES = [
  'Пир зверей',
  'Колоссы Сухоземья',
  'Тёмное сердце Андалурии',
  'Материнская Плата'
];
// The filter-row pattern: «Все» first, the neutral pressed default while no book is picked; a picked book is gold.
const bookChips = (picked = [], id = 'books') =>
  `<div class="chips" id="${id}"><span class="chip new${picked.length ? '' : ' nt'}">Все</span>${BOOKS.map((b) => `<span class="chip${picked.includes(b) ? ' on' : ''}">${b}</span>`).join('')}</div>`;
const frameChips = (onSet = [], id = 'frames') =>
  `<div class="chips new" id="${id}">${FRAMES.map((f) => `<span class="chip${onSet.includes(f) ? ' on' : ''}">${f}</span>`).join('')}</div>`;
const srcFold = (value, open, inner) =>
  fold('Источник', value, open, true) + (open ? inner : '');
const ownSwitch = (on, cap) =>
  `<div class="row new" style="justify-content:space-between;min-height:44px;font-size:15px;margin-top:4px"><span>Свои предметы<small style="display:block;font-size:13px;color:var(--muted)">${cap}</small></span><span style="width:44px;height:24px;border-radius:99px;border:1px solid ${on ? 'var(--gold)' : 'var(--line2)'};background:${on ? 'var(--gold)' : 'var(--surface2)'}"></span></div>`;
const panel = (inner) =>
  `<div class="pane new" style="width:auto;padding:12px;margin-bottom:10px">${inner}</div>`;
const moreMenu = (top) =>
  `<div class="menu new" style="right:16px;top:${top}px;width:250px"><div class="lnk">+ Все в список</div><div class="lnk">Скопировать все</div><div class="lnk">⌂ Открывать при запуске</div></div>`;

/* ---------- 360: the mode and a set ---------- */
function phonePage() {
  const entry = scr(
    phoneHead() +
      `<main>${bPicker()}</main><div class="sheet"><div><h2>Бросок <button class="btn sm">Закрыть</button></h2><div class="lnk">Обычные правила</div><div class="lnk">Альтернативные таблицы</div><div class="lnk on new">Вся база</div><div class="lbl">Дополнения</div><div class="lnk">Wondrous Environments</div><div class="lnk">Dread GM Toolbox</div><div class="lnk">Vault of Ages</div><div class="lnk">The Dragon's Vault</div><div class="lnk" style="color:var(--muted)">... ещё 8 книг</div></div></div>`
  );
  const arrive = scr(
    phoneHead() +
      `<main>${bPicker()}${ctrl(1)}${resLine('1 предмет', setUp())}<div data-primary>${card('cc27', { max: 60 })}</div></main>`
  );
  const happy = scr(
    phoneHead() +
      `<main>${bPicker()}${ctrl(6)}${resLine('6 предметов', setUp())}<div data-primary>${cards(ANY6)}</div></main>`
  );
  const setOpen = scr(
    phoneHead() +
      `<main>${bPicker()}${ctrl(6)}${resLine('6 предметов', setUp('', true))}${panel(howMany(false) + tierChips('Все') + srcFold('все 14 книг, без сеттингов', false) + ownSwitch(false, '12 подходят'))}${cards(ANY6, { n: 1 })}</main>`
  );
  const tune = scr(
    phoneHead() +
      `<main>${bPicker()}${ctrlTyped(6)}${resLine('6 предметов', setUp('Настроить · 2', true))}${panel(howMany(true, typeRows(T2, SET_V)) + tierChips('2') + srcFold('все 14 книг, без сеттингов', false))}</main>`
  );
  const setRes = scr(
    phoneHead() +
      `<main>${bPicker(true)}${ctrlTyped(6)}${resLine('6 предметов', setUp('Настроить · 2'))}${cards(SET, { n: 2 })}</main>${moreMenu(160)}`
  );
  const copied = scr(
    phoneHead('roll', false) +
      `<main>${bPicker()}${ctrl(6)}${resLine('6 предметов', setUp())}${cards(ANY6, { n: 2 })}</main><div class="toast" style="position:absolute;top:572px;bottom:auto">Скопировано предметов: 6</div>`,
    { h: 640 }
  );
  const reroll = scr(
    phoneHead() +
      `<main style="padding-top:0">${resLine('6 предметов', setUp('Настроить · 2'))}${cards(SET, { n: 2, swap: ['dve2', 'voa1_t2f'] })}</main>`,
    { fold: false, h: 560 }
  );
  const small = scr(
    phoneHead() +
      `<main>${bPicker()}${ctrlTyped(1)}${resLine('1 предмет', setUp('Настроить · 2', true))}${panel(
        howMany(
          true,
          typeRows(
            { weapon: 1, secondary: 0, armor: 0, item: 7, consumable: 1 },
            { weapon: 1 },
            {
              weapon: { max: true, cap: 'из 1 - выпадет он' },
              secondary: { off: true, cap: 'нет при этом выборе' },
              armor: { off: true, cap: 'нет при этом выборе' }
            }
          )
        ) + tierChips('Артефакты')
      )}</main>`
  );
  const none = { off: true, cap: 'нет при этом выборе' };
  const cursed = scr(
    phoneHead() +
      `<main>${bPicker()}${ctrlTyped(1)}${resLine('1 предмет', setUp('Настроить · 2', true))}${panel(
        howMany(
          true,
          typeRows(
            { weapon: 0, secondary: 0, armor: 0, item: 5, consumable: 0 },
            { item: 1 },
            { weapon: none, secondary: none, armor: none, consumable: none }
          )
        ) + tierChips('Проклятые предметы')
      )}<div class="new">${card('voa2_c3', { max: 80 })}</div></main>`,
    { fold: false, h: 900 }
  );
  const empty = scr(
    phoneHead() +
      `<main>${bPicker()}${ctrl(0, true)}${resLine('ничего', setUp('Настроить · 2'))}<div class="plate new" style="margin-top:12px"><div class="gly"></div><h3>Нечего бросать</h3><p>При этом ранге и источнике ничего нет.</p><button class="btn">Изменить, что бросить</button></div></main>`
  );
  const add = scr(
    phoneHead() +
      `<main>${bPicker()}</main><div class="sheet"><div><h2>Добавить в список <button class="btn sm">Закрыть</button></h2><p class="new" style="font-size:14px;color:var(--txt-soft);margin:0 0 6px">Добавится бросок: 6 позиций</p><div class="lbl" style="margin-top:4px">Список</div><div class="radio on"><i></i>Клад дракона<small>3 позиции</small></div><div class="radio"><i></i>Лавка в Хейвене<small>12 позиций</small></div><div class="radio"><i></i>Трофеи<small>40 позиций</small></div><div class="btn plain" style="justify-content:flex-start;padding:0">+ Новый список</div><div class="row" style="margin-top:8px"><button class="btn grow">Отмена</button><button class="btn gold grow">Добавить</button></div></div></div>`
  );
  const body =
    `<h1 class="doc">Вариант B - режим «Вся база», 360 x 640</h1>` +
    nav('option-b-roll-mode.html') +
    `<p class="doc">Форма после ответов владельца 1-23: основной путь - счётчик и «Бросить»; ранг, типы, источник и свои предметы - в «Настроить», как на «Обычных правилах». Розовая рамка - новое по сравнению с сегодняшним интерфейсом. Направление, а не спецификация. Кадры 9-12 - на странице «360: края и список».</p>` +
    `<p class="doc">Решение 22: «Бросить» стоит рядом со счётчиком, одна строка 40 px; первая карточка около 246 px, в пределе первого экрана 256 px. Вариант «под счётчиком» (бывший кадр 23b) отклонён: ряд выше на 48 px, первая карточка около 294 px.</p>` +
    `<h2 class="doc">Кадры 1-8</h2><div class="frames">` +
    fr(
      '<b>1. Вход</b> - лист режимов, новая строка «Вся база».',
      entry,
      'Третья своя строка вне группы «Дополнения».'
    ) +
    fr(
      '<b>2. Первый заход</b> - один любой предмет сразу.',
      arrive,
      'Ряд управления - одна строка 40 px, как на странице броска по таблице (там первая карточка на 246 px): счётчик «− 1 +» и золотая «Бросить». Как числовые поля других страниц броска, счётчик - только число; его доступное имя «Сколько предметов», а строка результата называет «Бросок: 1 предмет». «Настроить» в строке результата - как на «Обычных правилах»: настройки открываются над результатами.'
    ) +
    fr(
      '<b>3. Основной путь</b> - «− 6 +», «Бросить».',
      happy,
      'Шесть любых предметов из всей базы без единого открытия настроек.'
    ) +
    fr(
      '<b>4. «Настроить» открыт</b> - «Сколько», ранг, «Источник», «Свои предметы».',
      setOpen,
      '«Сколько»: «Любые» (по умолчанию) или «По типам» - два режима одной формы. Ранг - строка фильтра («Все» по умолчанию, можно несколько). «Источник» свёрнут, итог виден в заголовке складки. «Свои предметы» появляются, только когда чтение своих предметов закончилось и у аккаунта они есть, как на поиске; до того строки нет. По умолчанию выключены (на поиске и в таблицах - включены: здесь копии «Сохранить себе» удвоили бы книжные предметы).'
    ) +
    fr(
      '<b>5. «По типам»</b> - ранг 2: 2 основного, 1 вторичное, 1 броня, 2 расходника.',
      tune,
      'В режиме «По типам» у каждого типа свой счётчик, а на первом экране счётчика нет: «Бросить» на всю ширину, как на странице броска по таблице. Счётчики не связаны: набор - их сумма (по 10 на тип, до 50). «Любые» возвращает один счётчик; счётчики типов хранятся в памяти страницы. «Настроить · 2» горит: сужены две строки (режим «По типам» и ранг). Счётчик - текстовое поле с цифровой клавиатурой: при открытой клавиатуре поле в фокусе остаётся видно.'
    ) +
    fr(
      '<b>6. Набор и «Ещё»</b> - «Все в список» и «Скопировать все» рядом.',
      setRes,
      'На 360 px строка результата занята «Настроить», поэтому действия набора - первые пункты «Ещё» ряда выбора, где 14 страниц броска держат «Скопировать все варианты». Они рядом (решение 11). С 761 px - две кнопки в строке результата.'
    ) +
    fr(
      '<b>7. Без входа: «Скопировать все»</b>',
      copied,
      'Копирование работает без аккаунта; формат - как у «Скопировать текст» панели выбора (набор, без «или»); тост - массовая форма правила 5. «Все в список» без входа - приглашение войти; вход уносит выпавшие записи с собой, и после входа тот же бросок снова на экране, а лист «Добавить в список» открыт (решение 23).'
    ) +
    fr(
      '<b>8. «Перебросить» одну</b>',
      reroll,
      'Новая карточка - из того же пула без всех карточек на экране; фокус - на «Перебросить» новой карточки. Скрытый статус: «Переброшено: ...».'
    ) +
    `</div>`;
  const edges =
    `<h1 class="doc">Вариант B - края и «Все в список», 360 x 640</h1>` +
    nav('option-b-edges.html') +
    `<p class="doc">Кадры 9-12, вынесены со страницы «360: режим и набор», чтобы каждая страница открывалась в панели браузера.</p><div class="frames">` +
    fr(
      '<b>9. Пул меньше счётчика</b> - ранг «Артефакты».',
      small,
      'Артефакты - только Vault of Ages: 7 предметов, 1 расходник, 1 оружие. Пустой тип выключен и говорит почему.'
    ) +
    fr(
      '<b>10. Ранг «Проклятые предметы»</b> (решение 20)',
      cursed,
      'Последний чип строки «Ранг». Пул - пять проклятых предметов Vault of Ages, все - предметы: оружия, брони и расходников при этом ранге нет, их счётчики в «По типам» выключены с подписью «нет при этом выборе». Слово - из фильтра таблицы этой книги. «Все» в строке ранга - как в фильтре: все значения, артефакты и проклятые тоже (14 из 1274, около 1%; проклятых - 5, 0,4%). С другими рангами - объединение, как у каждого чипа.'
    ) +
    fr(
      '<b>11. Пустой пул</b>',
      empty,
      'Счётчик, чей пул опустел, падает до 0. Сумма 0 - «Бросить» выключена, плашка с причиной и одним действием.'
    ) +
    fr(
      '<b>12. «Все в список»</b> - лист «Добавить в список».',
      add,
      'Тот же лист, что на странице общего списка, с новым источником - выпавшими записями, по одной каждой. Своя строка-вводная «Добавится бросок: 6 позиций»; складки «Что копировать» нет (цена и заметка игрока броску не нужны). Список на пределе 100 позиций отказывает, как сегодня: тост «Достигнут предел позиций в списке: 100. ...», ничего не добавлено. После добавления или закрытия фокус - на «Ещё» ряда выбора (с 761 px - на «Все в список»).'
    ) +
    `</div>`;
  return [
    page('Вариант B - «Вся база», 360', body),
    page('Вариант B - края и список, 360', edges)
  ];
}

/* ---------- 360: the settings' variants ---------- */
function sheetPage() {
  const res = (lit) => `${bPicker()}${ctrl(3)}${resLine('3 предмета', setUp(lit, true))}`;
  const recOpen = scr(
    phoneHead() +
      `<main>${res()}${panel(srcFold('все 14 книг, без сеттингов', true, `<div class="lbl">Книги</div>${bookChips()}<div class="lbl">Сеттинги</div>${frameChips()}`))}</main>`,
    { fold: false, h: 900 }
  );
  const official = scr(
    phoneHead() +
      `<main>${res('Core, Hope &amp; Fear')}${panel(srcFold('Core, Hope &amp; Fear', true, `<div class="lbl">Книги</div>${bookChips(['Core', 'Hope &amp; Fear'], 'books2')}<div class="lbl">Сеттинги</div>${frameChips([], 'frames2')}`))}</main>`,
    { fold: false, h: 900 }
  );
  const frameOn = scr(
    phoneHead() +
      `<main>${res('Настроить · 2')}${panel(howMany(true, typeRows({ weapon: 98, secondary: 29, armor: 16, item: 66, consumable: 56 }, { weapon: 3 })) + tierChips('1') + srcFold('14 книг + Пир зверей', true, `<div class="lbl">Сеттинги</div>${frameChips(['Пир зверей'], 'frames3')}`))}</main>`,
    { fold: false, h: 900 }
  );
  const tiers12 = scr(
    phoneHead() +
      `<main>${res('Ранги 1, 2')}${panel(howMany(false) + tierChips(['1', '2']) + srcFold('все 14 книг, без сеттингов', false))}</main>`
  );
  const hbOn = scr(
    phoneHead() +
      `<main>${res('Свои предметы')}${panel(howMany(false) + tierChips('Все') + srcFold('все 14 книг, без сеттингов', false) + ownSwitch(true, '12 подходят'))}<p style="font-size:13px;color:var(--muted);margin:0 0 6px">Карточка своего предмета несёт метку «Хоумбрю» или «&lt;источник&gt; (HB)», как в таблицах.</p></main>`
  );
  const lean = scr(
    phoneHead() +
      `<main>${res()}${panel(tierChips('Все', { lean: true, first: true }) + '<p style="font-size:13px;color:var(--muted);margin:10px 0 0">Только ранг. Все 14 книг; типов, сеттингов и своих предметов нет.</p>')}</main>`
  );
  const footer = scr(
    phoneHead() +
      `<main style="padding-top:0">${cards(SET, { n: 2 })}<div class="row new" style="margin:4px 0 12px"><button class="btn grow">+ Все в список ▾</button><button class="btn grow">Скопировать все</button></div></main>`,
    { fold: false, h: 520 }
  );
  const body =
    `<h1 class="doc">Вариант B - «Настроить»: источник, сеттинги, свои предметы, 360 x 640</h1>` +
    nav('option-b-sheet.html') +
    `<p class="doc">Источник, сеттинги и свои предметы после ответов владельца 19 и 20. Снаряжение кампаний в приложении называется «Сеттинги» (подвкладка таблицы «Другое», фильтр «Сеттинг»), поэтому строка названа так, а не «Фреймы». Высокие кадры (900 px) показывают раскрытый источник целиком: на телефоне он прокручивается вместе со страницей. Кадр 16 (сеттинги чипами строки книг, включены по умолчанию) снят: решение 19 его отклонило.</p>` +
    `<div class="frames">` +
    fr(
      '<b>13. Источник раскрыт: книги «Все», сеттинги выключены</b> (решение 19)',
      recOpen,
      'Книги - строка фильтра, как «Источник» в таблицах: «Все» по умолчанию, выбранная книга золотая. Сеттинги - своя строка, чип на сеттинг, все выключены и без «Все»: «Все» там включил бы четыре кампании сразу. Это отступление: в таблицах снаряжения и на странице общего списка сеттинги - чипы той же строки «Источник», и «Все» их включает. Здесь у двух строк одной складки разный смысл пустоты: книги без выбора - все, сеттинги без выбора - ни одного. Причина: на ранге 1 сеттинги дали бы около трети снаряжения (основное оружие 31 из 104), а большинство столов не играет сеттинг.'
    ) +
    fr(
      '<b>14. Только официальные книги</b> - Core и Hope &amp; Fear.',
      official,
      'Два нажатия. Итог - в складке и в «Настроить», который горит.'
    ) +
    fr(
      '<b>15. Включён «Пир зверей»</b>, ранг 1, 3 основного оружия.',
      frameOn,
      'Основное оружие ранга 1: 98 вместо 73. Снаряжение сеттинга несёт ранг книги, поэтому правило рангов работает без добавок.'
    ) +
    fr(
      '<b>17. Ранги 1 и 2 сразу</b>',
      tiers12,
      'Пул - объединение рангов; линия улучшений - одна запись, выпадает на случайном из выбранных рангов.'
    ) +
    fr(
      '<b>18. Свои предметы включены</b>',
      hbOn,
      'Видно только при входе и при своих предметах; выключено по умолчанию: копии «Сохранить себе» иначе удвоили бы книжные предметы. Ранг своего предмета - поле ранга автора; без ранга - только при «Все».'
    ) +
    fr(
      '<b>19. Самая простая форма</b> - для сравнения.',
      lean,
      'Только счётчик и ранг, без «Сколько». Нельзя собрать набор по типам, исключить книгу, добавить сеттинг или свои предметы.'
    ) +
    fr(
      '<b>20. Другой вариант действий набора</b>: ряд под последней карточкой.',
      footer,
      'Обе кнопки рядом и на виду после просмотра набора. Минус: при шести карточках ряд в шести экранах ниже; страницы броска так не делают.'
    ) +
    `</div>`;
  return page('Вариант B - «Настроить», варианты', body);
}

/* ---------- 1280 ---------- */
function deskPage() {
  const head = (lit) =>
    `<div class="head"><h1>Бросок</h1><span class="pill">Обычные правила</span><span class="pill">Альтернативные таблицы</span><span class="pill on${lit ? ' new' : ''}">Вся база</span><span class="pill">Дополнения ▾</span><button class="btn sm">⌂ Открывать при запуске</button></div>`;
  const pane = (c, inner, mark) =>
    `<div class="pane${mark ? ' new' : ''}">${c}<div style="margin-top:14px">${inner}</div></div>`;
  const desk = scr(
    deskHead() +
      `<main>${head(true)}<div class="row" style="align-items:flex-start;gap:24px">${pane(ctrlTyped(6), howMany(true, typeRows(T2, SET_V)) + tierChips('2') + srcFold('все 14 книг, без сеттингов', false) + ownSwitch(false, '12 подходят'), true)}<div class="grow"><div class="rl" style="margin-top:0"><h2>Бросок: 6 предметов</h2><button class="btn new">+ Все в список ▾</button><button class="btn new">Скопировать все</button></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:0 16px">${SET.map((id) => '<div>' + card(id, { max: 45 }) + '</div>').join('')}</div></div></div></main>`,
    { dk: true }
  );
  const single = scr(
    deskHead() +
      `<main>${head()}<div class="row" style="align-items:flex-start;gap:24px">${pane(ctrl(1), howMany(false) + tierChips('Артефакты') + srcFold('все 14 книг, без сеттингов', false))}<div style="width:380px"><div class="rl" style="margin-top:0"><h2>Бросок: 1 предмет</h2></div>${card('voa2_a3', { face: 'tall', max: 90 })}</div></div></main>`,
    { dk: true }
  );
  const body =
    `<h1 class="doc">Вариант B - режим «Вся база», 1280 (колонка 1180)</h1>` +
    nav('option-b-desktop.html') +
    `<p class="doc">С 761 px настройки стоят в панели 320 px под рядом управления (как на «Обычных правилах»), а «Все в список» и «Скопировать все» - две кнопки в строке результата, где другие страницы броска держат «Скопировать все варианты».</p><div class="frames">` +
    fr(
      '<b>21. Ранг 2, «По типам»</b>',
      desk,
      'Четвёртая «таблетка» в голове; с 761 до 999 px таблетки и так на своём ряду. Порядок кнопок набора - как в панели выбора: «В список», потом копирование.',
      true
    ) +
    fr(
      '<b>22. Один артефакт</b> - высокая лицевая сторона, кнопок набора нет.',
      single,
      'Один результат до 380 px - высокая лицевая сторона.',
      true
    ) +
    `</div>`;
  return page('Вариант B - «Вся база», 1280', body);
}

/* ---------- index ---------- */
function index() {
  const VERDICT = { in: ['v-in', 'в задаче'], no: ['v-no', 'отклонено'] };
  const v = (k) => `<span class="verdict ${VERDICT[k][0]}">${VERDICT[k][1]}</span>`;
  const rows = [
    ['Счётчик (число) и «Бросить» на первом экране', 'основной путь: N любых предметов', 'in'],
    [
      '«Настроить»: ранг как строка фильтра («Все», несколько)',
      'набор ранга, партия на стыке рангов',
      'in'
    ],
    ['Чип ранга «Проклятые предметы»', 'ловушка или сюжетный предмет', 'in'],
    ['«Сколько»: «Любые» или «По типам» (счётчик на тип)', 'лавка или награда по типам', 'in'],
    [
      '«Источник» (складка): книги «Все», сеттинги выключены',
      'только официальные книги; кампания сеттинга',
      'in'
    ],
    ['«Свои предметы» (выключено)', 'мастер со своими предметами', 'in'],
    ['Перебросить одну, без повторов', 'заменить одну карточку', 'in'],
    ['«Все в список», «Скопировать все»', 'подготовка; игрок без аккаунта', 'in'],
    ['MCP: раздел catalog в инструменте roll', 'агент ИИ', 'in'],
    [
      'Свои предметы через MCP: roll_with_my_items на /mcp/me',
      'агент со входом (решение 21)',
      'in'
    ],
    [
      'Список в том же вызове броска',
      'агент сразу пишет набор в список; бросок не пишет (решение 24)',
      'no'
    ],
    ['Печать набора', 'через список', 'no'],
    ['Хват, дальность, тип урона', 'подбор под персонажа (это таблицы)', 'no'],
    ['Ссылка или зерно броска', 'повторить бросок', 'no'],
    ['Замок карточки, сохранение настроек, справка', '-', 'no']
  ];
  const body =
    `<h1 class="doc">«Вся база» - режим броска по всему каталогу</h1>` +
    `<p class="doc">Макеты к задаче randomizer после ответов владельца 1-24: вариант B, основной путь - счётчик и «Бросить» рядом с ним; всё остальное - в «Настроить». Направление, а не спецификация. Розовая рамка - новое.</p>` +
    `<div class="ovl">` +
    `<a class="oc rec" href="option-b-roll-mode.html"><h3>360: режим и набор</h3><p>Вход, первый заход, основной путь, «Настроить», режим «По типам», действия набора в «Ещё», копирование без входа, переброс.</p></a>` +
    `<a class="oc" href="option-b-edges.html"><h3>360: края и список</h3><p>Малый и пустой пул, ранг «Проклятые предметы», добавление броска в список.</p></a>` +
    `<a class="oc" href="option-b-sheet.html"><h3>360: «Настроить»</h3><p>Источник и сеттинги (все выключены), только официальные книги, ранги 1 и 2, свои предметы, самая простая форма, другое место действий набора.</p></a>` +
    `<a class="oc" href="option-b-desktop.html"><h3>1280</h3><p>Панель 320 px, две кнопки набора, один артефакт.</p></a>` +
    `</div><h2 class="doc">Пул по правилу R1 (без стартовых предметов и своих предметов)</h2>` +
    `<div style="overflow-x:auto" class="tw"><table class="dt"><tr><th>Тип</th><th>Все ранги*</th><th>1</th><th>2</th><th>3</th><th>4</th><th>Артефакты</th><th>Проклятые</th></tr>` +
    `<tr><td>Основное оружие</td><td>274 / 305</td><td>73 / 104</td><td>140 / 146</td><td>140 / 146</td><td>113 / 119</td><td>1</td><td>0</td></tr>` +
    `<tr><td>Вторичное оружие</td><td>70 / 82</td><td>22 / 34</td><td>39 / 44</td><td>33 / 38</td><td>27 / 32</td><td>0</td><td>0</td></tr>` +
    `<tr><td>Броня</td><td>72 / 79</td><td>12 / 19</td><td>32 / 35</td><td>29 / 32</td><td>29 / 32</td><td>0</td><td>0</td></tr>` +
    `<tr><td>Предметы</td><td>538</td><td>66</td><td>93</td><td>88</td><td>63</td><td>7</td><td>5</td></tr>` +
    `<tr><td>Расходники</td><td>306 / 308</td><td>56</td><td>74</td><td>75</td><td>51</td><td>1</td><td>0</td></tr>` +
    `<tr><td>Любой тип</td><td>1260 / 1312</td><td>229 / 279</td><td>378 / 392</td><td>365 / 379</td><td>283 / 297</td><td>9</td><td>5</td></tr></table></div>` +
    `<p class="doc">До косой черты - без сеттингов, после - со всеми четырьмя. * Без 14 артефактов и проклятых; «Все» их включает. Линия улучшений - одна запись на случайном ранге (решение 5). Ранг предмета или расходника: ранг книги (Vault of Ages) плюс совет альтернативных таблиц для Core и H&amp;F (решение 4); у остальных книг ранга нет - они только при «Все».</p>` +
    `<h2 class="doc">MCP: тот же бросок для агента</h2><p class="doc">Раздел <code>catalog</code> в <code>list_rolls</code> и тот же инструмент <code>roll</code> с новыми необязательными полями - на <code>/mcp</code> и <code>/mcp/me</code>, без своих предметов: публичный уровень не читает токен. На <code>/mcp/me</code> ещё <code>roll_with_my_items</code> (решение 21): те же поля, и в пул всегда входят свои предметы читателя, прочитанные его токеном. Пул, ранги и бросок - тот же модуль, что у приложения. За вызов - не больше 10 записей (как <code>get_records</code>); остальное - новым вызовом с <code>exclude</code>. Добавить в список - вторым вызовом <code>add_to_list</code>; список в том же вызове не передаётся: бросок ничего не пишет (решение 24).</p>` +
    `<pre class="doc" style="font:13px/1.5 var(--mono);color:var(--txt-soft);white-space:pre-wrap">roll { "section": "catalog", "count": 6, "tiers": ["2"] }
roll { "section": "catalog", "counts": { "weapon": 2, "armor": 1, "consumable": 2 }, "tiers": ["2"], "books": ["core", "hnf"] }
roll { "section": "catalog", "count": 1, "tiers": ["C"] }
roll { "section": "catalog", "counts": { "weapon": 1 }, "tiers": ["2"], "exclude": ["q41", "dve2"] }
roll_with_my_items { "count": 6, "tiers": ["1", "2"], "frames": ["beast_feast"] }
add_to_list { "list_id": "...", "entries": [{ "id": "<свой uuid>", "record_id": "q41" }, ...] }</pre>` +
    `<h2 class="doc">Итог аудита</h2><div style="overflow-x:auto" class="tw"><table class="dt"><tr><th>Что</th><th>Для какого случая</th><th>Вердикт</th></tr>${rows.map(([a, b, k]) => `<tr><td>${a}</td><td>${b}</td><td>${v(k)}</td></tr>`).join('')}</table></div>` +
    `<p class="doc">Полная таблица компромиссов - plan.md, раздел «Trade-off findings».</p>`;
  return page('«Вся база» - обзор', body);
}

const [rollMode, edges] = phonePage();
const pages = {
  'index.html': index(),
  'option-b-roll-mode.html': rollMode,
  'option-b-edges.html': edges,
  'option-b-sheet.html': sheetPage(),
  'option-b-desktop.html': deskPage()
};
for (const [f, html] of Object.entries(pages)) {
  fs.writeFileSync(path.join(OUT, f), html);
  console.log(f, 'bytes', Buffer.byteLength(html), 'urlenc', encodeURIComponent(html).length);
}
