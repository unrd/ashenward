
const CRISIS_EVENTS = [
  {
    key: 'famine',
    name: 'Голод',
    short: 'Недостаток провизии',
    desc: 'Около 30% башен каждого игрока замирают и не стреляют всю 5-ю волну.',
    img: 'assets/art/event_famine.png',
    color: '#c88c48',
  },
  {
    key: 'bloodmoon',
    name: 'Кровавая Луна',
    short: 'Багровое затмение',
    desc: 'Враги на 35% быстрее и наносят стражникам на 25% больше урона.',
    img: 'assets/art/event_bloodmoon.png',
    color: '#e0423c',
  },
  {
    key: 'fog',
    name: 'Пепельная Мгла',
    short: 'Слепящий туман',
    desc: 'Густая мгла накрывает земли: дальность всех башен снижена на 25%.',
    img: 'assets/art/event_fog.png',
    color: '#9aa8ba',
  },
  {
    key: 'rust',
    name: 'Проклятие Ржавчины',
    short: 'Коррозия оружия',
    desc: 'Сырость и порча сковывают механизмы: башни атакуют на 25% медленнее.',
    img: 'assets/art/event_rust.png',
    color: '#d4743c',
  },
  {
    key: 'tithe',
    name: 'Чумной Оброк',
    short: 'Тяжкая подать',
    desc: 'Постройка и улучшение башен во время этой волны дороже на 50%.',
    img: 'assets/art/event_tithe.png',
    color: '#7ab86c',
  },
];

const EV = {
  omen: null,
  active: null,
  seed: 1,
  pick(level, seed) {
    const idx = Math.abs((level * 3 + Math.floor(seed || 1)) % CRISIS_EVENTS.length);
    return CRISIS_EVENTS[idx];
  },
  prepareOmen(level, seed) {
    this.omen = this.pick(level, seed);
    this.active = null;
    UI.banner('Знамение: грядёт «' + this.omen.name + '»!', 3.8, false);
    if (typeof LOBBY !== 'undefined' && LOBBY.syncHud) LOBBY.syncHud();
  },
  activate(level, seed) {
    const ev = this.omen || this.pick(level, seed);
    this.active = ev;
    this.omen = null;
    for (const t of G.towers) t.starved = false;
    if (ev.key === 'famine') {
      // Deterministically disable ~30% of each player's towers
      const byOwner = new Map();
      for (const t of G.towers) {
        if (!t.alive) continue;
        const o = t.owner === undefined ? 0 : t.owner;
        if (!byOwner.has(o)) byOwner.set(o, []);
        byOwner.get(o).push(t);
      }
      const erng = makeRng((seed || 7) * 313 + (level + 1) * 97);
      const frac = Math.min(0.45, 0.30 * (getDiff().crisisPower || 1));
      for (const [, list] of byOwner) {
        if (!list.length) continue;
        const nOff = Math.max(1, Math.round(list.length * frac));
        const copy = list.slice();
        for (let i = 0; i < nOff && copy.length; i++) {
          const pickI = Math.floor(erng() * copy.length);
          const tw = copy.splice(pickI, 1)[0];
          tw.starved = true;
          fxSmoke(tw.x, tw.y + 2.2, tw.z, 0, 1.0, 0, 1.6, .6, 1.2, .22, .2, .2, .7, { drag: 1 });
        }
      }
    }
    this.applyAtmosphere();
    if (typeof LOBBY !== 'undefined' && LOBBY.syncHud) LOBBY.syncHud();
  },
  clear() {
    this.active = null;
    this.omen = null;
    for (const t of G.towers) t.starved = false;
    if (G.B) setBiomeLook(G.B, false);
    if (typeof LOBBY !== 'undefined' && LOBBY.syncHud) LOBBY.syncHud();
  },
  applyAtmosphere() {
    if (!G.B || !LOOK.to) return;
    const base = lookOf(G.B.bio);
    if (!this.active) { LOOK.to = base; return; }
    if (this.active.key === 'bloodmoon') {
      base.sky = [0.095, 0.014, 0.018];
      base.mc = [1.0, 0.34, 0.32];
      base.mi = [1.8];
      base.mAmb = [0.16, 0.03, 0.04];
      base.lift = [0.032, 0.008, 0.01];
    } else if (this.active.key === 'fog') {
      base.mist = [-0.1, 0.85, 1.45, 0.24];
      base.mAmb = [0.13, 0.14, 0.17];
    } else if (this.active.key === 'famine') {
      base.grade = [0.62, 0.86];
    } else if (this.active.key === 'rust') {
      base.lift = [0.025, 0.014, 0.008];
    } else if (this.active.key === 'tithe') {
      base.mAmb = [0.06, 0.11, 0.05];
    }
    LOOK.to = base;
  },
};
