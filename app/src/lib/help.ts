/* What each roll page explains about itself, off the `help` block in app.js.
 *
 * The live app keeps these as HTML strings and injects them. Here a paragraph
 * is a shape instead: a run of text, links and bold words. Nothing has to be
 * injected to render it.
 *
 * This is the product's own text, so it is Russian and English rather than
 * source prose, and the em dashes in it are the ones the live app prints.
 */

import type { Lang } from './types.js';

export interface HelpLink {
  href: string;
  label: string;
}

/** A word in bold partway through a run, rather than opening one. */
export interface HelpBold {
  b: string;
}

/** A run of a paragraph: plain text, a link or a bold word. */
export type HelpPart = string | HelpLink | HelpBold;

export interface HelpPara {
  /** The bold opening of a paragraph, where the live text has one. */
  lead?: string;
  parts: HelpPart[];
}

export interface Help {
  /** The name of the help's button: what the help is about (the Same Label Rule). */
  button: string;
  paragraphs: HelpPara[];
}

/** A paragraph of plain text, which is most of them. */
const p = (text: string): HelpPara => ({ parts: [text] });

/** One of the Core rules help's four placement lines: the rarity in bold, then its places. */
const rarityLine = (word: string, where: string): HelpPara => ({
  lead: word,
  parts: [` - ${where}`]
});

const WONDROUS: Record<Lang, Help> = {
  ru: {
    button: 'Об этой таблице',
    paragraphs: [
      p(
        'В таблице 119 позиций, а не 100 - столько предметов описано в самом дополнении. Кости на такой диапазон не бывает, поэтому кнопка выбирает позицию случайно. Если бросаете d100 за столом, введите выпавшее число в поле «Результат броска».'
      ),
      p(
        'Порядок взят из книги: там предметы отсортированы по английскому алфавиту, а не по силе. В русском переводе он поэтому выглядит произвольным. Большинство предметов слабые или средние.'
      ),
      p(
        'Часть предметов улучшается до более сильных. На карточке такая связь показана отдельной строкой, по ней же можно перейти ко второму предмету. Мастер может потребовать для улучшения бросок Искусности или Знания.'
      ),
      p(
        'Часть предметов рассчитана на окружения и сюжеты своей книги: вне их вещь может оказаться бесполезной или странной. Случайную выдачу отсюда стоит просматривать глазами, а не отдавать игрокам вслепую.'
      ),
      {
        parts: [
          'Источник: дополнение ',
          {
            href: 'https://www.drivethrurpg.com/en/product/552648/wondrous-environments',
            label: 'Wondrous Environments'
          },
          '.'
        ]
      }
    ]
  },
  en: {
    button: 'About this table',
    paragraphs: [
      p(
        'The table holds 119 entries rather than 100 - that is how many items the supplement actually describes. No die covers that range, so the button picks an entry at random. If you roll d100 at the table, type the number into the Roll result field.'
      ),
      p(
        "The order is the book's own: alphabetical by English name, not by power. Most items are weak to moderate."
      ),
      p(
        'Some items upgrade into stronger ones. The card shows that on its own line, and the link takes you to the second item. The GM may ask for a Finesse or Knowledge roll to make the upgrade.'
      ),
      p(
        'Some entries are written for the environments and plots of their own book: elsewhere they can be useless or simply odd. Look over what comes up here rather than handing it to the players unseen.'
      ),
      {
        parts: [
          'Source: the ',
          {
            href: 'https://www.drivethrurpg.com/en/product/552648/wondrous-environments',
            label: 'Wondrous Environments'
          },
          ' supplement.'
        ]
      }
    ]
  }
};

const DREAD: Record<Lang, Help> = {
  ru: {
    button: 'Об этой книге',
    paragraphs: [
      p(
        'В таблице 29 позиций - столько предметов описано в дополнении. Кости на такой диапазон не бывает, поэтому кнопка выбирает позицию случайно.'
      ),
      p(
        'Порядок взят из книги: сначала семь единиц снаряжения с характеристиками (их ранг книга указывает сама), затем предметы по английскому алфавиту.'
      ),
      p(
        'Книга не делит вещи на постоянные и расходуемые. Здесь это проставлено по смыслу описания: масла, гранаты и сыворотка помечены расходниками, остальное - предметами.'
      ),
      p(
        'Часть предметов рассчитана на окружения и сюжеты своей книги: вне их вещь может оказаться бесполезной или странной. Случайную выдачу отсюда стоит просматривать глазами, а не отдавать игрокам вслепую.'
      ),
      {
        parts: [
          'Источник: дополнение ',
          {
            href: 'https://www.drivethrurpg.com/en/product/573714/dread-gm-toolbox-for-daggerheart',
            label: 'Dread GM Toolbox for Daggerheart'
          },
          '.'
        ]
      }
    ]
  },
  en: {
    button: 'About this book',
    paragraphs: [
      p(
        'The table has 29 entries, which is how many the supplement describes. No die covers that range, so the button picks an entry at random.'
      ),
      p(
        'The order follows the book: seven pieces of equipment with statistics first (the book states their tier), then the items in English alphabetical order.'
      ),
      p(
        'The book does not sort these into permanent and single-use. That split is made here from what each entry describes: oils, grenades and the serum are marked as consumables, the rest as items.'
      ),
      p(
        'Some entries are written for the environments and plots of their own book: elsewhere they can be useless or simply odd. Look over what comes up here rather than handing it to the players unseen.'
      ),
      {
        parts: [
          'Source: the ',
          {
            href: 'https://www.drivethrurpg.com/en/product/573714/dread-gm-toolbox-for-daggerheart',
            label: 'Dread GM Toolbox for Daggerheart'
          },
          ' supplement.'
        ]
      }
    ]
  }
};

