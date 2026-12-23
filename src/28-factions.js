
const AVATARS = [
  { id: 'avatar_1', name: 'Странник Топей', img: 'assets/art/avatar_1.png' },
  { id: 'avatar_2', name: 'Хранитель Луны', img: 'assets/art/avatar_2.png' },
  { id: 'avatar_3', name: 'Страж Башни', img: 'assets/art/avatar_3.png' },
  { id: 'avatar_4', name: 'Рыцарь Заката', img: 'assets/art/avatar_4.png' },
  { id: 'avatar_5', name: 'Пепельный Дозорный', img: 'assets/art/avatar_5.png' },
  { id: 'avatar_6', name: 'Тень Предела', img: 'assets/art/avatar_6.png' },
];

const SLOT_COLORS = [
  { name: 'Золото', hex: '#e8b04a', rgb: [0.91, 0.69, 0.29], three: 0xe8b04a },
  { name: 'Багрянец', hex: '#d94848', rgb: [0.85, 0.28, 0.28], three: 0xd94848 },
  { name: 'Изумруд', hex: '#4ec486', rgb: [0.31, 0.77, 0.53], three: 0x4ec486 },
  { name: 'Лазурь', hex: '#6da8f2', rgb: [0.43, 0.66, 0.95], three: 0x6da8f2 },
];

const DIFFICULTIES = {
  easy: {
    key: 'easy', name: 'Странник', short: 'Лёгкий', color: '#9fd08a',
    lives: 25, startGold: 360, hpMul: 0.78, bossHpMul: 0.80, speedMul: 0.92,
    budgetMul: 0.85, bountyMul: 1.15, dmgMul: 0.85, armorCut: 0, eliteShift: 0,
    crisisEvery: 5, crisisPower: 0.7, eliteRegen: 0,
    desc: '25 ХП · +15% золота · враги слабее (-22% ХП)',
  },
  normal: {
    key: 'normal', name: 'Дозорный', short: 'Обычный', color: '#e8b04a',
    lives: 20, startGold: 300, hpMul: 1.0, bossHpMul: 1.0, speedMul: 1.0,
    budgetMul: 1.0, bountyMul: 1.0, dmgMul: 1.0, armorCut: 0, eliteShift: 0,
    crisisEvery: 5, crisisPower: 1.0, eliteRegen: 0,
    desc: '20 ХП · сбалансированная осада · бедствия каждые 5 волн',
  },
  hard: {
    key: 'hard', name: 'Ветеран', short: 'Сложный', color: '#ff8a3c',
    lives: 15, startGold: 260, hpMul: 1.32, bossHpMul: 1.28, speedMul: 1.08,
    budgetMul: 1.18, bountyMul: 0.92, dmgMul: 1.18, armorCut: 0.12, eliteShift: 1,
    crisisEvery: 5, crisisPower: 1.15, eliteRegen: 0,
    desc: '15 ХП · +32% ХП врагов · усилена броня · ранние элиты',
  },
  extreme: {
    key: 'extreme', name: 'Проклятие', short: 'Экстрим', color: '#e5553c',
    lives: 10, startGold: 230, hpMul: 1.72, bossHpMul: 1.65, speedMul: 1.16,
    budgetMul: 1.34, bountyMul: 0.85, dmgMul: 1.35, armorCut: 0.22, eliteShift: 2,
    crisisEvery: 4, crisisPower: 1.35, eliteRegen: 0.016,
    desc: '10 ХП · +72% ХП и +16% скорость · реген элит · бедствия чаще',
  },
};
const DIFF_LIST = ['easy', 'normal', 'hard', 'extreme'];
function getDiff(key) { return DIFFICULTIES[key || (typeof G !== 'undefined' && G.diff) || 'normal'] || DIFFICULTIES.normal; }

