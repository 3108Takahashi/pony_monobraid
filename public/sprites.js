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
    ['enemy_cultist', 'assets/enemy_cultist.png'],
    ['enemy_crawler', 'assets/enemy_crawler.png'],
    ['enemy_acolyte', 'assets/enemy_acolyte.png'],
    ['boss_priestess', 'assets/boss_priestess.png']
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
    const cacheKey = `${theme}:${room.key}`;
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

  // ===== HAND-PAINTED OPTION 2 SISTER PROTAGONIST (4-way + real walk + idle ponytail sway) =====
  function drawSister(ctx, wx, wy, angle, state, t, dur, charge, invuln, time, moving = false, walkPhase = 0) {
    const cx = Math.round(wx * S);
    const cy = Math.round(wy * S);

    // Soft elliptical ground shadow (stays firmly planted on floor)
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 11, 18, 7, 0, 0, Math.PI * 2); ctx.fill();

    // Charge ring (crimson & tarnished gold)
    if (state === 'charge') {
      const r = 28 + (1 - charge) * 14;
      ctx.strokeStyle = PAL.crimson3;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(cx, cy - 8, r + 2, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = PAL.gold3;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy - 8, r, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2); ctx.stroke();
    }

    // Spin attack aura
    if (state === 'spin') {
      const p = t / dur;
      ctx.save();
      ctx.translate(cx, cy - 6);
      ctx.rotate(p * Math.PI * 3.5);
      ctx.strokeStyle = 'rgba(161, 47, 63, 0.75)'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(0, 0, 52, 0.15, Math.PI * 1.85); ctx.stroke();
      ctx.strokeStyle = PAL.gold3; ctx.lineWidth = 3;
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
        ctx.strokeStyle = 'rgba(15, 13, 20, 0.7)'; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(16, 0, 34, -0.85, 0.85); ctx.stroke();
        ctx.strokeStyle = 'rgba(222, 194, 133, 0.65)'; ctx.lineWidth = 2.5;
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
      if (facingUp) {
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
      const im = IMG[spriteKey];
      const w = (im.naturalWidth / im.naturalHeight) * targetH;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.translate(cx, cy + anchorYOff + stepLift);
      if (state === 'dodge') ctx.globalAlpha = 0.72;
      ctx.scale(flipX, breatheY);

      // In grounded idle, gently sway the ponytail region in the cathedral breeze!
      if (!moving && state === 'idle' && (spriteKey === 'sister_idle' || spriteKey === 'sister_back')) {
        const swayPx = Math.sin(time * 2.8) * 2.4;
        if (spriteKey === 'sister_idle') {
          // Draw main body (right 62% of sprite) firmly planted
          const splitSrcX = Math.floor(im.naturalWidth * 0.36);
          const splitDstX = -w / 2 + w * 0.36;
          ctx.drawImage(im, splitSrcX, 0, im.naturalWidth - splitSrcX, im.naturalHeight,
            splitDstX, -targetH, w * 0.64, targetH);
          // Draw cascading ponytail (left 38% of sprite) with gentle sway around golden-point root!
          ctx.save();
          ctx.translate(splitDstX, -targetH * 0.88);
          ctx.rotate(swayPx * 0.025);
          ctx.drawImage(im, 0, 0, splitSrcX + 2, im.naturalHeight,
            -w * 0.36, -targetH * 0.12, w * 0.36 + 1, targetH);
          ctx.restore();
        } else {
          // Back view: subtle horizontal sway on upper hair/ponytail
          ctx.drawImage(im, -w / 2, -targetH, w, targetH);
          ctx.save();
          ctx.translate(swayPx * 0.6, 0);
          ctx.drawImage(im, 0, Math.floor(im.naturalHeight * 0.18), im.naturalWidth, Math.floor(im.naturalHeight * 0.36),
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

    const spriteKey = en.boss ? 'boss_priestess'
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
      else if (en.boss && en.stageTheme === 'water') ctx.filter = 'hue-rotate(175deg) saturate(1.15) brightness(0.92)';
      else if (en.boss && en.stageTheme === 'desert') ctx.filter = 'hue-rotate(32deg) sepia(0.35) saturate(1.2)';
      else if (en.boss && en.stageTheme === 'snow') ctx.filter = 'hue-rotate(195deg) saturate(0.45) brightness(1.22)';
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

  // ===== FINE-PIXEL DECADENT PONYTAIL GODDESS SHRINE (~56x76 fine px!) =====
  function drawShrine(ctx, wx, wy, time, isActive) {
    const cx = Math.round(wx * S);
    const cy = Math.round(wy * S);

    // Soft eerie pale-gold aura
    const r = 48 + Math.sin(time * 2.5) * 4;
    const grad = ctx.createRadialGradient(cx, cy - 10, 4, cx, cy - 10, r);
    grad.addColorStop(0, isActive ? 'rgba(222, 194, 133, 0.28)' : 'rgba(173, 141, 82, 0.15)');
    grad.addColorStop(1, 'rgba(173, 141, 82, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, cy - 10, r, 0, Math.PI * 2); ctx.fill();

    // Stepped Octagonal Stone Dais
    px(ctx, cx - 28, cy - 4, 56, 24, PAL.ink);
    px(ctx, cx - 26, cy - 6, 52, 22, PAL.stone2);
    px(ctx, cx - 22, cy - 9, 44, 20, PAL.stone3);
    px(ctx, cx - 20, cy - 8, 40, 16, PAL.stone4);
    px(ctx, cx - 18, cy - 6, 36, 12, PAL.stone2);
    // Gold inlaid altar rim
    px(ctx, cx - 18, cy - 6, 36, 2, PAL.gold1);
    px(ctx, cx - 16, cy - 5, 32, 1, PAL.gold3);

    // Marble Pedestal
    px(ctx, cx - 13, cy - 18, 26, 16, PAL.ink);
    px(ctx, cx - 12, cy - 17, 24, 14, PAL.bone0);
    px(ctx, cx - 10, cy - 16, 20, 12, PAL.bone1);
    px(ctx, cx - 8, cy - 15, 16, 2, PAL.bone3);

    // Towering Decayed Ponytail Goddess Marble Statue
    // Draped marble robes
    px(ctx, cx - 11, cy - 42, 22, 26, PAL.ink);
    px(ctx, cx - 10, cy - 41, 20, 24, PAL.bone1);
    px(ctx, cx - 8, cy - 40, 16, 22, PAL.bone2);
    px(ctx, cx - 6, cy - 38, 4, 19, PAL.bone3);
    px(ctx, cx + 1, cy - 38, 4, 19, PAL.bone3);
    px(ctx, cx - 2, cy - 36, 3, 18, PAL.bone0); // deep robe fold
    // Weathered crack across marble chest
    px(ctx, cx - 4, cy - 32, 6, 1, PAL.ink);
    px(ctx, cx + 1, cy - 31, 3, 2, PAL.ink);
    // Cold blank solemn marble head
    px(ctx, cx - 6, cy - 54, 12, 13, PAL.ink);
    px(ctx, cx - 5, cy - 53, 10, 11, PAL.bone2);
    px(ctx, cx - 4, cy - 52, 8, 9, PAL.bone3);
    px(ctx, cx - 3, cy - 49, 2, 2, PAL.bone0); // hollow stone eyes
    px(ctx, cx + 1, cy - 49, 2, 2, PAL.bone0);

    // SINGLE LONG BRAIDED GOLDEN PONYTAIL cascading from her high golden point!
    px(ctx, cx - 2, cy - 58, 7, 4, PAL.gold2);
    px(ctx, cx - 1, cy - 57, 5, 2, PAL.gold4);
    px(ctx, cx + 4, cy - 56, 6, 7, PAL.gold1);
    px(ctx, cx + 5, cy - 55, 4, 5, PAL.gold3);
    px(ctx, cx + 8, cy - 49, 6, 10, PAL.gold1);
    px(ctx, cx + 9, cy - 48, 4, 8, PAL.gold3);
    px(ctx, cx + 9, cy - 39, 6, 11, PAL.gold0);
    px(ctx, cx + 10, cy - 38, 4, 9, PAL.gold2);
    px(ctx, cx + 8, cy - 28, 5, 9, PAL.gold0);
    px(ctx, cx + 9, cy - 27, 3, 7, PAL.gold1);

    // Dripping Wax Offering Candles with Multi-Pixel Flickering Flames
    const flk = Math.floor(time * 9) % 2;
    for (const [ox, oy] of [[-22, 8], [20, 8], [-16, -12], [14, -12]]) {
      px(ctx, cx + ox, cy + oy, 4, 7, PAL.bone2);
      px(ctx, cx + ox + 1, cy + oy, 2, 6, PAL.bone4);
      px(ctx, cx + ox, cy + oy - 3 - flk, 4, 4, '#c76c38');
      px(ctx, cx + ox + 1, cy + oy - 4 - flk, 2, 3, flk ? '#f5d98c' : '#e6a550');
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

  // Gothic Seated/Cloaked NPC Figure (with subtle pale-gold speech indicator)
  function drawNpc(ctx, wx, wy, kind, time) {
    const cx = Math.round(wx * S);
    const cy = Math.round(wy * S);
    const breathe = Math.sin(time * 2.2) * 1.2;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 12, 16, 6, 0, 0, Math.PI * 2); ctx.fill();

    // Soft pale-gold lantern aura so NPC is clearly friendly
    const g = ctx.createRadialGradient(cx, cy - 6, 2, cx, cy - 6, 30);
    g.addColorStop(0, 'rgba(222, 194, 133, 0.22)');
    g.addColorStop(1, 'rgba(222, 194, 133, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy - 6, 30, 0, Math.PI * 2); ctx.fill();

    const cloak = kind === 'ancient' ? '#243045' : kind === 'inquisitor' ? '#36271d' : kind === 'pilgrim' ? '#1c2b33' : '#26212e';
    const trim = kind === 'ancient' ? '#b8d4f0' : PAL.gold2;

    // Cloak & hunched shoulders
    px(ctx, cx - 12, cy - 14 + breathe, 24, 25, PAL.ink);
    px(ctx, cx - 10, cy - 13 + breathe, 20, 23, cloak);
    px(ctx, cx - 2, cy - 12 + breathe, 4, 20, trim);
    // Hooded head
    px(ctx, cx - 8, cy - 27 + breathe, 16, 15, PAL.ink);
    px(ctx, cx - 7, cy - 26 + breathe, 14, 13, cloak);
    px(ctx, cx - 4, cy - 22 + breathe, 8, 8, PAL.bone2);
    // Blindfold or solemn shadow over eyes
    px(ctx, cx - 4, cy - 20 + breathe, 8, 2, kind === 'monk' ? PAL.bone4 : PAL.ink);

    // Floating pale-gold ellipsis indicator ("…")
    const bob = Math.sin(time * 3.5) * 2.5;
    px(ctx, cx - 7, cy - 39 + bob, 14, 7, 'rgba(12,10,16,0.85)');
    px(ctx, cx - 5, cy - 36 + bob, 2, 2, PAL.gold3);
    px(ctx, cx - 1, cy - 36 + bob, 2, 2, PAL.gold3);
    px(ctx, cx + 3, cy - 36 + bob, 2, 2, PAL.gold3);
  }

  return {
    S, PAL, px, getRoomBackground, drawZones, drawSister, drawEnemy, drawShrine,
    drawPillar, drawPew, drawSwitch, drawKey, drawNpc
  };
})();