const VOA_V1: HelpLink = {
  href: 'https://www.drivethrurpg.com/en/product/562876/vault-of-ages-volume-1',
  label: 'Vault of Ages Volume 1'
};
const VOA_V2: HelpLink = {
  href: 'https://www.drivethrurpg.com/en/product/567176/vault-of-ages-volume-2',
  label: 'Volume 2'
};
const VOA_V3: HelpLink = {
  href: 'https://www.drivethrurpg.com/en/product/574145/vault-of-ages-volume-3',
  label: 'Volume 3'
};
const VOA_V4: HelpLink = {
  href: 'https://www.drivethrurpg.com/en/product/582544/vault-of-ages-volume-4',
  label: 'Volume 4'
};

/** Four links in one sentence, which is why a paragraph is a run of parts. */
const voaSource = (before: string): HelpPara => ({
  parts: [before, VOA_V1, ', ', VOA_V2, ', ', VOA_V3, ', ', VOA_V4, '.']
});

const VOA: Record<Lang, Help> = {
  ru: {
    button: 'Об этой книге',
    paragraphs: [
      p(
        'Четыре тома одного автора: 144 карточки, разложенные по рангам. Своей таблицы броска у книги нет, поэтому и разделов шесть - четыре ранга плюс артефакты и проклятые предметы, ровно как в самих томах. Бросок идёт внутри выбранного раздела: ранг 1 и артефакт - награды разного веса, и на одной кости им не место.'
      ),
      {
        lead: 'Стоимость Призыва.',
        parts: [
          ' Вещи из этой книги сильнее того, что лежит в Core, поэтому у большинства есть Стоимость Призыва. Если баланс важен, пусть игрок платит её Стрессом и меняет предмет на одну из карт домена в Руке - только тогда предмет считается снаряжённым. Если баланс не важен, правило можно не применять.'
        ]
      },
      {
        lead: 'Артефакты.',
        parts: [
          ' Предметы из легенд: последствия применения некоторых способны изменить мир и вытянуть на себе целую кампанию. Их не раздают всем - они должны появляться редко и работать на историю.'
        ]
      },
      {
        lead: 'Проклятые предметы.',
        parts: [
          ' Дают сильное преимущество, но не бесплатно. Когда персонаж запускает проклятие, карта немедленно занимает место одной из карт в его Руке, и предмет привязывается навсегда. Снять его можно только трудным заданием, мощной магией или особыми обстоятельствами - условие придумывает Мастер или стол. Носить несколько проклятых предметов можно, но неразумно.'
        ]
      },
      voaSource(
        'Источник: четыре тома Криса ДеШамплейна, тома 1-2 в версии 1.5, том 3 в версии 1.6, том 4 в версии 1.2 - '
      )
    ]
  },
  en: {
    button: 'About this book',
    paragraphs: [
      p(
        'Four volumes by one author: 144 cards sorted by tier. The book has no roll table of its own, so there are six sections here - four tiers plus artifacts and cursed objects, exactly as the volumes are laid out. The roll happens inside the section you pick: a tier 1 item and an artifact are rewards of a different weight and do not belong on one die.'
      ),
      {
        lead: 'Recall Cost.',
        parts: [
          ' Items in this book are often stronger than those in Core, so most carry a Recall Cost. If balance matters at your table, have the player pay it in Stress and swap the item for one of the domain cards in their loadout - only then does it count as equipped. If balance does not matter, skip the rule.'
        ]
      },
      {
        lead: 'Artifacts.',
        parts: [
          ' Objects out of legend: the consequences of using some of them can reshape a world and carry a whole campaign. Do not hand them to everyone - they should be rare and serve the story.'
        ]
      },
      {
        lead: 'Cursed objects.',
        parts: [
          ' A strong benefit that is not free. The moment a character triggers the curse, the card takes the place of one of the cards in their loadout, and the item is bound to them permanently. Removing it takes a hard task, powerful magic or special circumstances - the GM or the table invents the condition. Carrying several cursed objects is possible but unwise.'
        ]
      },
      voaSource(
        'Source: four volumes by Chris DeChamplain, Volumes 1-2 at v1.5, Volume 3 at v1.6, Volume 4 at v1.2 - '
      )
    ]
  }
};

