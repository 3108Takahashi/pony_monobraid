// High-Density Fine 16-bit/32-bit Gothic Pixel Art Renderer (480x768 native pixel grid, S=2 per world unit)
// Palette: v5 Horror Tone (abyssal charcoal, cold slate, bone-parchment, dried-blood crimson, tarnished antique gold)
window.Sprites = (() => {
  const S = 2; // 2 canvas pixels per 1 logical world unit

  // Load Hand-Painted Option 2 Transparent PNG Sprites
  const IMG = {};
  const assetList = [
    ['sister_idle', 'assets/sister_idle.png'],
    ['sister_walk1', 'assets/sister_walk1.png'],
    ['sister_walk2', 'assets/sister_walk2.png'],
    ['sister_back', 'assets/sister_back.png'],
    ['sister_back_walk1', 'assets/sister_back_walk1.png'],
    ['sister_back_walk2', 'assets/sister_back_walk2.png'],
    ['sister_bow', 'assets/sister_bow.png'],
    ['sister_bow_up', 'assets/sister_bow_up.png'],
    ['sister_bow_down', 'assets/sister_bow_down.png'],
    ['sister_spin', 'assets/sister_spin.png'],
    ['twintail_idle', 'assets/twintail_idle.png'],
    ['twintail_walk1', 'assets/twintail_walk1.png'],
    ['twintail_walk2', 'assets/twintail_walk2.png'],
    ['twintail_back', 'assets/twintail_back.png'],
    ['twintail_back_walk1', 'assets/twintail_back_walk1.png'],
    ['twintail_back_walk2', 'assets/twintail_back_walk2.png'],
    ['twintail_bow', 'assets/twintail_bow.png'],
    ['twintail_spin', 'assets/twintail_spin.png'],
    ['enemy_cultist', 'assets/enemy_cultist.png'],
    ['enemy_crawler', 'assets/enemy_crawler.png'],
    ['enemy_acolyte', 'assets/enemy_acolyte.png'],
    ['boss_priestess', 'assets/boss_priestess.png'],
    ['boss_water', 'assets/boss_water.png'],
    ['boss_desert', 'assets/boss_desert.png'],
    ['boss_snow', 'assets/boss_snow.png'],
    ['shrine_statue', 'assets/shrine_statue.png']
  ];
  for (const [key, src] of assetList) {
    const im = new Image();
    im.src = src;
    IMG[key] = im;
  }
  function isReady(key) {
    const im = IMG[key];
    return im && im.complete && im.naturalWidth > 0;
  }

  const PAL = {
    void: '#09070b',
    ink: '#0e0b12',
    stone0: '#131118',
    stone1: '#1a1721',
    stone2: '#231f2c',
    stone3: '#2f2a3b',
    stone4: '#3e384d',
    stone5: '#524b64',
    moss0: '#1b2421',
    moss1: '#283630',
    bone0: '#5e5652',
    bone1: '#857b74',
    bone2: '#b3a79c',
    bone3: '#dcd3c7',
    bone4: '#ede6dc',
    habit0: '#100e15',
    habit1: '#1c1924',
    habit2: '#2b2636',
    habit3: '#3c364a',
    hair0: '#0d0b12',
    hair1: '#191622',
    hair2: '#292436',
    hair3: '#3f3852',
    gold0: '#544123',
    gold1: '#7d6237',
    gold2: '#ad8d52',
    gold3: '#dec285',
    gold4: '#f2dfb0',
    crimson0: '#2e0b11',
    crimson1: '#4f141e',
    crimson2: '#781e2c',
    crimson3: '#a12f3f',
    crimson4: '#c7525e',
    flesh0: '#42161e',
    flesh1: '#692530',
    flesh2: '#8f3946',
    flesh3: '#b55662',
    wood0: '#1a1212',
    wood1: '#291c1a',
    wood2: '#3b2824',
    wood3: '#523832'
  };

  function px(ctx, x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  // Deterministic hash for fine pixel stone texture
  function hash(x, y, seed = 0) {
    let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) / 4294967296;
  }

  // ===== CACHED FINE-PIXEL ROOM FLOOR & WALLS (per-stage gothic palettes!) =====
  const roomBgCache = new Map();
  const THEME_PALS = {
    cathedral: { s0: '#131118', s1: '#1a1721', s2: '#231f2c', s3: '#2f2a3b', s4: '#3e384d', s5: '#524b64', c0: '#2e0b11', c1: '#4f141e', c2: '#781e2c' },
    water:     { s0: '#0d151b', s1: '#131e26', s2: '#1a2933', s3: '#243745', s4: '#304859', s5: '#446378', c0: '#132833', c1: '#1d3c4a', c2: '#2c586b' },
    desert:    { s0: '#1c1510', s1: '#261d16', s2: '#33261c', s3: '#453426', s4: '#594432', s5: '#735942', c0: '#3d1c12', c1: '#5e2b1b', c2: '#853f28' },
    snow:      { s0: '#0f141f', s1: '#161e2e', s2: '#1f2b40', s3: '#2b3b57', s4: '#3b5073', s5: '#59749e', c0: '#1d243b', c1: '#2b3657', c2: '#425382' }
  };

  function getRoomBackground(room, RW, RH, WALL, theme = 'cathedral') {
    const cacheKey = `${theme}:${room.key}:${room.carpet || ''}:${room.shrine ? 1 : 0}`;
    if (roomBgCache.has(cacheKey)) return roomBgCache.get(cacheKey);
    const tp = THEME_PALS[theme] || THEME_PALS.cathedral;
    const cw = RW * S, ch = RH * S, ws = WALL * S;
    const off = document.createElement('canvas');
    off.width = cw; off.height = ch;
    const c = off.getContext('2d');
    const seed = room.gx * 17 + room.gy * 53 + theme.charCodeAt(0);

    // 1. Base dark mortar
    px(c, 0, 0, cw, ch, PAL.ink);

    // 2. Fine stone flagstones
    const tile = 24;
    for (let y = ws; y < ch - ws; y += tile) {
      for (let x = ws; x < cw - ws; x += tile) {
        const h = hash(x, y, seed);
        const base = h < 0.35 ? tp.s0 : h < 0.78 ? tp.s1 : tp.s2;
        const hi = h < 0.35 ? tp.s1 : tp.s2;
        px(c, x + 1, y + 1, tile - 2, tile - 2, base);
        px(c, x + 1, y + 1, tile - 3, 1, hi);
        px(c, x + 1, y + 1, 1, tile - 3, hi);
        px(c, x + 2, y + tile - 2, tile - 3, 1, PAL.void);
        for (let i = 0; i < 6; i++) {
          const sx = x + 2 + Math.floor(hash(x + i, y, seed + 1) * (tile - 4));
          const sy = y + 2 + Math.floor(hash(x, y + i, seed + 2) * (tile - 4));
          px(c, sx, sy, 1, 1, hash(sx, sy, seed) > 0.5 ? tp.s3 : PAL.void);
        }
        if (h > 0.84) {
          const cx = x + 5 + Math.floor(hash(x, y, 9) * 10);
          const cy = y + 4 + Math.floor(hash(x, y, 10) * 10);
          px(c, cx, cy, 4, 1, PAL.void);
          px(c, cx + 3, cy + 1, 3, 1, PAL.void);
          px(c, cx + 5, cy + 2, 1, 3, PAL.void);
          px(c, cx + 1, cy - 1, 3, 1, tp.s3);
        }
        if ((x < ws + 36 || x > cw - ws - 60 || y < ws + 36) && h < 0.22) {
          px(c, x + 2, y + 2, 4, 2, theme === 'snow' ? '#7b99bd' : PAL.moss0);
          px(c, x + 3, y + 3, 3, 2, theme === 'snow' ? '#a6c4e3' : PAL.moss1);
        }
        if (!room.shrine && h > 0.94) {
          px(c, x + 8, y + 9, 6, 4, PAL.crimson0);
          px(c, x + 10, y + 10, 3, 2, PAL.crimson1);
        }
      }
    }

    // 3. Ornate Decayed Temple Carpet
    const drawCarpetStrip = (x0, y0, w, h, vertical) => {
      px(c, x0, y0, w, h, tp.c0);
      px(c, x0 + 3, y0 + (vertical ? 0 : 3), w - 6, h - (vertical ? 0 : 6), tp.c1);
      if (vertical) {
        px(c, x0 + 5, y0, 2, h, PAL.gold0);
        px(c, x0 + w - 7, y0, 2, h, PAL.gold0);
        for (let yy = y0 + 6; yy < y0 + h - 6; yy += 12) {
          px(c, x0 + 5, yy, 2, 4, PAL.gold2);
          px(c, x0 + w - 7, yy, 2, 4, PAL.gold2);
          const mx = x0 + (w >> 1);
          px(c, mx - 1, yy, 2, 2, tp.c2);
          px(c, mx - 3, yy + 2, 6, 1, tp.c2);
          px(c, mx - 1, yy + 3, 2, 2, tp.c2);
          if (hash(mx, yy, seed) > 0.86) px(c, x0 + 10, yy, 12, 3, tp.s0);
        }
      } else {
        px(c, x0, y0 + 5, w, 2, PAL.gold0);
        px(c, x0, y0 + h - 7, w, 2, PAL.gold0);
        for (let xx = x0 + 6; xx < x0 + w - 6; xx += 12) {
          px(c, xx, y0 + 5, 4, 2, PAL.gold2);
          px(c, xx, y0 + h - 7, 4, 2, PAL.gold2);
        }
      }
    };

    if (room.carpet === 'v' || room.carpet === 'cross' || room.carpet === 'boss') {
      drawCarpetStrip(cw / 2 - 36, ws, 72, ch - ws * 2, true);
    }
    if (room.carpet === 'h' || room.carpet === 'cross') {
      drawCarpetStrip(ws, ch / 2 - 36, cw - ws * 2, 72, false);
    }
    if (room.carpet === 'boss') {
      c.save();
      c.translate(cw / 2, ch / 2);
      c.strokeStyle = 'rgba(161, 47, 63, 0.38)';
      c.lineWidth = 2;
      c.beginPath(); c.arc(0, 0, 112, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(0, 0, 96, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = 'rgba(173, 141, 82, 0.28)';
      c.beginPath(); c.arc(0, 0, 74, 0, Math.PI * 2); c.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        c.beginPath();
        c.moveTo(Math.cos(a) * 74, Math.sin(a) * 74);
        c.lineTo(Math.cos(a) * 112, Math.sin(a) * 112);
        c.stroke();
      }
      c.restore();
    }

    // 4. High-Detail Stone Brick Walls
    const drawBrickWall = (x0, y0, w, h) => {
      px(c, x0, y0, w, h, tp.s1);
      const bh = 12, bw = 20;
      for (let by = y0; by < y0 + h; by += bh) {
        const offX = ((Math.floor(by / bh) % 2) * (bw / 2));
        for (let bx = x0 - bw; bx < x0 + w; bx += bw) {
          const rx = Math.max(x0, bx + offX + 1);
          const rw = Math.min(x0 + w, bx + offX + bw - 1) - rx;
          if (rw <= 1) continue;
          const rh = Math.min(y0 + h, by + bh - 1) - (by + 1);
          if (rh <= 1) continue;
          const shade = hash(bx, by, seed) > 0.5 ? tp.s3 : tp.s2;
          px(c, rx, by + 1, rw, rh, shade);
          px(c, rx, by + 1, rw, 1, tp.s4);
          px(c, rx, by + rh, rw, 1, PAL.ink);
        }
      }
    };
    drawBrickWall(0, 0, cw, ws);
    drawBrickWall(0, ch - ws, cw, ws);
    drawBrickWall(0, ws, ws, ch - ws * 2);
    drawBrickWall(cw - ws, ws, ws, ch - ws * 2);

    px(c, ws, ws - 4, cw - ws * 2, 4, tp.s4);
    px(c, ws, ws - 1, cw - ws * 2, 1, tp.s5);
    px(c, ws, ws, cw - ws * 2, 4, 'rgba(0,0,0,0.45)');
    px(c, ws, ch - ws, cw - ws * 2, 3, tp.s1);

    roomBgCache.set(cacheKey, off);
    return off;
  }

  // ===== TERRAIN ZONES: Water (Stage 2), Deep Sand (Stage 3), Ice Floor (Stage 4) =====
  function drawZones(ctx, zones, time) {
    if (!zones || !zones.length) return;
    for (const z of zones) {
      const x = Math.round(z.x * S), y = Math.round(z.y * S);
      const w = Math.round(z.w * S), h = Math.round(z.h * S);
      if (z.type === 'water') {
        // Flooded dark baptismal water pool with animated ripples
        px(ctx, x, y, w, h, 'rgba(18, 56, 72, 0.62)');
        ctx.strokeStyle = 'rgba(110, 178, 200, 0.42)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
        // Animated caustic shimmer streaks
        ctx.fillStyle = 'rgba(135, 205, 224, 0.24)';
        for (let i = 0; i < 6; i++) {
          const rx = x + 12 + ((i * 53 + Math.floor(time * 14)) % Math.max(20, w - 36));
          const ry = y + 10 + ((i * 37) % Math.max(16, h - 20));
          ctx.fillRect(rx, ry, 18, 2);
        }
      } else if (z.type === 'sand') {
        // Deep weathered desert sandbank
        px(ctx, x, y, w, h, 'rgba(138, 102, 58, 0.56)');
        ctx.strokeStyle = 'rgba(186, 146, 88, 0.42)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
        // Wind-blown sand wave ridges
        ctx.fillStyle = 'rgba(218, 182, 120, 0.22)';
        for (let sy = y + 12; sy < y + h - 8; sy += 18) {
          const shift = Math.round(Math.sin(time * 1.4 + sy * 0.05) * 6);
          ctx.fillRect(x + 10 + shift, sy, w - 24, 2);
        }
      } else if (z.type === 'ice') {
        // Shimmering glacial ice floor (slippery!)
        px(ctx, x, y, w, h, 'rgba(110, 165, 215, 0.34)');
        ctx.strokeStyle = 'rgba(195, 232, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
        // Diagonal ice sheen reflections
        ctx.strokeStyle = 'rgba(235, 248, 255, 0.26)';
        ctx.lineWidth = 3;
        for (let sx = x + 18; sx < x + w - 18; sx += 44) {
          ctx.beginPath();
          ctx.moveTo(sx, y + 8);
          ctx.lineTo(sx - 14, Math.min(y + h - 8, y + 34));
          ctx.stroke();
        }
      }
    }
  }

  // ===== PROTAGONIST SKINS (Pixel-tinted offscreen cache — works on all mobile & desktop browsers!) =====
  const SKIN_META = {
    default: {
      id: 'default', name: '黒衣のシスター', sub: '標準衣装',
      ringOuter: PAL.crimson3, ringInner: PAL.gold3,
      spinOuter: 'rgba(161, 47, 63, 0.75)', spinInner: PAL.gold3,
      bowOuter: 'rgba(15, 13, 20, 0.7)', bowInner: 'rgba(222, 194, 133, 0.65)',
      aura: null
    },
    silver: {
      id: 'silver', name: '白銀の聖女', sub: 'お礼コード①（衣装変更＋1枚絵）',
      art: 'assets/special_silver.jpg',
      artTitle: '白銀の聖女 — 月明かりの修道院中庭',
      artDesc: '満月と白百合が彩る静謐な中庭の噴水にて（特典1枚絵）',
      ringOuter: '#8ab4d8', ringInner: '#eef6ff',
      spinOuter: 'rgba(130, 185, 235, 0.75)', spinInner: '#eef8ff',
      bowOuter: 'rgba(28, 44, 68, 0.7)', bowInner: 'rgba(195, 232, 255, 0.8)',
      aura: 'rgba(175, 218, 255, 0.22)'
    },
    crimson: {
      id: 'crimson', name: '深紅の審問官', sub: 'お礼コード①（衣装変更＋1枚絵）',
      art: 'assets/special_crimson.jpg',
      artTitle: '深紅の審問官 — 晴天の広場でひと休み',
      artDesc: '古い石畳のテラスでアイスを味わう穏やかな休日（特典1枚絵）',
      ringOuter: '#d93848', ringInner: '#ffb399',
      spinOuter: 'rgba(210, 36, 56, 0.82)', spinInner: '#ffd1a6',
      bowOuter: 'rgba(90, 12, 24, 0.78)', bowInner: 'rgba(255, 130, 115, 0.8)',
      aura: 'rgba(210, 48, 68, 0.22)'
    },
    blonde_pony: {
      id: 'blonde_pony', name: '金髪ポニテ（黒衣）', sub: 'お礼コード②（広告非表示＋1枚絵）',
      art: 'assets/special_blonde_pony.jpg',
      artTitle: '金髪ポニテ（黒衣） — 陽光のポニーテール神殿',
      artDesc: '在りし日の壮麗な神殿と黒衣の金髪ポニーテール（特典1枚絵）',
      ringOuter: '#e5b84b', ringInner: '#fff6cc',
      spinOuter: 'rgba(232, 184, 72, 0.82)', spinInner: '#fff8d6',
      bowOuter: 'rgba(84, 58, 16, 0.72)', bowInner: 'rgba(255, 236, 158, 0.88)',
      aura: 'rgba(245, 210, 115, 0.24)'
    },
    twintail: {
      id: 'twintail', name: '金髪双尾の背教者', sub: 'お礼コード②（専用スプライト＋1枚絵）',
      art: 'assets/special_twintail.jpg',
      artTitle: '金髪双尾の背教者 — 朽ちた神殿の独り',
      artDesc: '双尾の教義に疑念を抱き、怪異化を遅らせた背教者（特典1枚絵）',
      ringOuter: '#e5b84b', ringInner: '#ff9ca8',
      spinOuter: 'rgba(215, 65, 88, 0.82)', spinInner: '#fff4c2',
      bowOuter: 'rgba(84, 30, 42, 0.78)', bowInner: 'rgba(255, 224, 138, 0.88)',
      aura: 'rgba(245, 195, 110, 0.26)'
    }
  };

  const TWINTAIL_SPRITE_MAP = {
    sister_idle: 'twintail_idle',
    sister_walk1: 'twintail_walk1',
    sister_walk2: 'twintail_walk2',
    sister_back: 'twintail_back',
    sister_back_walk1: 'twintail_back_walk1',
    sister_back_walk2: 'twintail_back_walk2',
    sister_bow: 'twintail_bow',
    sister_bow_up: 'twintail_bow',
    sister_bow_down: 'twintail_bow',
    sister_spin: 'twintail_spin'
  };

  const tintedCache = {};
  function getTintedSisterSprite(spriteKey, skinId = 'default') {
    if (skinId === 'twintail') {
      const nativeKey = TWINTAIL_SPRITE_MAP[spriteKey] || 'twintail_idle';
      if (isReady(nativeKey)) return IMG[nativeKey];
    }
    const im = IMG[spriteKey];
    if (!im || !im.complete || !im.naturalWidth) return null;
    if (!skinId || skinId === 'default' || !SKIN_META[skinId]) return im;
    const cacheKey = `${spriteKey}__${skinId}`;
    if (tintedCache[cacheKey]) return tintedCache[cacheKey];

    const w = im.naturalWidth, h = im.naturalHeight;
    const oc = document.createElement('canvas');
    oc.width = w; oc.height = h;
    const octx = oc.getContext('2d');
    octx.drawImage(im, 0, 0);
    let idata;
    try {
      idata = octx.getImageData(0, 0, w, h);
    } catch (err) {
      console.warn('getTintedSisterSprite fallback (canvas tainted):', err.message);
      return im;
    }
    const isBack = spriteKey.indexOf('back') !== -1;
    const isBow = spriteKey.indexOf('bow') !== -1;
    const isSpin = spriteKey.indexOf('spin') !== -1;
    function isHairPixel(nx, ny) {
      if (isBack) {
        return ny < 0.24 || (nx > 0.36 && nx < 0.68 && ny < 0.56);
      }
      if (isBow) {
        return ny < 0.32 || (nx < 0.48 && ny < 0.68);
      }
      if (isSpin) {
        return ny < 0.32;
      }
      return ny < 0.235 || (nx < 0.255 && ny < 0.52) || (nx < 0.36 && ny < 0.29);
    }

    const d = idata.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 16) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      // Preserve warm face/hand skin pixels
      const isSkin = r > 135 && g > 95 && b > 75 && (r - b) > 22 && (r - g) > 8 && (r - g) < 62;
      if (isSkin) continue;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const isGold = r > 118 && g > 88 && b < 85 && (r - b) > 32 && (g - b) > 16;
      const pxX = (i / 4) % w;
      const pxY = Math.floor((i / 4) / w);
      const nx = pxX / w, ny = pxY / h;
      const inHair = isHairPixel(nx, ny);

      if (skinId === 'silver') {
        // Luminous silver-white vestments & cool platinum hair (preserve gold cross/ribbon)
        if (isGold) continue;
        const v = Math.min(248, Math.round(lum * 1.45 + 62));
        d[i] = Math.min(255, Math.round(v * 0.94));
        d[i + 1] = Math.min(255, Math.round(v * 0.98));
        d[i + 2] = Math.min(255, Math.round(v * 1.07));
      } else if (skinId === 'crimson') {
        // Keep hair jet-black, white collar crisp white, gold cross/ribbon gold; dye vestments deep crimson!
        if (inHair || isGold || lum > 155) continue;
        if (lum < 120) {
          d[i] = Math.min(255, Math.round(r * 1.85 + 62));
          d[i + 1] = Math.max(0, Math.round(g * 0.56 + 6));
          d[i + 2] = Math.max(0, Math.round(b * 0.62 + 12));
        } else {
          d[i] = Math.min(255, Math.round(r * 1.15 + 16));
          d[i + 1] = Math.round(g * 0.85);
          d[i + 2] = Math.round(b * 0.84);
        }
      } else if (skinId === 'blonde_pony' || skinId === 'twintail') {
        // Keep dark nun habit black, recolor hair region only to luminous golden-blonde!
        if (inHair && !isGold && lum < 118) {
          const v = Math.min(242, Math.round(lum * 1.95 + 78));
          d[i] = Math.min(255, Math.round(v * 1.12));
          d[i + 1] = Math.min(255, Math.round(v * 0.94));
          d[i + 2] = Math.min(255, Math.round(v * 0.48));
        }
      }
    }
    octx.putImageData(idata, 0, 0);
    tintedCache[cacheKey] = oc;
    return oc;
  }

  // ===== HAND-PAINTED OPTION 2 SISTER PROTAGONIST (4-way + real walk + idle ponytail sway + Skins) =====
  function drawSister(ctx, wx, wy, angle, state, t, dur, charge, invuln, time, moving = false, walkPhase = 0, skinId = 'default') {
    const cx = Math.round(wx * S);
    const cy = Math.round(wy * S);
    const skin = SKIN_META[skinId] || SKIN_META.default;

    // Soft elliptical ground shadow (stays firmly planted on floor)
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 11, 18, 7, 0, 0, Math.PI * 2); ctx.fill();

    // Subtle sacred skin aura halo under feet
    if (skin.aura) {
      const pulse = 1 + Math.sin(time * 3.2) * 0.1;
      const ag = ctx.createRadialGradient(cx, cy - 10, 4, cx, cy - 10, 34 * pulse);
      ag.addColorStop(0, skin.aura);
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.arc(cx, cy - 10, 34 * pulse, 0, Math.PI * 2); ctx.fill();
    }

    // Charge ring (skin-themed!)
    if (state === 'charge') {
      const r = 28 + (1 - charge) * 14;
      ctx.strokeStyle = skin.ringOuter;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(cx, cy - 8, r + 2, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = skin.ringInner;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy - 8, r, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2); ctx.stroke();
    }

    // Spin attack aura
    if (state === 'spin') {
      const p = t / dur;
      ctx.save();
      ctx.translate(cx, cy - 6);
      ctx.rotate(p * Math.PI * 3.5);
      ctx.strokeStyle = skin.spinOuter; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(0, 0, 52, 0.15, Math.PI * 1.85); ctx.stroke();
      ctx.strokeStyle = skin.spinInner; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 48, 0.1, Math.PI * 1.65); ctx.stroke();
      ctx.restore();
    }

    // Bow slam slash arc overlay
    if (state === 'bow') {
      const p = t / dur;
      if (p > 0.14 && p < 0.80) {
        ctx.save();
        ctx.translate(cx, cy - 10);
        ctx.rotate(angle);
        ctx.strokeStyle = skin.bowOuter; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(16, 0, 34, -0.85, 0.85); ctx.stroke();
        ctx.strokeStyle = skin.bowInner; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(20, 0, 36, -0.65, 0.65); ctx.stroke();
        ctx.restore();
      }
    }

    if (invuln > 0 && Math.floor(time * 22) % 2 === 0) return;

    const facingLeft = Math.cos(angle) < -0.15;
    const facingUp = Math.sin(angle) < -0.58;
    const facingDown = Math.sin(angle) > 0.58;

    let spriteKey = 'sister_idle';
    let targetH = 66;
    let flipX = facingLeft ? -1 : 1; // sister_idle naturally faces right
    let stepLift = 0;
    let anchorYOff = 12;
    let breatheY = 1.0;

    if (state === 'bow') {
      if (skinId === 'twintail') {
        spriteKey = 'sister_bow';
        targetH = 76;
        flipX = facingLeft ? 1 : -1;
        anchorYOff = facingDown ? 20 : 12;
      } else if (facingUp) {
        spriteKey = 'sister_bow_up';
        targetH = 88;
        flipX = 1;
        anchorYOff = 12;
      } else if (facingDown) {
        spriteKey = 'sister_bow_down';
        targetH = 88;
        flipX = 1;
        anchorYOff = 38; // feet stay anchored while ponytail slams downward!
      } else {
        spriteKey = 'sister_bow';
        targetH = 74;
        flipX = facingLeft ? 1 : -1; // sister_bow naturally strikes left
      }
    } else if (state === 'spin') {
      spriteKey = 'sister_spin';
      targetH = 78;
      flipX = Math.floor(t * 18) % 2 === 0 ? 1 : -1;
    } else if (moving && state === 'idle') {
      const stride = Math.sin(walkPhase);
      const stepFrame = stride >= 0 ? '1' : '2';
      spriteKey = facingUp ? `sister_back_walk${stepFrame}` : `sister_walk${stepFrame}`;
      targetH = 68;
      // Crisp grounded footstep lift (only rises at mid-stride, lands firmly on floor!)
      stepLift = -Math.abs(stride) * 3.2;
    } else {
      // Grounded standing idle (NO floating!)
      spriteKey = facingUp ? 'sister_back' : 'sister_idle';
      breatheY = 1 + Math.sin(time * 2.5) * 0.012;
    }

    if (isReady(spriteKey)) {
      const rawIm = IMG[spriteKey];
      const im = getTintedSisterSprite(spriteKey, skinId) || rawIm;
      const srcW = im.width || im.naturalWidth || rawIm.naturalWidth;
      const srcH = im.height || im.naturalHeight || rawIm.naturalHeight;
      const w = (srcW / srcH) * targetH;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.translate(cx, cy + anchorYOff + stepLift);
      if (state === 'dodge') ctx.globalAlpha = 0.72;
      ctx.scale(flipX, breatheY);

      // In grounded idle, gently sway the ponytail region in the cathedral breeze!
      if (skinId !== 'twintail' && !moving && state === 'idle' && (spriteKey === 'sister_idle' || spriteKey === 'sister_back')) {
        const swayPx = Math.sin(time * 2.8) * 2.4;
        if (spriteKey === 'sister_idle') {
          // Draw main body (right 62% of sprite) firmly planted
          const splitSrcX = Math.floor(srcW * 0.36);
          const splitDstX = -w / 2 + w * 0.36;
          ctx.drawImage(im, splitSrcX, 0, srcW - splitSrcX, srcH,
            splitDstX, -targetH, w * 0.64, targetH);
          // Draw cascading ponytail (left 38% of sprite) with gentle sway around golden-point root!
          ctx.save();
          ctx.translate(splitDstX, -targetH * 0.88);
          ctx.rotate(swayPx * 0.025);
          ctx.drawImage(im, 0, 0, splitSrcX + 2, srcH,
            -w * 0.36, -targetH * 0.12, w * 0.36 + 1, targetH);
          ctx.restore();
        } else {
          // Back view: subtle horizontal sway on upper hair/ponytail
          ctx.drawImage(im, -w / 2, -targetH, w, targetH);
          ctx.save();
          ctx.translate(swayPx * 0.6, 0);
          ctx.drawImage(im, 0, Math.floor(srcH * 0.18), srcW, Math.floor(srcH * 0.36),
            -w / 2, -targetH * 0.82, w, targetH * 0.36);
          ctx.restore();
        }
      } else {
        ctx.drawImage(im, -w / 2, -targetH, w, targetH);
      }
      ctx.restore();
    } else {
      px(ctx, cx - 8, cy - 26, 16, 32, PAL.habit1);
    }
  }

  // ===== HAND-PAINTED GROTESQUE TWIN-TAIL ENEMIES & BOSS =====
  function drawEnemy(ctx, en, time) {
    const cx = Math.round(en.x * S);
    const cy = Math.round(en.y * S);
    const flash = en.flash > 0;

    // Crimson telegraph
    if (en.st === 'windup') {
      const p = en.t / en.windupDur;
      ctx.fillStyle = `rgba(161, 47, 63, ${0.16 + p * 0.32})`;
      ctx.strokeStyle = PAL.crimson4;
      ctx.lineWidth = 2;
      if (en.pat === 'bell' || en.pat === 'nova') {
        ctx.beginPath(); ctx.arc(cx, cy, (en.boss ? 42 : 30) * S, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        const reach = (en.boss ? 26 : 16) * S;
        const rad = (en.boss ? 20 : 13) * S;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(en.ang) * reach, cy + Math.sin(en.ang) * reach, rad, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + (en.boss ? 18 : 10), en.boss ? 34 : 18, en.boss ? 12 : 7, 0, 0, Math.PI * 2);
    ctx.fill();

    const spriteKey = en.boss
      ? (en.stageTheme === 'water' ? 'boss_water' : en.stageTheme === 'desert' ? 'boss_desert' : en.stageTheme === 'snow' ? 'boss_snow' : 'boss_priestess')
      : en.kind === 'crawler' ? 'enemy_crawler'
      : en.kind === 'acolyte' ? 'enemy_acolyte'
      : 'enemy_cultist';

    const targetH = en.boss ? 116 : (en.kind === 'crawler' ? 54 : 66);
    const enraged = en.boss && en.hp < en.maxHp * 0.55;
    const swayY = Math.sin(en.ph * 0.8) * (en.boss ? 2.5 : 1.5);
    const attackScale = en.st === 'attack' ? 1.12 : (en.st === 'windup' ? 0.94 : 1.0);
    const flipX = Math.cos(en.ang) < -0.15 ? -1 : 1;

    if (enraged && Math.floor(time * 10) % 2 === 0) {
      ctx.strokeStyle = 'rgba(161, 47, 63, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy - 18, 48, 0, Math.PI * 2); ctx.stroke();
    }

    // Submerged Boss (Stage 2 Drowned Mother) renders as eerie rippling water silhouette!
    if (en.submerged) {
      const rr = 22 + Math.sin(time * 12) * 5;
      ctx.strokeStyle = 'rgba(120, 210, 235, 0.78)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(161, 47, 63, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, rr * 0.55, 0, Math.PI * 2); ctx.stroke();
      return;
    }

    if (isReady(spriteKey)) {
      const im = IMG[spriteKey];
      const w = (im.naturalWidth / im.naturalHeight) * targetH;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.translate(cx, cy + (en.boss ? 22 : 12) + swayY);
      ctx.scale(flipX * attackScale, attackScale);
      if (flash) ctx.filter = 'brightness(2.8) saturate(0.2)';
      else if (en.kind === 'poisoner') ctx.filter = 'hue-rotate(92deg) saturate(1.35) brightness(0.95)';
      ctx.drawImage(im, -w / 2, -targetH, w, targetH);
      ctx.restore();
    } else {
      px(ctx, cx - 12, cy - 28, 24, 34, PAL.crimson1);
    }

    if (!en.boss && en.hp < en.maxHp) {
      px(ctx, cx - 18, cy - targetH + 4, 36, 4, PAL.void);
      px(ctx, cx - 17, cy - targetH + 5, Math.ceil(34 * (en.hp / en.maxHp)), 2, PAL.crimson3);
    }
  }

  // ===== HAND-PAINTED PONYTAIL GODDESS SHRINE STATUE =====
  function drawShrine(ctx, wx, wy, time, isActive) {
    const cx = Math.round(wx * S);
    const cy = Math.round(wy * S);

    // Warm sacred candlelight halo
    const r = 56 + Math.sin(time * 2.5) * 5;
    const grad = ctx.createRadialGradient(cx, cy - 18, 4, cx, cy - 18, r);
    grad.addColorStop(0, isActive ? 'rgba(235, 205, 140, 0.34)' : 'rgba(184, 151, 88, 0.20)');
    grad.addColorStop(1, 'rgba(184, 151, 88, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, cy - 18, r, 0, Math.PI * 2); ctx.fill();

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 16, 30, 11, 0, 0, Math.PI * 2); ctx.fill();

    if (isReady('shrine_statue')) {
      const im = IMG.shrine_statue;
      const targetH = 112;
      const w = (im.naturalWidth / im.naturalHeight) * targetH;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(im, cx - w / 2, cy + 20 - targetH, w, targetH);
      ctx.restore();
    } else {
      px(ctx, cx - 14, cy - 28, 28, 38, PAL.bone2);
    }
  }

  // ===== FINE-PIXEL CATHEDRAL PROPS =====
  function drawPillar(ctx, wx, wy, ww, wh) {
    const x = Math.round(wx * S), y = Math.round(wy * S), w = Math.round(ww * S), h = Math.round(wh * S);
    px(ctx, x + 4, y + 6, w, h, 'rgba(0,0,0,0.48)');
    px(ctx, x, y, w, h, PAL.ink);
    px(ctx, x + 2, y + 2, w - 4, h - 4, PAL.stone2);
    px(ctx, x + 3, y + 3, w - 6, h - 9, PAL.stone3);
    // Carved gothic capital top
    px(ctx, x + 1, y + 1, w - 2, 8, PAL.stone4);
    px(ctx, x + 2, y + 2, w - 4, 3, PAL.stone5);
    // Fluted vertical grooves
    for (let gx = x + 6; gx < x + w - 5; gx += 6) {
      px(ctx, gx, y + 9, 2, h - 15, PAL.stone1);
      px(ctx, gx + 2, y + 9, 1, h - 15, PAL.stone4);
    }
    // Base plinth & fracture
    px(ctx, x + 2, y + h - 6, w - 4, 4, PAL.stone1);
    px(ctx, x + 8, y + 12, 5, 1, PAL.ink);
  }

  function drawPew(ctx, wx, wy, ww, wh) {
    const x = Math.round(wx * S), y = Math.round(wy * S), w = Math.round(ww * S), h = Math.round(wh * S);
    px(ctx, x + 2, y + 4, w, h, 'rgba(0,0,0,0.45)');
    px(ctx, x, y, w, h, PAL.ink);
    px(ctx, x + 1, y + 1, w - 2, h - 2, PAL.wood0);
    px(ctx, x + 2, y + 2, w - 4, h - 5, PAL.wood1);
    // Backrest top rail with wood grain highlight
    px(ctx, x + 2, y + 2, w - 4, 5, PAL.wood2);
    px(ctx, x + 3, y + 2, w - 6, 2, PAL.wood3);
    // Armrest end caps
    px(ctx, x + 1, y + 1, 5, h - 3, PAL.wood2);
    px(ctx, x + w - 6, y + 1, 5, h - 3, PAL.wood2);
  }

  function drawSwitch(ctx, wx, wy, pressed) {
    const cx = Math.round(wx * S), cy = Math.round(wy * S);
    px(ctx, cx - 14, cy - 14, 28, 28, PAL.ink);
    px(ctx, cx - 12, cy - 12, 24, 24, PAL.stone2);
    px(ctx, cx - 10, cy - 10, 20, 20, pressed ? PAL.gold1 : PAL.stone4);
    px(ctx, cx - 7, cy - 7, 14, 14, pressed ? PAL.gold3 : PAL.crimson2);
    px(ctx, cx - 4, cy - 4, 8, 8, pressed ? PAL.gold4 : PAL.crimson3);
  }

  function drawKey(ctx, wx, wy, type, time) {
    const cx = Math.round(wx * S);
    const cy = Math.round((wy + Math.sin(time * 4) * 2) * S);
    const col = type === 'silver' ? PAL.bone2 : PAL.gold2;
    const hi = type === 'silver' ? PAL.bone4 : PAL.gold4;
    ctx.fillStyle = type === 'silver' ? 'rgba(220,211,199,0.22)' : 'rgba(222,194,133,0.22)';
    ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.fill();
    // Ornate bow
    px(ctx, cx - 6, cy - 11, 12, 10, PAL.ink);
    px(ctx, cx - 5, cy - 10, 10, 8, col);
    px(ctx, cx - 3, cy - 8, 6, 4, PAL.void);
    px(ctx, cx - 4, cy - 10, 8, 2, hi);
    // Stem & teeth
    px(ctx, cx - 2, cy - 2, 4, 13, col);
    px(ctx, cx - 1, cy - 2, 1, 12, hi);
    px(ctx, cx + 2, cy + 5, 4, 2, hi);
    px(ctx, cx + 2, cy + 9, 5, 2, hi);
  }

  return {
    S, PAL, px, SKIN_META, getTintedSisterSprite,
    getRoomBackground, drawZones, drawSister, drawEnemy, drawShrine,
    drawPillar, drawPew, drawSwitch, drawKey
  };
})();
