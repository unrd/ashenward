
const LOBBY = (() => {
  let root = null, open = true, view = 'main', errMsg = '', hasStarted = false, pausedByMenu = false;
  const profile = {
    name: 'Дозорный',
    avatar: 'avatar_1',
    faction: 'ash',
    biome: 0,
    roomName: '',
    isPrivate: false,
    password: '',
  };
  try {
    const saved = JSON.parse(localStorage.getItem('cinderwatch.profile') || '{}');
    if (saved.name) profile.name = saved.name;
    if (saved.avatar) profile.avatar = saved.avatar;
    if (saved.faction) profile.faction = saved.faction;
  } catch (e) {}
  function saveProfile() {
    try { localStorage.setItem('cinderwatch.profile', JSON.stringify({ name: profile.name, avatar: profile.avatar, faction: profile.faction })); } catch (e) {}
  }

  function esc(s) { return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  // 1-to-1 exact Cinderwatch plate() 9-slice pixel frame generator (matches src/72-ui.js plate() bit-for-bit)
  const plateCache = {};
  function plateImg(bd, bg, hi, s = 2) {
    const key = [bd || '', bg || '', hi || '', s].join('|');
    if (plateCache[key]) return plateCache[key];
    const cv = document.createElement('canvas');
    cv.width = 7 * s; cv.height = 7 * s;
    const c = cv.getContext('2d');
    c.fillStyle = bd || '#5d4c35';
    c.fillRect(s, 0, 5 * s, 7 * s);
    c.fillRect(0, s, 7 * s, 5 * s);
    c.fillStyle = bg || 'rgba(9,11,17,0.86)';
    c.fillRect(2 * s, s, 3 * s, 5 * s);
    c.fillRect(s, 2 * s, 5 * s, 3 * s);
    if (hi) { c.fillStyle = hi; c.fillRect(2 * s, s, 3 * s, s); }
    return (plateCache[key] = cv.toDataURL());
  }

  // Exact integer-scaled native PX bitmap icon & text helpers (zero browser ClearType blur)
  function ic(name, sc = 2) {
    if (typeof PX === 'undefined' || !PX.iconUrl) return '';
    const u = PX.iconUrl(name);
    if (!u) return '';
    const [w, h] = PX.iconSize(name);
    return `<img class="cw-pxi" src="${u}" width="${w * sc}" height="${h * sc}" alt="">`;
  }
  function pxt(str, col = '#efe4cd', sc = 2, sh = '#0b0d14') {
    if (typeof PX === 'undefined' || !PX.textUrl) return esc(str);
    const r = PX.textUrl(str, col, sh);
    return `<img class="cw-pxt" src="${r.url}" width="${r.w * sc}" height="${r.h * sc}" alt="${esc(str)}">`;
  }
  function pxWrap(str, maxW, col = '#a79e8a', sc = 2, sh = '') {
    if (typeof PX === 'undefined' || !PX.textUrl) return esc(str);
    const words = String(str || '').split(' '), lines = [];
    let cur = '';
    for (const w of words) {
      const nxt = cur ? cur + ' ' + w : w;
      if (cur && PX.measure(nxt) * sc > maxW) { lines.push(cur); cur = w; }
      else cur = nxt;
    }
    if (cur) lines.push(cur);
    return lines.map(l => `<div class="cw-pxl">${pxt(l, col, sc, sh)}</div>`).join('');
  }

  function injectStyles() {
    if (document.getElementById('cw-df-style')) return;
    const plPanel = plateImg('#5d4c35', 'rgba(9,11,17,0.92)');
    const plBox   = plateImg('#453827', 'rgba(9,11,17,0.82)');
    const plBadge = plateImg('#5d4c35', 'rgba(16,18,27,0.94)');
    const plBtn   = plateImg('#5d4c35', 'rgba(16,18,27,0.96)');
    const plBtnHi = plateImg('#e8b04a', 'rgba(24,27,38,0.96)', 'rgba(232,176,74,0.18)');
    const plPri   = plateImg('#b88332', 'rgba(26,21,17,0.96)', 'rgba(232,176,74,0.18)');
    const plPriHi = plateImg('#e8b04a', 'rgba(38,29,20,0.98)', 'rgba(255,215,128,0.26)');
    const plRed   = plateImg('#8f3528', 'rgba(22,12,13,0.96)');
    const plRedHi = plateImg('#e5553c', 'rgba(34,15,16,0.98)', 'rgba(229,85,60,0.2)');
    const plInp   = plateImg('#5d4c35', 'rgba(9,11,17,0.95)');
    const plInpF  = plateImg('#e8b04a', 'rgba(14,17,26,0.98)');
    const plAv    = plateImg('#453827', 'rgba(9,11,17,0.95)');
    const plAvHi  = plateImg('#e8b04a', 'rgba(24,27,38,0.96)');
    const plCard  = plateImg('#5d4c35', 'rgba(14,16,24,0.94)');
    const plCardH = plateImg('#8a6a3a', 'rgba(22,25,36,0.96)');
    const plCardS = plateImg('#e8b04a', 'rgba(24,27,38,0.96)', 'rgba(232,176,74,0.18)');

    const st = document.createElement('style');
    st.id = 'cw-df-style';
    st.textContent = `
      .cw-ov{
        position:fixed;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;
        background:radial-gradient(ellipse at center,rgba(4,6,11,0.44) 0%,rgba(2,3,8,0.82) 100%);
        pointer-events:auto;overflow:auto;padding:14px;image-rendering:pixelated;
        transition:opacity 0.65s ease;
      }
      .cw-ov.hidden{display:none!important}
      .cw-ov.splashing{opacity:0;pointer-events:none}

      /* Cinematic Dark Fantasy startup splash screen */
      .cw-splash{
        position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;
        background:radial-gradient(ellipse at center,rgba(18,14,18,0.97) 0%,rgba(5,6,11,0.99) 58%,#020308 100%);
        cursor:pointer;user-select:none;opacity:1;
        transition:opacity 0.9s cubic-bezier(0.4,0,0.2,1);
      }
      .cw-splash.out{opacity:0;pointer-events:none}
      .cw-sp-crest{opacity:0;transform:translateY(8px);animation:cwSpFadeUp 1.0s cubic-bezier(0.22,1,0.36,1) 0.15s forwards;filter:drop-shadow(0 0 18px rgba(255,138,60,0.48))}
      .cw-sp-title{margin-top:16px;opacity:0;transform:translateY(10px);animation:cwSpFadeUp 1.15s cubic-bezier(0.22,1,0.36,1) 0.38s forwards;filter:drop-shadow(0 0 22px rgba(232,176,74,0.28))}
      .cw-sp-rule{width:260px;height:2px;margin:16px 0 14px 0;background:linear-gradient(90deg,transparent 0%,#5d4c35 18%,#e8b04a 50%,#5d4c35 82%,transparent 100%);opacity:0;transform:scaleX(0.35);animation:cwSpRule 0.95s cubic-bezier(0.22,1,0.36,1) 0.72s forwards}
      .cw-sp-by{opacity:0;transform:translateY(6px);animation:cwSpFadeUp 1.0s cubic-bezier(0.22,1,0.36,1) 1.05s forwards;letter-spacing:2px}
      @keyframes cwSpFadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
      @keyframes cwSpRule{from{opacity:0;transform:scaleX(0.3)}to{opacity:0.9;transform:scaleX(1)}}
      .cw-ov *{box-sizing:border-box}
      .cw-pxt,.cw-pxi{display:inline-block;vertical-align:middle;image-rendering:pixelated;flex-shrink:0;pointer-events:none}
      .cw-pxl{line-height:0;margin-top:3px}
      .cw-pxl:first-child{margin-top:0}

      /* 1-to-1 pixel-identical Cinderwatch plate() 9-slice frames */
      .cw-pl{
        border:4px solid transparent;border-image-slice:4 fill;border-image-width:4px;border-image-repeat:stretch;
        background:transparent;
      }
      .cw-panel{
        width:min(912px,100%);max-height:94vh;display:flex;flex-direction:column;
        border-image-source:url(${plPanel});padding:10px 14px;
      }
      .cw-panel-in{overflow-y:auto;overflow-x:hidden;padding-right:2px}
      .cw-panel-in::-webkit-scrollbar,.cw-room-list::-webkit-scrollbar{width:6px}
      .cw-panel-in::-webkit-scrollbar-track,.cw-room-list::-webkit-scrollbar-track{background:#090b11}
      .cw-panel-in::-webkit-scrollbar-thumb,.cw-room-list::-webkit-scrollbar-thumb{background:#5d4c35}

      .cw-head{display:flex;align-items:center;justify-content:space-between;gap:10px;border-bottom:2px solid #3a3023;padding-bottom:10px;margin-bottom:12px;flex-wrap:wrap}
      .cw-title-row{display:flex;align-items:center;gap:10px}
      .cw-sub-row{margin-top:4px;line-height:0}

      .cw-badge{
        display:inline-flex;align-items:center;gap:8px;padding:4px 8px;
        border-image-source:url(${plBadge});
      }
      .cw-dot{width:6px;height:6px;background:#777;display:inline-block;flex-shrink:0}
      .cw-dot.on{background:#9fd08a}
      .cw-dot.loc{background:#e8b04a}

      .cw-grid2{display:grid;grid-template-columns:346px 1fr;gap:12px;align-items:start}
      @media(max-width:760px){.cw-grid2{grid-template-columns:1fr}}

      .cw-box{border-image-source:url(${plBox});padding:10px 12px}
      .cw-box-h{display:flex;align-items:center;gap:8px;border-bottom:2px solid #2e261d;padding-bottom:6px;margin-bottom:10px}

      .cw-btn{
        cursor:pointer;padding:6px 12px;display:inline-flex;align-items:center;justify-content:center;gap:8px;
        border-image-source:url(${plBtn});user-select:none;outline:none;line-height:0;
      }
      .cw-btn:hover{border-image-source:url(${plBtnHi})}
      .cw-btn:active{transform:translateY(2px)}
      .cw-btn.pri{border-image-source:url(${plPri})}
      .cw-btn.pri:hover{border-image-source:url(${plPriHi})}
      .cw-btn.red{border-image-source:url(${plRed})}
      .cw-btn.red:hover{border-image-source:url(${plRedHi})}
      .cw-btn.sm{padding:4px 8px}
      .cw-btn.blk{width:100%;justify-content:flex-start}

      .cw-inp{
        width:100%;padding:5px 8px;outline:none;color:#efe4cd;
        border-image-source:url(${plInp});
        font-family:'CinderwatchPX',ui-monospace,monospace;font-size:16px;line-height:1.15;
      }
      .cw-inp:focus{border-image-source:url(${plInpF})}

      .cw-avatars{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;margin-top:6px}
      .cw-av{cursor:pointer;padding:0;border-image-source:url(${plAv});line-height:0}
      .cw-av:hover{border-image-source:url(${plCardH})}
      .cw-av.sel{border-image-source:url(${plAvHi})}
      .cw-av img{width:100%;aspect-ratio:1;display:block;image-rendering:pixelated;object-fit:cover}

      .cw-factions{display:flex;flex-direction:column;gap:8px}
      .cw-fac{
        cursor:pointer;padding:6px 8px;display:flex;align-items:center;gap:10px;
        border-image-source:url(${plCard});
      }
      .cw-fac:hover{border-image-source:url(${plCardH})}
      .cw-fac.sel{border-image-source:url(${plCardS})}
      .cw-fac img.fa{width:76px;height:76px;display:block;image-rendering:pixelated;object-fit:cover;flex-shrink:0;outline:2px solid #0b0d14}
      .cw-fac-info{display:flex;flex-direction:column;gap:4px;min-width:0}

      .cw-biomes{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
      @media(max-width:680px){.cw-biomes{grid-template-columns:repeat(2,1fr)}}
      .cw-bio{cursor:pointer;padding:3px;text-align:center;border-image-source:url(${plAv})}
      .cw-bio:hover{border-image-source:url(${plCardH})}
      .cw-bio.sel{border-image-source:url(${plCardS})}
      .cw-bio img.bi{width:100%;aspect-ratio:16/9;display:block;image-rendering:pixelated;object-fit:cover}
      .cw-bio-lbl{margin-top:4px;line-height:0;overflow:hidden}

      .cw-slots{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
      @media(max-width:680px){.cw-slots{grid-template-columns:1fr}}
      .cw-slot{padding:6px 8px;display:flex;gap:10px;align-items:center}
      .cw-slot.closed{opacity:.64}
      .cw-slot img.av{width:52px;height:52px;image-rendering:pixelated;outline:2px solid #0b0d14;flex-shrink:0;object-fit:cover}

      .cw-room-list{display:flex;flex-direction:column;gap:6px;max-height:220px;overflow:auto;padding-right:2px}
      .cw-room-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-image-source:url(${plCard})}
      .cw-room-row img.av{width:36px;height:36px;image-rendering:pixelated;outline:2px solid #0b0d14;flex-shrink:0}

      .cw-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      .cw-lbl{line-height:0;margin-bottom:4px}
      .cw-chk{accent-color:#e8b04a;width:14px;height:14px;cursor:pointer;margin:0}
    `;
    document.head.appendChild(st);
  }

  function render() {
    if (!root) return;
    root.classList.toggle('hidden', !open);
    if (!open) return;

    const netDot = NET.connected
      ? `<span class="cw-dot on"></span>${pxt('Онлайн', '#9fd08a', 2)}`
      : `<span class="cw-dot loc"></span>${pxt('Локально', '#e8b04a', 2)}`;
    const musLbl = AU.musicMuted ? 'Музыка: Выкл' : 'Музыка: Вкл';
    const gfxLbl = R.hd ? 'HD' : 'Пиксель';

    let body = '';
    if (view === 'main') {
      const avHtml = AVATARS.map(a => `<div class="cw-pl cw-av ${profile.avatar === a.id ? 'sel' : ''}" data-av="${a.id}" title="${esc(a.name)}"><img src="${a.img}" alt=""></div>`).join('');
      const facHtml = FACTION_LIST.map(fk => {
        const f = FACTIONS[fk], sel = profile.faction === fk;
        return `<div class="cw-pl cw-fac ${sel ? 'sel' : ''}" data-fac="${fk}">
          <img class="fa" src="${f.img}" alt="">
          <div class="cw-fac-info">
            <div style="line-height:0">${pxt(f.name, sel ? '#ffe2a0' : f.colorHex, 2)}</div>
            <div style="line-height:0">${pxt(f.passiveName, '#efe4cd', 2)}</div>
            <div>${pxWrap(f.passiveDesc, 390, '#a79e8a', 2, '')}</div>
          </div>
        </div>`;
      }).join('');

      body = `
        <div class="cw-grid2">
          <div class="cw-pl cw-box">
            <div class="cw-box-h">${ic('helm', 2)}${pxt('Командир', '#e8b04a', 2)}</div>
            <div class="cw-lbl">${pxt('Имя в лобби', '#a79e8a', 2, '')}</div>
            <input id="cw-nick" class="cw-pl cw-inp" maxlength="16" value="${esc(profile.name)}" placeholder="Ваше имя">
            <div class="cw-lbl" style="margin-top:10px">${pxt('Безликий облик', '#a79e8a', 2, '')}</div>
            <div class="cw-avatars">${avHtml}</div>
            <div style="margin-top:12px;display:flex;flex-direction:column;gap:6px">
              <button class="cw-pl cw-btn pri blk" id="cw-go-mp">${ic('banner', 2)}${pxt('Кооп / Сеть (1–4)', '#ffe2a0', 2)}</button>
              <button class="cw-pl cw-btn blk" id="cw-go-bot">${ic('guard', 2)}${pxt('Быстрый Кооп с ботами', '#efe4cd', 2)}</button>
              <button class="cw-pl cw-btn blk" id="cw-go-solo">${ic('flame', 2)}${pxt('Классический Соло', '#efe4cd', 2)}</button>
            </div>
          </div>
          <div class="cw-pl cw-box">
            <div class="cw-box-h">${ic('star', 2)}${pxt('Выбор фракции', '#e8b04a', 2)}</div>
            <div class="cw-factions">${facHtml}</div>
          </div>
        </div>
      `;
    } else if (view === 'browser') {
      const list = NET.listLobbies();
      const rows = list.length ? list.map(r => `
        <div class="cw-pl cw-room-row">
          <div class="cw-row">
            <img class="av" src="assets/art/${esc(r.hostAvatar || 'avatar_1')}.png" alt="">
            <div style="display:flex;flex-direction:column;gap:4px">
              <div class="cw-row" style="gap:6px">${r.isPrivate ? ic('lock', 2) : ic('banner', 2)}${pxt(r.name + ' [' + r.code + ']', '#e8b04a', 2)}</div>
              <div style="line-height:0">${pxt(r.hostName + ' · ' + (BIOMES[r.biome] || BIOMES[0]).name + ' · ' + r.active + '/4', '#a79e8a', 2, '')}</div>
            </div>
          </div>
          <button class="cw-pl cw-btn sm pri" data-join="${esc(r.code)}" data-priv="${r.hasPass ? '1' : '0'}">${pxt('Войти', '#ffe2a0', 2)}</button>
        </div>
      `).join('') : `<div style="padding:16px;text-align:center">${pxWrap('Открытых комнат пока нет — создайте свою!', 340, '#a79e8a', 2, '')}</div>`;

      body = `
        <div class="cw-grid2">
          <div class="cw-pl cw-box">
            <div class="cw-box-h">${ic('banner', 2)}${pxt('Открытые комнаты', '#e8b04a', 2)}</div>
            <div class="cw-room-list">${rows}</div>
            <div style="margin-top:10px;border-top:2px solid #2e261d;padding-top:10px">
              <div class="cw-lbl">${pxt('Войти по коду', '#a79e8a', 2, '')}</div>
              <div class="cw-row">
                <input id="cw-jcode" class="cw-pl cw-inp" style="width:92px;text-transform:uppercase" maxlength="6" placeholder="КОД">
                <input id="cw-jpass" class="cw-pl cw-inp" style="width:112px" placeholder="Пароль">
                <button class="cw-pl cw-btn sm pri" id="cw-join-code">${pxt('Войти', '#ffe2a0', 2)}</button>
              </div>
              ${errMsg ? `<div style="margin-top:6px;line-height:0">${pxt(errMsg, '#e5553c', 2)}</div>` : ''}
            </div>
          </div>
          <div class="cw-pl cw-box">
            <div class="cw-box-h">${ic('flame', 2)}${pxt('Создать комнату', '#e8b04a', 2)}</div>
            <div class="cw-lbl">${pxt('Название комнаты', '#a79e8a', 2, '')}</div>
            <input id="cw-rname" class="cw-pl cw-inp" maxlength="24" value="${esc(profile.roomName || ('Осада ' + profile.name))}">
            <div class="cw-row" style="margin-top:10px">
              <label style="cursor:pointer;display:flex;align-items:center;gap:8px">
                <input type="checkbox" class="cw-chk" id="cw-rpriv" ${profile.isPrivate ? 'checked' : ''}>
                ${pxt('Закрытая комната (код/пароль)', '#efe4cd', 2)}
              </label>
            </div>
            <div style="margin-top:8px">
              <input id="cw-rpass" class="cw-pl cw-inp" maxlength="16" value="${esc(profile.password)}" placeholder="Пароль (необязательно)">
            </div>
            <div class="cw-row" style="margin-top:12px">
              <button class="cw-pl cw-btn pri" id="cw-create-room">${ic('banner', 2)}${pxt('Создать лобби', '#ffe2a0', 2)}</button>
              <button class="cw-pl cw-btn" id="cw-back-main">${pxt('← Назад', '#efe4cd', 2)}</button>
            </div>
          </div>
        </div>
      `;
    } else if (view === 'room' && NET.room) {
      const rm = NET.room;
      const myIdx = NET.mySlotIndex();
      const slotsHtml = rm.slots.map((s, i) => {
        const col = SLOT_COLORS[i], fac = getFaction(s.faction), closed = s.type === 'closed';
        const plUrl = plateImg(closed ? '#3a342c' : col.hex, 'rgba(14,16,24,0.94)', !closed && i === myIdx ? 'rgba(232,176,74,0.18)' : null);
        const ctrl = rm.isHost && i > 0 ? `
          <div class="cw-row" style="margin-top:6px;gap:4px">
            <button class="cw-pl cw-btn sm ${s.type === 'bot' ? 'pri' : ''}" data-slottype="${i}:bot">${pxt('Бот', s.type === 'bot' ? '#ffe2a0' : '#efe4cd', 2)}</button>
            <button class="cw-pl cw-btn sm ${closed ? 'pri' : ''}" data-slottype="${i}:closed">${pxt('Туман', closed ? '#ffe2a0' : '#efe4cd', 2)}</button>
            ${s.type === 'bot' ? `<button class="cw-pl cw-btn sm" data-slotfac="${i}">${pxt(fac.name.split(' ')[0], fac.colorHex, 2)}</button>` : ''}
          </div>` : '';
        return `<div class="cw-pl cw-slot ${closed ? 'closed' : ''}" style="border-image-source:url(${plUrl})">
          <img class="av" src="assets/art/${esc(s.avatar || 'avatar_1')}.png" alt="">
          <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px">
            <div style="line-height:0">${pxt((i + 1) + ': ' + s.name + (s.type === 'bot' ? ' [Б]' : ''), closed ? '#7d7569' : col.hex, 2)}</div>
            <div style="line-height:0">${pxt(closed ? 'Туман войны' : (fac.name + (s.ready ? ' · Готов' : '')), '#a79e8a', 2, '')}</div>
            ${ctrl}
          </div>
        </div>`;
      }).join('');

      const bioHtml = BIOMES.map((b, i) => `
        <div class="cw-pl cw-bio ${rm.biome === i ? 'sel' : ''}" data-bio="${i}">
          <img class="bi" src="assets/art/biome_${b.key}.png" alt="">
          <div class="cw-bio-lbl">${pxt(b.name.split(' ')[0], rm.biome === i ? '#ffe2a0' : '#efe4cd', 2, '')}</div>
        </div>
      `).join('');

      const facPick = FACTION_LIST.map(fk => {
        const f = FACTIONS[fk], mine = rm.slots[myIdx] && rm.slots[myIdx].faction === fk;
        return `<button class="cw-pl cw-btn sm ${mine ? 'pri' : ''}" data-myfac="${fk}">${pxt(f.name.split(' ')[0], mine ? '#ffe2a0' : f.colorHex, 2)}</button>`;
      }).join('');

      body = `
        <div class="cw-pl cw-box" style="margin-bottom:10px">
          <div class="cw-row" style="justify-content:space-between">
            <div style="display:flex;flex-direction:column;gap:4px">
              <div class="cw-row" style="gap:6px">${rm.isPrivate ? ic('lock', 2) : ic('banner', 2)}${pxt(rm.name + ' · Код: ' + rm.code, '#e8b04a', 2)}</div>
              <div style="line-height:0">${pxt('Общая Цитадель · Туман на пустых ветках · Бедствие каждые 5 волн', '#a79e8a', 2, '')}</div>
            </div>
            <div class="cw-row">
              <button class="cw-pl cw-btn sm" id="cw-copy-link">${ic('hand', 2)}${pxt('Ссылка', '#efe4cd', 2)}</button>
              <button class="cw-pl cw-btn sm red" id="cw-leave-room">${pxt('Выйти', '#ffb4a4', 2)}</button>
            </div>
          </div>
        </div>
        <div class="cw-slots" style="margin-bottom:10px">${slotsHtml}</div>
        <div class="cw-pl cw-box" style="margin-bottom:10px">
          <div class="cw-box-h">${ic('flame', 2)}${pxt('Земля осады', '#e8b04a', 2)}</div>
          <div class="cw-biomes">${bioHtml}</div>
        </div>
        <div class="cw-row" style="justify-content:space-between">
          <div class="cw-row">
            ${pxt('Фракция:', '#a79e8a', 2, '')}
            ${facPick}
          </div>
          <div class="cw-row">
            ${rm.isHost
              ? `<button class="cw-pl cw-btn pri" id="cw-start-match">${ic('banner', 2)}${pxt('Начать осаду', '#ffe2a0', 2)}</button>`
              : `<button class="cw-pl cw-btn pri" id="cw-toggle-ready">${pxt(rm.slots[myIdx] && rm.slots[myIdx].ready ? 'Готов (отменить)' : 'Готов к бою', '#ffe2a0', 2)}</button>`}
          </div>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="cw-pl cw-panel">
        <div class="cw-panel-in">
          <div class="cw-head">
            <div>
              <div class="cw-title-row">${ic('flame', 3)}${pxt('ASHENWARD · ТЁМНЫЙ РУБЕЖ', '#ffd9a8', 3)}</div>
              <div class="cw-sub-row">${pxt('Кооперативная защита цитадели · 1–4 игрока · by unrd', '#a79e8a', 2, '')}</div>
            </div>
            <div class="cw-row">
              <span class="cw-pl cw-badge">${netDot}</span>
              <button class="cw-pl cw-btn sm ${R.hd ? 'pri' : ''}" id="cw-gfx-btn" title="Переключить режим графики (HD / Пиксель)">${pxt(gfxLbl, R.hd ? '#ffe2a0' : '#efe4cd', 2)}</button>
              <button class="cw-pl cw-btn sm" id="cw-mus-btn">${ic('music', 2)}${pxt(musLbl, '#efe4cd', 2)}</button>
              ${hasStarted ? `<button class="cw-pl cw-btn sm red" id="cw-close-menu" title="Вернуться в игру (Esc)">${pxt('X', '#ffd2c8', 2)}</button>` : ''}
            </div>
          </div>
          ${body}
        </div>
      </div>
    `;
    bindEvents();
  }

  function bindEvents() {
    const q = id => root.querySelector('#' + id);
    const nick = q('cw-nick');
    if (nick) nick.oninput = () => { profile.name = nick.value.trim() || 'Дозорный'; saveProfile(); };
    root.querySelectorAll('[data-av]').forEach(el => el.onclick = () => {
      AU.unlock(); AU.setMusicMode('menu');
      profile.avatar = el.dataset.av; saveProfile(); render();
    });
    root.querySelectorAll('[data-fac]').forEach(el => el.onclick = () => {
      AU.unlock(); AU.setMusicMode('menu');
      profile.faction = el.dataset.fac; saveProfile(); render();
    });
    const gBtn = q('cw-gfx-btn');
    if (gBtn) gBtn.onclick = () => { setGraphicsMode(!R.hd); render(); };
    const mBtn = q('cw-mus-btn');
    if (mBtn) mBtn.onclick = () => { AU.unlock(); AU.setMusicMuted(!AU.musicMuted); AU.setMusicMode(open ? 'menu' : 'battle'); render(); };
    const clBtn = q('cw-close-menu');
    if (clBtn) clBtn.onclick = () => closeToGame();

    const goMp = q('cw-go-mp');
    if (goMp) goMp.onclick = () => { AU.unlock(); AU.setMusicMode('menu'); errMsg = ''; view = 'browser'; render(); };
    const goBot = q('cw-go-bot');
    if (goBot) goBot.onclick = () => {
      AU.unlock();
      NET.createRoom({ playerName: profile.name, avatar: profile.avatar, faction: profile.faction, roomName: 'Кооп ' + profile.name, biome: profile.biome, isPrivate: true, fillBots: true, botCount: 3 });
      view = 'room'; render();
    };
    const goSolo = q('cw-go-solo');
    if (goSolo) goSolo.onclick = () => {
      AU.unlock();
      hasStarted = true;
      pausedByMenu = false;
      open = false;
      startGameMode({ mode: 'solo', faction: profile.faction, avatar: profile.avatar, name: profile.name, biome: profile.biome });
      render();
    };

    const backM = q('cw-back-main');
    if (backM) backM.onclick = () => { view = 'main'; render(); };
    const crBtn = q('cw-create-room');
    if (crBtn) crBtn.onclick = () => {
      AU.unlock();
      profile.roomName = (q('cw-rname') && q('cw-rname').value.trim()) || ('Осада ' + profile.name);
      profile.isPrivate = !!(q('cw-rpriv') && q('cw-rpriv').checked);
      profile.password = (q('cw-rpass') && q('cw-rpass').value.trim()) || '';
      NET.createRoom({ playerName: profile.name, avatar: profile.avatar, faction: profile.faction, roomName: profile.roomName, isPrivate: profile.isPrivate, password: profile.password, biome: profile.biome, fillBots: false });
      view = 'room'; render();
    };
    const jcBtn = q('cw-join-code');
    if (jcBtn) jcBtn.onclick = () => {
      const code = q('cw-jcode') ? q('cw-jcode').value.trim() : '';
      const pass = q('cw-jpass') ? q('cw-jpass').value.trim() : '';
      if (!code) { errMsg = 'Введите код комнаты'; render(); return; }
      errMsg = '';
      NET.joinRoom(code, { playerName: profile.name, avatar: profile.avatar, faction: profile.faction, password: pass });
      view = 'room'; render();
    };
    root.querySelectorAll('[data-join]').forEach(el => el.onclick = () => {
      let pass = '';
      if (el.dataset.priv === '1') pass = window.prompt('Введите пароль закрытой комнаты:', '') || '';
      errMsg = '';
      NET.joinRoom(el.dataset.join, { playerName: profile.name, avatar: profile.avatar, faction: profile.faction, password: pass });
      view = 'room'; render();
    });

    const lvBtn = q('cw-leave-room');
    if (lvBtn) lvBtn.onclick = () => { NET.leaveRoom(); view = 'browser'; render(); };
    const cpBtn = q('cw-copy-link');
    if (cpBtn) cpBtn.onclick = () => {
      const u = location.origin + location.pathname + '?room=' + NET.room.code;
      try { navigator.clipboard.writeText(u); cpBtn.innerHTML = pxt('Скопировано!', '#9fd08a', 2); } catch (e) { window.prompt('Скопируйте ссылку для друзей:', u); }
    };
    root.querySelectorAll('[data-slottype]').forEach(el => el.onclick = () => {
      const [i, t] = el.dataset.slottype.split(':');
      NET.hostSetSlot(+i, t);
    });
    root.querySelectorAll('[data-slotfac]').forEach(el => el.onclick = () => {
      const i = +el.dataset.slotfac, cur = NET.room.slots[i].faction;
      const nxt = FACTION_LIST[(FACTION_LIST.indexOf(cur) + 1) % FACTION_LIST.length];
      NET.hostSetSlot(i, undefined, nxt);
    });
    root.querySelectorAll('[data-bio]').forEach(el => el.onclick = () => {
      if (NET.room && NET.room.isHost) NET.hostSetRoom({ biome: +el.dataset.bio });
    });
    root.querySelectorAll('[data-myfac]').forEach(el => el.onclick = () => {
      profile.faction = el.dataset.myfac; saveProfile();
      NET.updateMyProfile({ faction: profile.faction });
    });
    const stBtn = q('cw-start-match');
    if (stBtn) stBtn.onclick = () => { NET.startRoomMatch(); };
    const rdBtn = q('cw-toggle-ready');
    if (rdBtn) rdBtn.onclick = () => {
      const me = NET.room.slots[NET.mySlotIndex()];
      NET.updateMyProfile({ ready: !(me && me.ready) });
    };
  }

  // All in-game HUD elements (Team Strip, Crisis Event pill, Menu button, Defeat screen)
  // are rendered natively on the #hud canvas in 72-ui.js using plate() & PX.text().
  function syncHud() {}

  function showSplash() {
    const sp = document.createElement('div');
    sp.id = 'cw-splash';
    sp.className = 'cw-splash';
    sp.innerHTML = `
      <div class="cw-sp-crest">${ic('flame', 5)}</div>
      <div class="cw-sp-title">${pxt('ASHENWARD', '#ffd9a8', 6)}</div>
      <div class="cw-sp-rule"></div>
      <div class="cw-sp-by">${pxt('by unrd', '#a79e8a', 3)}</div>
    `;
    if (root) root.classList.add('splashing');
    document.body.appendChild(sp);

    let done = false;
    function dismiss(fast) {
      if (done) return;
      done = true;
      window.removeEventListener('keydown', onKey);
      if (fast) sp.style.transitionDuration = '0.45s';
      sp.classList.add('out');
      if (root) root.classList.remove('splashing');
      setTimeout(() => { if (sp.parentNode) sp.parentNode.removeChild(sp); }, fast ? 500 : 950);
    }
    const onKey = () => { AU.unlock(); AU.setMusicMode('menu'); dismiss(true); };
    sp.onclick = () => { AU.unlock(); AU.setMusicMode('menu'); dismiss(true); };
    window.addEventListener('keydown', onKey);
    setTimeout(() => dismiss(false), 2900);
  }

  function closeToGame() {
    if (!hasStarted || !open) return;
    open = false;
    if (pausedByMenu) { G.paused = false; pausedByMenu = false; }
    AU.setMusicMode('battle');
    render();
  }

  function init() {
    injectStyles();
    root = document.createElement('div');
    root.className = 'cw-ov';
    root.addEventListener('click', e => { if (e.target === root && open && hasStarted) closeToGame(); });
    document.body.appendChild(root);

    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && open && hasStarted && !document.getElementById('cw-splash')) {
        e.preventDefault();
        closeToGame();
      }
    });

    NET.on('status', () => { if (open) render(); });
    NET.on('lobbies', () => { if (open && view === 'browser') render(); });
    NET.on('room', r => {
      if (r && r.error) { errMsg = r.error; view = 'browser'; }
      if (open) render();
    });
    NET.on('start', rm => {
      hasStarted = true;
      pausedByMenu = false;
      open = false;
      startGameMode({ mode: 'coop', room: rm, mySlot: NET.mySlotIndex() });
      render();
    });
    NET.on('action', d => {
      if (!d || !G.B) return;
      if (d.act === 'build' && G.B.pads[d.pad]) buildTower(G.B.pads[d.pad], d.kind, true, d.slot, true);
      else if (d.act === 'up' && G.B.pads[d.pad] && G.B.pads[d.pad].tower) upgradeTower(G.B.pads[d.pad].tower, true, d.slot, true);
      else if (d.act === 'sell' && G.B.pads[d.pad] && G.B.pads[d.pad].tower) sellTower(G.B.pads[d.pad].tower, d.slot, true);
      else if (d.act === 'wave') callWaveEarly(true);
    });

    NET.connect();

    const qp = new URLSearchParams(location.search);
    const inv = qp.get('room');
    if (inv) {
      NET.joinRoom(inv, { playerName: profile.name, avatar: profile.avatar, faction: profile.faction });
      view = 'room';
    }
    if (HASH.nolobby) { open = false; hasStarted = true; }
    render();
    if (!HASH.nolobby && !qp.get('nosplash')) showSplash();
  }

  return {
    init, render, syncHud,
    get isOpen() { return open; },
    show() {
      if (hasStarted && G.mode === 'solo' && !G.paused) { G.paused = true; pausedByMenu = true; }
      open = true;
      AU.setMusicMode('menu');
      render();
    },
    hide() { closeToGame(); },
  };
})();