const DV_LINK: HelpLink = {
  href: 'https://www.drivethrurpg.com/en/product/581246/the-dragon-s-vault',
  label: "The Dragon's Vault"
};

const DV: Record<Lang, Help> = {
  ru: {
    button: 'Об этой книге',
    paragraphs: [
      p(
        'В таблице 145 позиций - 68 предметов, 9 расходников и 68 единиц оружия и брони. Кости на такой диапазон не бывает, поэтому кнопка выбирает позицию случайно.'
      ),
      p(
        'Сначала идёт добыча, потом оружие и броня, и то и другое в порядке книги. Дополнение прямо говорит, что своей таблицы броска у него нет: находку стоит подбирать по истории, а не бросать вслепую - кнопка здесь только на случай, когда бросок всё же нужен.'
      ),
      p(
        'Оружие и броня из этой книги есть и в таблицах снаряжения - там их отбирает фильтр «Источник». Фроствирд улучшается в два шага, от Дремлющего до Возвышенного. Уголёк и Искра - комплект: на карточке каждого есть строка «Комплект» и их общее свойство «Пылающие близнецы».'
      ),
      { parts: ['Источник: дополнение ', DV_LINK, '.'] }
    ]
  },
  en: {
    button: 'About this book',
    paragraphs: [
      p(
        'The table holds 145 entries - 68 items, 9 consumables and 68 weapons and armor. No die covers that range, so the button picks an entry at random.'
      ),
      p(
        "Loot comes first, then the weapons and armor, each in the book's own order. The supplement says outright that it has no roll table of its own: pick a find for the story rather than rolling it blind - the button here is only for when a roll is still wanted."
      ),
      p(
        'The weapons and armor from this book are in the equipment tables too - the "Source" filter picks them out there. Frostwyrd upgrades in two steps, Dormant to Exalted. Ember and Spark are a set: each card carries a "Set" line and their shared Blazing Twins bonus.'
      ),
      { parts: ['Source: the ', DV_LINK, ' supplement.'] }
    ]
  }
};

const ARAZO_LINK: HelpLink = {
  href: 'https://www.drivethrurpg.com/en/product/581640/the-guide-to-arazo-s-artifacts',
  label: "The Guide to Arazo's Artifacts"
};

const ARAZO: Record<Lang, Help> = {
  ru: {
    button: 'Об этой книге',
    paragraphs: [
      p(
        'Бросок выбирает из 27 позиций - 10 предметов и 17 единиц снаряжения (оружие и броня), в порядке книги. Кости на такой диапазон не бывает, поэтому кнопка выбирает позицию случайно.'
      ),
      p(
        'Своей таблицы броска у книги нет, вместо неё - «Предназначение»: на нулевой сессии каждый игрок выбирает из всех карточек четыре интересные, а мастер раскладывает их по ролям в кампании. Слух - о предмете только говорят; Немезида - им владеет враг; Приз - его нужно заслужить или купить; Суждённый - он найдётся сам, в нужный момент. Кнопка здесь только на случай, когда бросок всё же нужен.'
      ),
      p(
        'Все семнадцать единиц снаряжения растут вместе с владельцем: у каждой четыре версии - базовая, Улучшенная, Продвинутая и Легендарная. Бросок даёт базовую версию; остальные три открываются из карточки, в ряду «Ранг». Урон, пороги и часть свойств мы подогнали под оружие и броню из Core, поэтому они отличаются от книги.'
      ),
      { parts: ['Источник: дополнение ', ARAZO_LINK, '.'] }
    ]
  },
  en: {
    button: 'About this book',
    paragraphs: [
      p(
        "A roll picks from 27 entries - 10 items and 17 pieces of equipment (weapons and armor), in the book's own order. No die covers that range, so the button picks an entry at random."
      ),
      p(
        'The book has no roll table; it offers Destiny instead: at session zero each player picks four cards that interest them from the whole set, and the GM gives each a role in the campaign. A Rumor is only talked about; a Nemesis item is borne by an enemy; a Prize must be earned or bought; a Fated item turns up on its own, at the right moment. The button is here only for when a roll is still wanted.'
      ),
      p(
        'All seventeen pieces of equipment grow with their bearer: each has four versions - base, Improved, Advanced and Legendary. A roll gives the base version; open the card to reach the other three in its "Tier" row. Damage, thresholds and some feature text are matched to the Core weapons and armor by this site, so they differ from the book.'
      ),
      { parts: ['Source: the ', ARAZO_LINK, ' supplement.'] }
    ]
  }
};

const COMMUNITY_LINK: HelpLink = {
  href: 'https://www.drivethrurpg.com/en/product/558159/community-magic-items-a-daggerheart-compatible-toolkit',
  label: 'Community Magic Items'
};