const FACTIONS = {
  ash: {
    key: 'ash',
    name: 'Орден Пепла',
    subtitle: 'Золотая Казна и Осадный Огонь',
    img: 'assets/art/faction_ash.png',
    colorHex: '#e8b04a',
    bannerCol: [0.76, 0.52, 0.16],
    accentCol: [1.0, 0.76, 0.34],
    fireRgb: [1.0, 0.60, 0.22],
    boltRgb: [1.2, 0.92, 0.35],
    crystalRgb: [1.05, 0.78, 0.26],
    passiveName: 'Дань Престола',
    passiveDesc: '+150 золота в конце каждой волны (переносится между землями).',
    waveGoldBonus: 150,
    dmgPerWave: 0,
    costPerWave: 0,
    upgradeDiscount: 0,
    speedPerWave: 0,
    guardHpMul: 1.15,
    towers: {
      archer: {
        name: 'Арбалетная башня', short: 'Арбалеты', icon: 'archer',
        cost: [70, 90, 140], range: [6.4, 7.0, 7.6], dmg: [10, 13, 17], rate: [.88, .80, .72], n: [1, 2, 3],
        air: true, ground: true, light: [85, 110, 145],
        special: 'pierce', // ignores 65% of enemy arrow armor
        desc: ['Болты пробивают броню врагов.', 'Бьёт по земле и воздуху.'],
      },
      bombard: {
        name: 'Осадная мортира', short: 'Мортира', icon: 'bombard',
        cost: [120, 135, 195], range: [7.5, 8.1, 8.7], minRange: 2.2, dmg: [34, 56, 92], splash: [1.65, 1.9, 2.2], rate: [2.85, 2.65, 2.45],
        air: false, ground: true, light: [55, 68, 86],
        special: 'burnZone', // leaves burning ground DoT
        desc: ['Оставляет горящую землю.', 'Только по наземным целям.'],
      },
      spire: {
        name: 'Обелиск Сокровищ', short: 'Обелиск', icon: 'spire',
        cost: [110, 125, 180], range: [5.8, 6.3, 6.8], dmg: [16, 24, 34], jumps: [3, 4, 5], rate: [2.25, 2.05, 1.85], slow: [.28, .34, .40], slowT: [1.2, 1.4, 1.6],
        air: true, ground: true, light: [22, 28, 36],
        special: 'goldMark', // marked enemies drop +45% bonus gold
        desc: ['Золотая цепь с меткой добычи.', 'Даёт доп. золото за убийства.'],
      },
      guard: {
        name: 'Гвардия Цитадели', short: 'Гвардия', icon: 'guard',
        cost: [80, 95, 150], range: [3.5, 3.8, 4.1], n: [2, 3, 3], hp: [78, 112, 165], dmg: [8, 11, 16], rate: [6.8, 5.8, 4.8],
        air: false, ground: true, light: [60, 76, 96],
        special: 'shieldWall', // takes 25% less melee damage
        desc: ['Тяжёлые рыцари со щитами.', 'Держат строй на дороге.'],
      },
    },
  },

  blood: {
    key: 'blood',
    name: 'Кровавый Завет',
    subtitle: 'Ярость Клинка и Цена Крови',
    img: 'assets/art/faction_blood.png',
    colorHex: '#e04a42',
    bannerCol: [0.58, 0.08, 0.12],
    accentCol: [1.0, 0.28, 0.24],
    fireRgb: [1.0, 0.22, 0.16],
    boltRgb: [1.45, 0.24, 0.30],
    crystalRgb: [1.15, 0.16, 0.22],
    passiveName: 'Клятва Крови',
    passiveDesc: '+12% к урону каждую волну, но +10% к стоимости построек и апгрейдов.',
    waveGoldBonus: 0,
    dmgPerWave: 0.12,
    costPerWave: 0.10,
    upgradeDiscount: 0,
    speedPerWave: 0,
    guardHpMul: 1.0,
    towers: {
      archer: {
        name: 'Багровая баллиста', short: 'Баллиста', icon: 'archer',
        cost: [75, 95, 145], range: [6.3, 6.9, 7.5], dmg: [10, 13, 17], rate: [.90, .82, .74], n: [1, 2, 3],
        air: true, ground: true, light: [82, 108, 140],
        special: 'bleed', // stacking bleed DoT
        desc: ['Вызывает кровотечение у целей.', 'Бьёт по земле и воздуху.'],
      },
      bombard: {
        name: 'Алтарь Пепла', short: 'Алтарь', icon: 'bombard',
        cost: [120, 135, 195], range: [7.2, 7.8, 8.4], minRange: 2.0, dmg: [38, 64, 102], splash: [1.75, 2.0, 2.3], rate: [2.95, 2.75, 2.5],
        air: false, ground: true, light: [54, 68, 88],
        special: 'bloodWave', // blast slows enemies heavily
        desc: ['Багровый взрыв замедляет орду.', 'Только по наземным целям.'],
      },
      spire: {
        name: 'Шпиль Скверны', short: 'Скверна', icon: 'spire',
        cost: [115, 125, 185], range: [5.6, 6.1, 6.6], dmg: [20, 30, 42], jumps: [3, 4, 6], rate: [2.35, 2.15, 1.95], slow: [.30, .36, .42], slowT: [1.3, 1.5, 1.7],
        air: true, ground: true, light: [20, 26, 34],
        special: 'sunder', // strips armor & increases damage taken
        desc: ['Багровые молнии ломают броню.', 'Эффективен против гигантов.'],
      },
      guard: {
        name: 'Кровавые паладины', short: 'Паладины', icon: 'guard',
        cost: [85, 95, 155], range: [3.5, 3.8, 4.1], n: [2, 3, 3], hp: [66, 94, 140], dmg: [9, 13, 19], rate: [6.8, 5.8, 4.8],
        air: false, ground: true, light: [58, 72, 92],
        special: 'lifesteal', // heals 35% of melee damage dealt
        desc: ['Воины с вампиризмом в бою.', 'Лечатся каждым ударом меча.'],
      },
    },
  },

  eclipse: {
    key: 'eclipse',
    name: 'Хранители Затмения',
    subtitle: 'Лунная Магия и Запретные Книги',
    img: 'assets/art/faction_eclipse.png',
    colorHex: '#56c78c',
    bannerCol: [0.14, 0.44, 0.30],
    accentCol: [0.42, 0.96, 0.68],
    fireRgb: [0.32, 0.92, 0.62],
    boltRgb: [0.46, 1.35, 0.92],
    crystalRgb: [0.32, 0.98, 0.72],
    passiveName: 'Запретные Фолианты',
    passiveDesc: '-20% к цене апгрейдов и +5% к скорости атаки за волну, но -25% ХП стражи.',
    waveGoldBonus: 0,
    dmgPerWave: 0,
    costPerWave: 0,
    upgradeDiscount: 0.20,
    speedPerWave: 0.05,
    guardHpMul: 0.75,
    towers: {
      archer: {
        name: 'Лунный шпиль', short: 'Луна', icon: 'archer',
        cost: [70, 90, 135], range: [6.6, 7.2, 7.9], dmg: [9, 12, 15], rate: [.78, .70, .62], n: [1, 2, 3],
        air: true, ground: true, light: [80, 105, 138],
        special: 'trueSight', // hits ethereal wraiths & ignores fading
        desc: ['Лунные стрелы бьют призраков.', 'Высокая дальность и темп.'],
      },
      bombard: {
        name: 'Курильница Чумы', short: 'Чума', icon: 'bombard',
        cost: [115, 130, 185], range: [7.3, 7.9, 8.5], minRange: 2.1, dmg: [26, 44, 72], splash: [1.8, 2.05, 2.35], rate: [2.75, 2.55, 2.35],
        air: false, ground: true, light: [48, 62, 78],
        special: 'poisonCloud', // persistent poison cloud DoT
        desc: ['Ядовитое облако травит врагов.', 'Долгий урон по площади.'],
      },
      spire: {
        name: 'Фонарь Бездны', short: 'Бездна', icon: 'spire',
        cost: [110, 120, 175], range: [5.8, 6.4, 7.0], dmg: [15, 22, 32], jumps: [4, 5, 7], rate: [2.15, 1.95, 1.75], slow: [.42, .48, .55], slowT: [1.6, 1.8, 2.0],
        air: true, ground: true, light: [20, 26, 34],
        special: 'curse', // cursed enemies take +30% damage from all sources
        desc: ['Проклятие +30% урона по целям.', 'Сильнейшее замедление.'],
      },
      guard: {
        name: 'Теневые клинки', short: 'Тени', icon: 'guard',
        cost: [75, 90, 140], range: [3.5, 3.8, 4.1], n: [2, 3, 3], hp: [52, 76, 112], dmg: [11, 16, 23], rate: [5.4, 4.6, 3.9],
        air: false, ground: true, light: [50, 64, 82],
        special: 'shadowCrit', // 35% chance for 2x crit strike
        desc: ['Быстрые и смертоносные тени.', 'Критические удары, мало ХП.'],
      },
    },
  },
};