const COMMUNITY: Record<Lang, Help> = {
  ru: {
    button: 'Об этих предметах',
    paragraphs: [
      p(
        'Предметы каждого сообщества перечислены по возрастанию редкости: 1 - самый простой, 10 - самый сильный.'
      ),
      p(
        'Такие предметы уместны как награда от сообщества, семейная реликвия или находка на его территории.'
      ),
      { parts: ['Источник: дополнение ', COMMUNITY_LINK, '.'] }
    ]
  },
  en: {
    button: 'About these items',
    paragraphs: [
      p(
        'Each community lists its items in ascending order of rarity: 1 is the humblest, 10 the most powerful.'
      ),
      p(
        'They fit best as a reward from that community, a family heirloom, or a find on its territory.'
      ),
      { parts: ['Source: the ', COMMUNITY_LINK, ' supplement.'] }
    ]
  }
};

const MWT_SPOROPOLIS: HelpLink = {
  href: 'https://heartofdaggers.com/products/sporopolis-item-and-domain-cards/',
  label: 'Sporopolis'
};
const MWT_WAGERWOOD: HelpLink = {
  href: 'https://heartofdaggers.com/products/wagerwood-item-and-domain-cards/',
  label: 'Wagerwood'
};
const MWT_WARRENS: HelpLink = {
  href: 'https://heartofdaggers.com/products/warrin-warrens-items-and-domains/',
  label: "Warrin' Warrens"
};
const MWT_GODSVALE: HelpLink = {
  href: 'https://heartofdaggers.com/products/godsvale-items-and-domains/',
  label: 'Godsvale'
};
const MWT_HORNET: HelpLink = {
  href: 'https://heartofdaggers.com/products/hornet-hold-items-and-domains/',
  label: 'Hornet Hold'
};
const MWT_DROME: HelpLink = {
  href: 'https://heartofdaggers.com/products/the-drome-items-and-domains/',
  label: 'The Drome'
};

const MWT: Record<Lang, Help> = {
  ru: {
    button: 'Об этой книге',
    paragraphs: [
      p(
        'В разделе шесть миров Many Worlds Tavern, у каждого своя колода: Спорополис - 20 карточек, Лес Пари - 20, Воюющие Норы - 21, Долина Богов - 20, Оплот Шершней - 11, Дром - 17. Сначала выберите мир, потом бросьте кость: в колоде из 20 карточек это d20. На 11, 17 и 21 карточку кости не бывает, поэтому там кнопка выбирает позицию случайно.'
      ),
      p(
        'В колодах есть предметы, расходники, оружие и броня, в порядке карточек набора. На карточках Оплота Шершней и Дрома номеров нет, поэтому там сначала оружие, потом броня, предметы и расходники, а внутри - по английскому названию. Такие находки уместнее всего, когда группа путешествует по этому миру. Оружие и броня есть и в таблицах снаряжения - там их отбирает фильтр «Источник».'
      ),
      p(
        'В наборах есть ещё карточки доменов - их здесь нет, это не добыча. Редкость, напечатанную на карточках предметов, мы тоже не переносим.'
      ),
      {
        parts: [
          'Источник: наборы карточек ',
          MWT_SPOROPOLIS,
          ', ',
          MWT_WAGERWOOD,
          ', ',
          MWT_WARRENS,
          ', ',
          MWT_GODSVALE,
          ', ',
          MWT_HORNET,
          ' и ',
          MWT_DROME,
          ' от Many Worlds Tavern.'
        ]
      }
    ]
  },
  en: {
    button: 'About this book',
    paragraphs: [
      p(
        "This section holds the six realms of Many Worlds Tavern, each with its own deck: Sporopolis has 20 cards, Wagerwood 20, Warrin' Warrens 21, Godsvale 20, Hornet Hold 11 and The Drome 17. Pick a realm, then roll: a 20-card deck rolls a d20. No die covers 11, 17 or 21, so there the button picks an entry at random."
      ),
      p(
        'The decks hold items, consumables, weapons and armor, in the set\'s own card order. Hornet Hold and The Drome print no card numbers, so their decks run weapons, armor, items, then consumables, each by name. They fit best as finds while the party travels that realm. The weapons and armor are in the equipment tables too - the "Source" filter picks them out there.'
      ),
      p(
        'The sets also carry domain cards; they are not here, because they are not loot. The rarity printed on the item cards is not carried over either.'
      ),
      {
        parts: [
          'Source: the ',
          MWT_SPOROPOLIS,
          ', ',
          MWT_WAGERWOOD,
          ', ',
          MWT_WARRENS,
          ', ',
          MWT_GODSVALE,
          ', ',
          MWT_HORNET,
          ' and ',
          MWT_DROME,
          ' card sets by Many Worlds Tavern.'
        ]
      }
    ]
  }
};

const PH_V1: HelpLink = {
  href: 'https://www.drivethrurpg.com/en/product/547537/pistolheart-volume-1',
  label: 'Pistolheart Volume 1'
};
const PH_V2: HelpLink = {
  href: 'https://www.drivethrurpg.com/en/product/564429/pistolheart-volume-2',
  label: 'Volume 2'
};
const PH_V3: HelpLink = {
  href: 'https://www.drivethrurpg.com/en/product/578612/pistolheart-volume-3',
  label: 'Volume 3'
};

const PH: Record<Lang, Help> = {
  ru: {
    button: 'Об этой книге',
    paragraphs: [
      p(
        'Бросок выбирает из 45 позиций трёх томов - 18 предметов, 7 расходников, 16 единиц оружия и 4 единицы брони, в порядке книг. Кости на такой диапазон не бывает, поэтому кнопка выбирает позицию случайно.'
      ),
      p(
        'Шестнадцать видов оружия растут вместе с владельцем: у каждого четыре версии - базовая, Улучшенная, Продвинутая и Легендарная. Бросок даёт базовую версию; остальные открываются из карточки, в ряду «Ранг». Оружие и броня есть и в таблицах снаряжения - там их отбирает фильтр «Источник».'
      ),
      p(
        'Третий том добавляет магические сёдла и инфузии. Правила верховой езды, сёдел, инфузий и состояния Особо Разыскиваемый - в карточках правил на записях, которые на них ссылаются.'
      ),
      { parts: ['Источник: три тома Карлоса Сиско - ', PH_V1, ', ', PH_V2, ', ', PH_V3, '.'] }
    ]
  },
  en: {
    button: 'About this book',
    paragraphs: [
      p(
        "A roll picks from 45 entries over three volumes - 18 items, 7 consumables, 16 weapons and 4 armor pieces, in the books' own order. No die covers that range, so the button picks an entry at random."
      ),
      p(
        'Sixteen weapons grow with their bearer: each has four versions - base, Improved, Advanced and Legendary. A roll gives the base version; open the card to reach the others in its "Tier" row. The weapons and armor are in the equipment tables too - the "Source" filter picks them out there.'
      ),
      p(
        'Volume 3 adds magic saddles and Infusions. The rules for mounts, saddles, Infusions and the Most Wanted condition are rule cards on the records that point at them.'
      ),
      {
        parts: [
          'Source: three volumes by Carlos Cisco - ',
          PH_V1,
          ', ',
          PH_V2,
          ', ',
          PH_V3,
          '.'
        ]
      }
    ]
  }
};

const LR_LINK: HelpLink = {
  href: 'https://heartofdaggers.com/products/the-last-round-table/',
  label: 'The Last Round Table'
};

const LR: Record<Lang, Help> = {
  ru: {
    button: 'Об этой книге',
    paragraphs: [
      p(
        'В таблице 26 позиций - 11 предметов, 12 расходников и 3 единицы оружия, в порядке книги. Кости на такой диапазон не бывает, поэтому кнопка выбирает позицию случайно.'
      ),
      p(
        'Книга описывает живую таверну, и многие находки связаны с ней. Рецепты, купчая на таверну и фруктовый кекс ссылаются на карточки правил. Оружие есть и в таблицах снаряжения - там его отбирает фильтр «Источник».'
      ),
      { parts: ['Источник: дополнение ', LR_LINK, '.'] }
    ]
  },
  en: {
    button: 'About this book',
    paragraphs: [
      p(
        "The table holds 26 entries - 11 items, 12 consumables and 3 weapons, in the book's own order. No die covers that range, so the button picks an entry at random."
      ),
      p(
        'The book describes a living tavern, and many finds belong to it. The recipes, the deed to the tavern and the fruitcake point at rule cards. The weapons are in the equipment tables too - the "Source" filter picks them out there.'
      ),
      { parts: ['Source: the ', LR_LINK, ' supplement.'] }
    ]
  }
};

const VH_LINK: HelpLink = {
  href: 'https://heartofdaggers.com/products/escape-the-veiled-halls/',
  label: 'Escape the Veiled Halls'
};

const VH: Record<Lang, Help> = {
  ru: {
    button: 'Об этой книге',
    paragraphs: [
      p(
        'В разделе 15 позиций приключения - 7 предметов и 8 расходников, в порядке книги. Кости на такой диапазон не бывает, поэтому кнопка выбирает позицию случайно.'
      ),
      p(
        'Зелье Воспоминаний улучшается до Большого Зелья Воспоминаний, а Зелье Предвидения - до Легендарного Зелья Предвидения.'
      ),
      { parts: ['Источник: приключение ', VH_LINK, '.'] }
    ]
  },
  en: {
    button: 'About this book',
    paragraphs: [
      p(
        "This section holds the adventure's 15 entries - 7 items and 8 consumables, in the book's own order. No die covers that range, so the button picks an entry at random."
      ),
      p(
        'The Remembrance Potion upgrades to the Major Remembrance Potion, and the Foresight Potion to the Legendary Foresight Potion.'
      ),
      { parts: ['Source: the ', VH_LINK, ' adventure.'] }
    ]
  }
};