const FACTION_LIST = ['ash', 'blood', 'eclipse'];

function getFaction(key) {
  return FACTIONS[key] || FACTIONS.ash;
}

function getPlayerState(slotIdx) {
  if (!G.players || !G.players.length) return null;
  const idx = slotIdx === undefined ? (G.mySlot || 0) : slotIdx;
  return G.players[idx] || G.players[0];
}

function getFactionForSlot(slotIdx) {
  const p = getPlayerState(slotIdx);
  return getFaction(p ? p.faction : (G.soloFaction || 'ash'));
}

function getTowerDefForSlot(kind, slotIdx) {
  const f = getFactionForSlot(slotIdx);
  return (f.towers && f.towers[kind]) || TOWER[kind];
}

function getFactionTotalWaves() {
  return Math.max(0, (G.totalWaves || 0));
}

function getFactionDmgMul(slotIdx) {
  const f = getFactionForSlot(slotIdx);
  const w = getFactionTotalWaves();
  return 1 + (f.dmgPerWave || 0) * w;
}

function getFactionRateMul(slotIdx) {
  const f = getFactionForSlot(slotIdx);
  const w = getFactionTotalWaves();
  let mul = 1 / (1 + (f.speedPerWave || 0) * w);
  if (typeof EV !== 'undefined' && EV.active && EV.active.key === 'rust') mul *= 1.33; // 25% slower attack speed
  return mul;
}

function getFactionRangeMul() {
  if (typeof EV !== 'undefined' && EV.active && EV.active.key === 'fog') return 0.75;
  return 1;
}

function getTowerCostForSlot(kind, nextLvl, slotIdx) {
  const f = getFactionForSlot(slotIdx);
  const def = getTowerDefForSlot(kind, slotIdx);
  let base = def.cost[nextLvl] || def.cost[0];
  const w = getFactionTotalWaves();
  if (f.costPerWave) base *= (1 + f.costPerWave * w);
  if (nextLvl > 0 && f.upgradeDiscount) base *= (1 - f.upgradeDiscount);
  if (typeof EV !== 'undefined' && EV.active && EV.active.key === 'tithe') base *= 1.5;
  return Math.round(base);
}