const FA_V1: HelpLink = {
  href: 'https://heartofdaggers.com/products/fitzgibbons-antiques-oddities-vol-1/',
  label: "Fitzgibbon's Antiques & Oddities Volume 1"
};
const FA_V2: HelpLink = {
  href: 'https://heartofdaggers.com/products/fitzgibbons-antiques-oddities-vol-2/',
  label: 'Volume 2'
};

const FA: Record<Lang, Help> = {
  ru: {
    button: 'Об этой книге',
    paragraphs: [
      p(
        'Бросок выбирает из 36 позиций двух томов - 18 предметов, 14 расходников и 4 единицы оружия, в порядке книг. Кости на такой диапазон не бывает, поэтому кнопка выбирает позицию случайно.'
      ),
      p(
        'Четыре находки дают Трансформацию - Оборотня, Ожившего, Призрака или Вампира; её карточка правил есть на записи. Оружие есть и в таблицах снаряжения - там его отбирает фильтр «Источник».'
      ),
      { parts: ['Источник: два тома А. Э. Ван Флит - ', FA_V1, ', ', FA_V2, '.'] }
    ]
  },
  en: {
    button: 'About this book',
    paragraphs: [
      p(
        "A roll picks from 36 entries over two volumes - 18 items, 14 consumables and 4 weapons, in the books' own order. No die covers that range, so the button picks an entry at random."
      ),
      p(
        'Four finds grant a Transformation - Werewolf, Reanimated, Ghost or Vampire; its rule card is on the record. The weapons are in the equipment tables too - the "Source" filter picks them out there.'
      ),
      { parts: ['Source: two volumes by A.E. Van Fleet - ', FA_V1, ', ', FA_V2, '.'] }
    ]
  }
};

const FF_V1: HelpLink = {
  href: 'https://heartofdaggers.com/products/formidable-flasks/',
  label: 'Formidable Flasks'
};
const FF_V2: HelpLink = {
  href: 'https://heartofdaggers.com/products/formidable-flasks-and-how-to-brew-them/',
  label: 'Formidable Flasks and How to Brew Them'
};

const FF: Record<Lang, Help> = {
  ru: {
    button: 'Об этой книге',
    paragraphs: [
      p(
        'В разделе семь частей по шесть фляг. Книги бросают 2d6: первая кость выбирает часть, вторая - флягу. Здесь так же: выберите семейство, потом бросьте d6.'
      ),
      p(
        'Базовые Фляги - шесть фляг одностраничной таблицы. У каждой шесть эффектов списком: номер эффекта решает ещё один бросок d6 по карточке.'
      ),
      p(
        'Шесть семейств второй книги - 36 варев со своими названиями. На каждом из них две карточки правил: как сварить варево и что делает варево, сваренное со Страхом. Припасы для варки - не находки, они есть в карточке варки.'
      ),
      { parts: ['Источник: ', FF_V1, ' и ', FF_V2, ' от Honey Roll.'] }
    ]
  },
  en: {
    button: 'About this book',
    paragraphs: [
      p(
        'This section holds seven parts of six flasks. The books roll 2d6: the first die picks the part, the second the flask. Here too: pick a family, then roll a d6.'
      ),
      p(
        'Basic Flasks are the six flasks of the one-page table. Each lists six effects: another d6, rolled on the card, picks the effect.'
      ),
      p(
        'The six families of the second book are 36 named flasks. Each of them carries two rule cards: how to brew the flask, and what a Fearbrewed flask does. The brewing supplies are not finds; they are in the brewing card.'
      ),
      { parts: ['Source: ', FF_V1, ' and ', FF_V2, ' by Honey Roll.'] }
    ]
  }
};

const STD: Record<Lang, Help> = {
  ru: {
    button: 'Где какая редкость',
    paragraphs: [
      rarityLine('Обычная', 'заброшенный лагерь, обычная лавка.'),
      rarityLine('Необычная', 'ограниченный товар в лавке, тайник в лагере, часть награды.'),
      rarityLine(
        'Редкая',
        'под замком в лавке, единственная награда за работу, вещи сильного НИП.'
      ),
      rarityLine(
        'Легендарная',
        'единственная в своём роде, награда за смертельно опасное дело, сокровище могущественного противника.'
      )
    ]
  },
  en: {
    button: 'Where each rarity is',
    paragraphs: [
      rarityLine('Common', 'an abandoned camp, a local shop.'),
      rarityLine('Uncommon', 'limited stock in a shop, a stash in a camp, part of a reward.'),
      rarityLine(
        'Rare',
        "under lock and key, the sole reward for a job, a powerful NPC's possessions."
      ),
      rarityLine(
        'Legendary',
        "the only one of its kind, a reward for a deadly job, a powerful adversary's treasure."
      )
    ]
  }
};

const ALT_AUTHOR: HelpLink = {
  href: 'https://www.reddit.com/user/PrinceOfNowhereee/',
  label: 'PrinceOfNowhereee'
};
const ALT_POST: HelpLink = {
  href: 'https://www.reddit.com/r/daggerheart/comments/1v3z3gm/alternate_loot_tables_combining_hope_fear_with/',
  label: 'the Reddit post'
};

const ALT: Record<Lang, Help> = {
  ru: {
    button: 'Об этих таблицах',
    paragraphs: [
      p(
        'Предметы разнесены по колонкам «Надежда» и «Страх» по смыслу: в «Надежде» то, что помогает, защищает и решает задачи, в «Страхе» - то, что вредит, обманывает и работает исподтишка.'
      ),
      p(
        'Выберите редкость и бросьте Кости Дуальности. Игрок выбирает между вариантом по Кости Надежды и вариантом по Кости Страха.'
      ),
      p(
        'При критическом успехе, когда обе кости совпали, игрок берёт любую позицию из таблицы этой редкости, а Мастер может разрешить подняться на ступень выше.'
      ),
      p('Ранги у редкостей - рекомендация, а не ограничение.'),
      {
        parts: [
          'Автор таблиц: ',
          ALT_AUTHOR,
          '. Источник: ',
          { ...ALT_POST, label: 'пост на Reddit' },
          '.'
        ]
      }
    ]
  },
  en: {
    button: 'About these tables',
    paragraphs: [
      p(
        'Items are split between the Hope and Fear columns by theme: Hope holds what aids, protects and solves problems, Fear holds what harms, deceives and works by stealth.'
      ),
      p(
        'Choose a rarity and roll the Duality Dice. The player picks between the entry matching the Hope Die and the one matching the Fear Die.'
      ),
      p(
        'On a critical success, when both dice match, the player may take any entry from that rarity table, and the GM may allow jumping up a rarity.'
      ),
      p('Tiers attached to rarities are a recommendation, not a limit.'),
      { parts: ['Tables by ', ALT_AUTHOR, '. Source: ', ALT_POST, '.'] }
    ]
  }
};

const DAGGERHEART_SU: HelpLink = {
  href: 'https://ru.daggerheart.su/',
  label: 'daggerheart.su'
};

/**
 * The tables screen's data notes, «Об этих данных» (owner, 2026-10-29): where the data
 * comes from and the two facts a filter cannot show. How the page works is said
 * by its own controls, so no paragraph describes them.
 */
const TABLES: Record<Lang, Help> = {
  ru: {
    button: 'Об этих данных',
    paragraphs: [
      {
        lead: 'Источники.',
        parts: [
          ' Книги и дополнения Daggerheart, полный список - в подвале сайта; Core Set и Hope & Fear - с учётом эрраты. Русский текст Core - перевод ',
          DAGGERHEART_SU,
          '; остальные переводы названы там же, в подвале.'
        ]
      },
      {
        lead: 'Ранг в Wondrous Environments.',
        parts: [
          ' Книга не печатает ранг рядом с вещью: он взят у локации из таблицы «Loot items by environment».'
        ]
      },
      {
        lead: 'Класс и урон.',
        parts: [
          ' Класс - раздел книги, а не тип урона: оружие с уроном «физ/маг» есть в обоих фильтрах.'
        ]
      }
    ]
  },
  en: {
    button: 'About this data',
    paragraphs: [
      {
        lead: 'Sources.',
        parts: [
          ' Daggerheart books and supplements, listed in full in the site footer; the Core Set and Hope & Fear with the errata applied. The Russian text of Core is the ',
          DAGGERHEART_SU,
          ' translation; the footer credits the others.'
        ]
      },
      {
        lead: 'Tier in Wondrous Environments.',
        parts: [
          ' The book does not print the tier next to the item: it comes from the location in the "Loot items by environment" table.'
        ]
      },
      {
        lead: 'Class and damage.',
        parts: [
          ' Class is the table the book prints the weapon in, not its damage: a weapon that deals "phy or mag" is in both filters.'
        ]
      }
    ]
  }
};

const MT_V1: HelpLink = {
  href: 'https://heartofdaggers.com/products/mighty-treasures-volume-1/',
  label: 'Mighty Treasures Volume 1'
};
const MT_V2: HelpLink = {
  href: 'https://heartofdaggers.com/products/mighty-treasures-volume-2/',
  label: 'Volume 2'
};

const MT: Record<Lang, Help> = {
  ru: {
    button: 'Об этой книге',
    paragraphs: [
      p(
        'Бросок выбирает из 28 позиций двух томов - 13 предметов, 11 единиц оружия и 4 единицы брони, в порядке книг. Кости на такой диапазон не бывает, поэтому кнопка выбирает позицию случайно.'
      ),
      p(
        'Оружие и броня - с рангом и характеристиками из книги; они есть и в таблицах снаряжения - там их отбирает фильтр «Источник».'
      ),
      p(
        'Состояния, которые вводят предметы, описаны прямо в их тексте, поэтому карточек правил у книги нет.'
      ),
      { parts: ['Источник: два тома Якоба Бруннера - ', MT_V1, ', ', MT_V2, '.'] }
    ]
  },
  en: {
    button: 'About this book',
    paragraphs: [
      p(
        "A roll picks from 28 entries over two volumes - 13 items, 11 weapons and 4 armor pieces, in the books' own order. No die covers that range, so the button picks an entry at random."
      ),
      p(
        'The weapons and armor keep their printed tier and stats, and they are in the equipment tables too - the "Source" filter picks them out there.'
      ),
      p(
        'The conditions the items bring are defined in their own text, so the book has no rule cards.'
      ),
      { parts: ['Source: two volumes by Jakob Brunner - ', MT_V1, ', ', MT_V2, '.'] }
    ]
  }
};

const GB_BOOK: HelpLink = {
  href: 'https://heartofdaggers.com/products/grandams-bags-of-magic-mischief-and-merriment/',
  label: "Grandam's Bags of Magic, Mischief and Merriment"
};

const GB: Record<Lang, Help> = {
  ru: {
    button: 'Об этой книге',
    paragraphs: [
      p(
        'Бросок выбирает из 24 позиций книги - 18 предметов, 4 расходника и 2 единицы оружия, в порядке её таблицы d24. Кнопка выбирает позицию случайно.'
      ),
      p(
        'Оружие - с рангом и характеристиками из книги; оно есть и в таблице оружия - там его отбирает фильтр «Источник».'
      ),
      p(
        'Состояние, которое вводит оружие, описано прямо в его тексте, поэтому карточек правил у книги нет.'
      ),
      { parts: ['Источник: ', GB_BOOK, ' (Faidwen Homebrewery).'] }
    ]
  },
  en: {
    button: 'About this book',
    paragraphs: [
      p(
        "A roll picks from the book's 24 entries - 18 items, 4 consumables and 2 weapons, in the order of its d24 table. The button picks an entry at random."
      ),
      p(
        'The weapons keep their printed tier and stats, and they are in the weapon table too - the "Source" filter picks them out there.'
      ),
      p(
        'The condition a weapon brings is defined in its own text, so the book has no rule cards.'
      ),
      { parts: ['Source: ', GB_BOOK, ' (Faidwen Homebrewery).'] }
    ]
  }
};

const BW_BOOK: HelpLink = {
  href: 'https://heartofdaggers.com/products/bog-witch/',
  label: 'Bog Witch'
};

const BW: Record<Lang, Help> = {
  ru: {
    button: 'Об этой книге',
    paragraphs: [
      p(
        'Бросок выбирает из 25 позиций книги - 23 расходника и 2 единицы оружия: 1-20 - её таблица зелий с напечатанными номерами, 21-25 - ещё пять находок из книги. Кнопка выбирает позицию случайно.'
      ),
      p(
        'Оружие - с рангом и характеристиками из книги; оно есть и в таблице оружия - там его отбирает фильтр «Источник».'
      ),
      p(
        'Состояния, которые вводят зелья, описаны прямо в их тексте; трансформация и два противника вынесены в карточки правил.'
      ),
      { parts: ['Источник: ', BW_BOOK, ' (Rise Press).'] }
    ]
  },
  en: {
    button: 'About this book',
    paragraphs: [
      p(
        "A roll picks from the book's 25 entries - 23 consumables and 2 weapons: 1-20 are its potion table with the printed numbers, 21-25 are five more finds from the book. The button picks an entry at random."
      ),
      p(
        'The weapons keep their printed tier and stats, and they are in the weapon table too - the "Source" filter picks them out there.'
      ),
      p(
        'The conditions the potions bring are defined in their own text; the transformation and the two adversaries are on rule cards.'
      ),
      { parts: ['Source: ', BW_BOOK, ' (Rise Press).'] }
    ]
  }
};

const HELP: Record<string, Record<Lang, Help>> = {
  std: STD,
  alt: ALT,
  wondrous: WONDROUS,
  dread: DREAD,
  voa: VOA,
  dv: DV,
  arazo: ARAZO,
  community: COMMUNITY,
  mwt: MWT,
  ph: PH,
  lr: LR,
  vh: VH,
  fa: FA,
  ff: FF,
  mt: MT,
  gb: GB,
  bw: BW,
  tables: TABLES
};

/** What this section explains about itself, or null where nothing is written. */
export function helpFor(section: string, lang: Lang): Help | null {
  return HELP[section]?.[lang] ?? null;
}

/** Whether a part of a paragraph is a link to a book. */
export function isLink(part: HelpPart): part is HelpLink {
  return typeof part !== 'string' && 'href' in part;
}

/** Whether it is a word set in bold partway through the run. */
export function isBold(part: HelpPart): part is HelpBold {
  return typeof part !== 'string' && 'b' in part;
}
