(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const mmCanvas = document.getElementById('minimap');
  const mmCtx = mmCanvas.getContext('2d');
  const audio = new DarkAudio();

  const { RW, RH, WALL, DOOR_W, DOOR_H, createRooms } = window.Stage1Map;
  const { S, PAL, px, getRoomBackground, drawSister, drawEnemy, drawShrine, drawPillar, drawPew, drawSwitch, drawKey } = window.Sprites;

  const SAVE_KEY = 'monobraid_stage1_v1';
  const rooms = createRooms();

  // Persistent world progress
  let world = {
    visited: { '2,3': true },
    collected: {},       // item ids
    switches: {},        // sw1, sw2, shortcut
    unlockedDoors: {},   // 'iron', 'silver'
    bossDefeated: false,
    bossTailOffered: false,
    heldBossTail: false,
    deaths: 0,
    graceClaimedStages: {}, // e.g. { stage1: true } — once per stage!
    lastShrineRoom: '2,3',
    lastShrinePos: { x: 120, y: 215 }
  };

  let ponyEvoStatus = null; // { found, level, stage, evolutionType, bonus }

  let player = {
    roomKey: '2,3',
    x: 120, y: 215, r: 6, angle: -Math.PI / 2,
    hp: 85, maxHp: 85, st: 60, maxSt: 60,
    atk: 20, level: 1, shards: 15,
    state: 'idle', t: 0, dur: 0, charge: 0,
    inv: 0, vx: 0, vy: 0, hitIds: new Set(),
    afterimages: [],
    moving: false, walkPhase: 0,
    poisonTimer: 0
  };

  let bloodstain = null; // { roomKey, x, y, amount }
  let activeEnemies = [];
  let drops = [];        // current room drops
  let shockwaves = [];   // expanding bell shockwave rings
  let arrows = [];       // wall arrow trap projectiles
  let poisonClouds = []; // lingering toxic clouds from poisoner enemies
  let trapTimers = [];   // per-room trap cooldown states
  let particles = [];
  let dmgNums = [];      // floating damage numbers
  let bossLocked = false;
  let transition = null; // { fromKey, toKey, dir, t, dur }
  let modalOpen = false;
  let titleOpen = true;
  let time = 0, shake = 0, hitstop = 0, bannerT = 0, toastT = 0;

  // Ash motes
  const ash = Array.from({ length: 24 }, () => ({
    x: Math.random() * RW, y: Math.random() * RH,
    vx: -4 - Math.random() * 6, vy: 4 + Math.random() * 8
  }));

  function applySaveData(s) {
    if (!s) return;
    if (s.world) Object.assign(world, s.world);
    if (s.player) {
      player.maxHp = s.player.maxHp || 85; player.hp = player.maxHp;
      player.maxSt = s.player.maxSt || 60; player.st = player.maxSt;
      player.atk = s.player.atk || 20; player.level = s.player.level || 1;
      player.shards = s.player.shards ?? 15;
    }
    player.roomKey = world.lastShrineRoom || '2,3';
    player.x = world.lastShrinePos?.x || 120;
    player.y = world.lastShrinePos?.y || 215;
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      applySaveData(JSON.parse(raw));
    } catch {}
  }

  function buildSavePayload() {
    return {
      world,
      player: {
        maxHp: player.maxHp, maxSt: player.maxSt,
        atk: player.atk, level: player.level, shards: player.shards
      }
    };
  }

  function saveGame() {
    const payload = buildSavePayload();
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {}
    if (window.CloudSave && window.CloudSave.getUser()) {
      window.CloudSave.uploadCloudSave(payload).catch(err => {
        console.warn('Cloud save failed:', err);
      });
    }
  }

  // Spawn enemies for a room
  function enterRoom(roomKey, fromBossLockCheck = true) {
    player.roomKey = roomKey;
    world.visited[roomKey] = true;
    const room = rooms[roomKey];
    drops = [];
    shockwaves = [];
    arrows = [];
    poisonClouds = [];
    particles = [];
    activeEnemies = [];
    trapTimers = (room.traps || []).map(tr => ({ ...tr, timer: tr.offset || 0 }));

    document.getElementById('room-toast').textContent = room.name;

    // Spawn enemies (skip boss if already defeated)
    room.enemies.forEach((def, idx) => {
      if (def.kind === 'boss' && world.bossDefeated) return;
      activeEnemies.push(createEnemyInstance(def, idx + 1));
    });

    // Lock doors in Boss Room if Boss is alive!
    if (fromBossLockCheck && room.isBossRoom && !world.bossDefeated) {
      bossLocked = true;
      audio.bellToll();
      audio.setBgm('boss');
      showBanner('鐘守の双尾司祭', '至聖所の鉄扉が閉ざされた — 逃げ場はない', '#b82538', 2.4);
    } else {
      bossLocked = false;
      if (!titleOpen) audio.setBgm('explore');
    }
    renderMinimap();
  }

  function createEnemyInstance(def, id) {
    if (def.kind === 'boss') {
      return {
        id, boss: true, kind: 'boss',
        x: def.x, y: def.y, r: 12,
        hp: 340, maxHp: 340, atk: 26, spd: 34,
        ang: Math.PI / 2, st: 'idle', t: 0, cd: 1.1,
        pat: 'whip', windupDur: 0.62, flash: 0, kx: 0, ky: 0,
        drop: 120, ph: 0, dashVx: 0, dashVy: 0
      };
    }
    const stats = {
      cultist: { r: 7, hp: 62, atk: 16, spd: 32, drop: 18 },
      crawler: { r: 6, hp: 44, atk: 13, spd: 48, drop: 14 },
      acolyte: { r: 7, hp: 56, atk: 18, spd: 24, drop: 24 },
      poisoner: { r: 7, hp: 54, atk: 12, spd: 28, drop: 22 }
    }[def.kind] || { r: 7, hp: 60, atk: 16, spd: 30, drop: 16 };
    return {
      id, boss: false, kind: def.kind,
      x: def.x, y: def.y, r: stats.r,
      hp: stats.hp, maxHp: stats.hp, atk: stats.atk, spd: stats.spd,
      ang: Math.PI / 2, st: 'idle', t: 0, cd: 0.7 + Math.random() * 0.6,
      pat: def.kind === 'acolyte' ? 'bell' : (def.kind === 'poisoner' ? 'poison' : 'whip'),
      windupDur: def.kind === 'acolyte' ? 0.72 : (def.kind === 'poisoner' ? 0.62 : 0.48),
      flash: 0, kx: 0, ky: 0, drop: stats.drop, ph: Math.random() * 6
    };
  }

  loadSave();
  enterRoom(player.roomKey, false);

  // ===== ONE-HAND GESTURE CONTROLS (Prototype B) + Keyboard =====
  let touch = null;
  let moveVec = { x: 0, y: 0 };
  const keys = {};

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * RW,
      y: ((clientY - rect.top) / rect.height) * RH
    };
  }

  canvas.addEventListener('pointerdown', e => {
    if (modalOpen || transition) return;
    audio.init();
    const p = toLogical(e.clientX, e.clientY);
    touch = { id: e.pointerId, sx: p.x, sy: p.y, cx: p.x, cy: p.y, t0: performance.now(), moved: false, charging: false };
  });

  canvas.addEventListener('pointermove', e => {
    if (!touch || e.pointerId !== touch.id) return;
    const p = toLogical(e.clientX, e.clientY);
    touch.cx = p.x; touch.cy = p.y;
    const dx = touch.cx - touch.sx, dy = touch.cy - touch.sy;
    const d = Math.hypot(dx, dy);
    if (d > 8 && !touch.charging) {
      touch.moved = true;
      const mag = Math.min(1, d / 32);
      moveVec.x = (dx / d) * mag;
      moveVec.y = (dy / d) * mag;
    }
  });

  function onPtrEnd(e) {
    if (!touch || e.pointerId !== touch.id) return;
    const dtMs = performance.now() - touch.t0;
    const dx = touch.cx - touch.sx, dy = touch.cy - touch.sy;
    const d = Math.hypot(dx, dy);

    if (touch.charging) {
      releaseSpin();
    } else if (d > 22 && dtMs < 230) {
      doDodge(Math.atan2(dy, dx));
    } else if (!touch.moved && dtMs < 250) {
      doBowSlam(touch.sx, touch.sy);
    }
    touch = null; moveVec.x = 0; moveVec.y = 0;
  }
  canvas.addEventListener('pointerup', onPtrEnd);
  canvas.addEventListener('pointercancel', onPtrEnd);

  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (modalOpen || transition) return;
    if (e.code === 'KeyJ') doBowSlam();
    if (e.code === 'KeyK' && player.state === 'idle') startCharge();
    if (e.code === 'Space') doDodge(player.angle);
    if (e.code === 'KeyE') triggerContextAction();
  });
  window.addEventListener('keyup', e => {
    keys[e.code] = false;
    if (e.code === 'KeyK' && player.state === 'charge') releaseSpin();
  });

  function doBowSlam(tx, ty) {
    if (player.state !== 'idle' || player.st < 18) return;
    player.st -= 18;
    player.state = 'bow'; player.t = 0; player.dur = 0.30;
    player.hitIds.clear();
    const near = nearestEnemy(92);
    if (near) player.angle = Math.atan2(near.y - player.y, near.x - player.x);
    else if (tx !== undefined) player.angle = Math.atan2(ty - player.y, tx - player.x);
    audio.bowSlam();
  }

  function startCharge() {
    if (player.state !== 'idle' || player.st < 26) return;
    player.state = 'charge'; player.charge = 0;
  }

  function releaseSpin() {
    if (player.state !== 'charge') return;
    if (player.charge < 0.22) { player.state = 'idle'; doBowSlam(); return; }
    player.st = Math.max(0, player.st - 34);
    player.state = 'spin'; player.t = 0; player.dur = 0.42;
    player.inv = Math.max(player.inv, 0.22);
    player.hitIds.clear();
    audio.spinAttack();
    burst(player.x, player.y, PAL.gold2, 12, 65);
    burst(player.x, player.y, PAL.crimson2, 8, 55);
  }

  function doDodge(ang) {
    if ((player.state !== 'idle' && player.state !== 'charge') || player.st < 18) return;
    player.st -= 18;
    player.state = 'dodge'; player.t = 0; player.dur = 0.22;
    player.inv = 0.28; player.angle = ang;
    player.vx = Math.cos(ang) * 195; player.vy = Math.sin(ang) * 195;
    audio.dodge();
  }

  function nearestEnemy(maxD) {
    let best = null, bd = maxD;
    for (const en of activeEnemies) {
      if (en.hp <= 0) continue;
      const d = Math.hypot(en.x - player.x, en.y - player.y);
      if (d < bd) { bd = d; best = en; }
    }
    return best;
  }

  // ===== UI HOOKS =====
  const hpFill = document.getElementById('hp-fill');
  const stFill = document.getElementById('st-fill');
  const lvVal = document.getElementById('lv-val');
  const shardsVal = document.getElementById('shards-val');
  const keysRow = document.getElementById('keys-row');
  const bossHud = document.getElementById('boss-hud');
  const bossFill = document.getElementById('boss-fill');
  const actionBtn = document.getElementById('action-btn');
  const infoToast = document.getElementById('info-toast');
  const banner = document.getElementById('banner');
  const modal = document.getElementById('modal');

  // (btn-mute handler bound above)

  function formatGraceSummary(b) {
    const parts = [];
    if (b.shards) parts.push(`髪束+${b.shards}`);
    if (b.maxHp) parts.push(`HP+${b.maxHp}`);
    if (b.maxSt) parts.push(`ST+${b.maxSt}`);
    if (b.atk) parts.push(`髪力+${b.atk}`);
    return parts.join(' ');
  }

  function claimStageGrace() {
    if (!ponyEvoStatus || !ponyEvoStatus.found || !ponyEvoStatus.bonus) return;
    if (!world.graceClaimedStages) world.graceClaimedStages = {};
    if (world.graceClaimedStages.stage1) return;

    const b = ponyEvoStatus.bonus;
    player.shards += (b.shards || 0);
    player.maxHp += (b.maxHp || 0); player.hp = Math.min(player.maxHp, player.hp + (b.maxHp || 0));
    player.maxSt += (b.maxSt || 0); player.st = Math.min(player.maxSt, player.st + (b.maxSt || 0));
    player.atk += (b.atk || 0);

    world.graceClaimedStages.stage1 = true;
    saveGame();
    audio.shrineChime();
    const sh = rooms[player.roomKey].shrine;
    if (sh) burst(sh.x, sh.y, PAL.gold3, 24, 80);
    document.getElementById('m-msg').textContent = `女神の恩寵を授かった（${formatGraceSummary(b)}）`;
    refreshModal();
  }

  // Intro Notice Overlay (first tap unlocks browser audio & starts OP BGM!)
  const introNotice = document.getElementById('intro-notice');
  if (introNotice) {
    introNotice.addEventListener('pointerdown', () => {
      audio.init();
      audio.setBgm('title');
      introNotice.classList.add('hidden');
    }, { once: true });
  }

  // Title / TOP Screen hooks
  const titleScreen = document.getElementById('title-screen');
  const btnStart = document.getElementById('btn-start');
  const btnTitleAuth = document.getElementById('btn-title-auth');
  if (localStorage.getItem(SAVE_KEY)) {
    btnStart.textContent = '巡礼を再開する';
  }
  btnStart.onclick = () => {
    audio.init();
    audio.shrineChime();
    audio.setBgm('explore');
    titleOpen = false;
    titleScreen.classList.add('hidden');
  };

  document.getElementById('btn-mute').onclick = e => {
    audio.setMuted(!audio.muted);
    e.target.textContent = audio.muted ? '音OFF' : '音ON';
  };
  // Firebase Google Login + Cloudflare D1 Cloud Save binding
  const btnAuth = document.getElementById('btn-auth');
  function initCloudAuthUI() {
    if (!window.CloudSave) { setTimeout(initCloudAuthUI, 150); return; }
    window.CloudSave.onChange(({ user, status, save, ponyEvo }) => {
      if (user) {
        const shortName = (user.displayName || user.email || 'User').slice(0, 7);
        btnAuth.textContent = status === 'syncing' ? `☁保存中` : `☁${shortName}`;
        btnAuth.title = 'クリックでログアウト';
        if (btnTitleAuth) btnTitleAuth.textContent = `☁ ログイン中: ${shortName}`;
      } else {
        btnAuth.textContent = 'Googleログイン';
        btnAuth.title = 'Googleでログインしてクラウド保存';
        if (btnTitleAuth) btnTitleAuth.textContent = 'Googleでログイン（クラウド保存）';
      }
      if (status === 'cloud_loaded') {
        if (save) {
          applySaveData(save);
          enterRoom(player.roomKey, false);
          btnStart.textContent = '巡礼を再開する';
          showToast('クラウドから進行データを読み込みました', 2.4);
        }
        if (ponyEvo) {
          ponyEvoStatus = ponyEvo;
          if (ponyEvo.found) {
            showToast(`女神の信仰レベル Lv.${ponyEvo.level} を確認（祠で恩寵を受取可能）`, 3.2);
          }
        }
      }
    });
    const handleAuthClick = async () => {
      if (window.CloudSave.getUser()) {
        if (confirm('Googleアカウントからログアウトしますか？')) {
          await window.CloudSave.logout();
          showToast('ログアウトしました（ローカル保存に切替）', 2.2);
        }
      } else {
        try {
          await window.CloudSave.loginWithGoogle();
        } catch (err) {
          showToast(err.message || 'ログインに失敗しました', 3.0);
        }
      }
    };
    btnAuth.onclick = handleAuthClick;
    if (btnTitleAuth) btnTitleAuth.onclick = handleAuthClick;
  }
  initCloudAuthUI();

  let mmExpanded = false;
  mmCanvas.onclick = () => {
    mmExpanded = !mmExpanded;
    mmCanvas.style.width = mmExpanded ? '130px' : '78px';
    mmCanvas.style.height = mmExpanded ? '106px' : '64px';
  };

  actionBtn.onclick = () => triggerContextAction();
  document.getElementById('m-close').onclick = () => { modalOpen = false; modal.classList.remove('open'); };

  function showToast(msg, dur = 2.0) {
    infoToast.textContent = msg;
    infoToast.classList.add('show');
    toastT = dur;
  }
  function showBanner(h, p, col = '#b82538', dur = 2.6) {
    document.getElementById('banner-h').textContent = h;
    document.getElementById('banner-h').style.color = col;
    document.getElementById('banner-p').textContent = p;
    banner.classList.add('show');
    bannerT = dur;
  }

  const loreModal = document.getElementById('lore-modal');
  const clearModal = document.getElementById('clear-modal');
  document.getElementById('lore-close').onclick = () => { modalOpen = false; loreModal.classList.remove('open'); };
  document.getElementById('clear-continue').onclick = () => { modalOpen = false; clearModal.classList.remove('open'); };

  function openClearModal() {
    modalOpen = true;
    document.getElementById('cl-lv').textContent = `Lv.${player.level}`;
    document.getElementById('cl-rooms').textContent = `${Object.keys(world.visited).length} / 20`;
    document.getElementById('cl-deaths').textContent = `${world.deaths || 0}`;
    document.getElementById('cl-grace').textContent = (world.graceClaimedStages && world.graceClaimedStages.stage1) ? '使用済' : '未使用';
    clearModal.classList.add('open');
  }

  function getContextAction() {
    const room = rooms[player.roomKey];
    if (room.shrine && Math.hypot(player.x - room.shrine.x, player.y - room.shrine.y) < 34) {
      return { type: 'shrine', shrine: room.shrine };
    }
    if (room.sw && !world.switches[room.sw.id] && Math.hypot(player.x - room.sw.x, player.y - room.sw.y) < 26) {
      return { type: 'switch', sw: room.sw };
    }
    if (room.lore && Math.hypot(player.x - room.lore.x, player.y - room.lore.y) < 24) {
      return { type: 'lore', lore: room.lore };
    }
    return null;
  }

  function triggerContextAction() {
    const act = getContextAction();
    if (!act) return;
    if (act.type === 'shrine') {
      openShrineModal(act.shrine);
    } else if (act.type === 'lore') {
      modalOpen = true;
      audio.shrineChime();
      document.getElementById('lore-title').textContent = act.lore.title;
      document.getElementById('lore-body').textContent = act.lore.text;
      loreModal.classList.add('open');
    } else if (act.type === 'switch') {
      world.switches[act.sw.id] = true;
      audio.shrineChime();
      burst(act.sw.x, act.sw.y, PAL.gold2, 16, 65);
      if (act.sw.id === 'shortcut') {
        showToast('中央身廊へのショートカット鉄格子が開いた！', 2.6);
      } else {
        const both = world.switches.sw1 && world.switches.sw2;
        showToast(both ? '遠くで銀の宝室の封印が解ける音が響いた！' : `${act.sw.label}を起動した（残り1つ）`, 2.8);
      }
      saveGame();
      renderMinimap();
    }
  }

  function lvCost() { return 20 + (player.level - 1) * 18; }
  function saveCost() { return 10 + (player.level - 1) * 9; }
  function refreshModal() {
    document.getElementById('m-shards').textContent = player.shards;
    document.getElementById('m-lv').textContent = player.level;
    const c = lvCost();
    const sc = saveCost();
    document.getElementById('c-save').textContent = `髪束 ${sc}`;
    document.getElementById('m-save').disabled = player.shards < sc;
    for (const k of ['hp', 'st', 'atk']) {
      document.getElementById(`c-${k}`).textContent = `髪束 ${c}`;
      document.getElementById(`m-${k}`).disabled = player.shards < c;
    }
    const graceBtn = document.getElementById('m-grace');
    if (ponyEvoStatus && ponyEvoStatus.found && ponyEvoStatus.bonus) {
      const claimed = !!(world.graceClaimedStages && world.graceClaimedStages.stage1);
      graceBtn.style.display = 'flex';
      graceBtn.disabled = claimed;
      document.getElementById('lbl-grace').textContent = claimed
        ? '女神の恩寵（受取済）'
        : '女神の恩寵を受け取る';
      document.getElementById('val-grace').textContent = formatGraceSummary(ponyEvoStatus.bonus);
    } else {
      graceBtn.style.display = 'none';
    }
    document.getElementById('m-offer').style.display = world.heldBossTail ? 'flex' : 'none';
  }

  function openShrineModal(shrine) {
    modalOpen = true;
    audio.shrineChime();
    document.getElementById('m-title').textContent = `女神の祠 — ${shrine.label}`;
    const evoNote = (ponyEvoStatus && ponyEvoStatus.found)
      ? `女神の信仰レベル: Lv.${ponyEvoStatus.level}（${ponyEvoStatus.bonus?.label || ''}）`
      : '冷たい石像の女神が、ただ一本の束縛を強いている…';
    document.getElementById('m-msg').textContent = evoNote;
    refreshModal();
    modal.classList.add('open');
  }

  document.getElementById('m-save').onclick = () => {
    const sc = saveCost();
    if (player.shards < sc) return;
    player.shards -= sc;
    player.hp = player.maxHp; player.st = player.maxSt;
    player.poisonTimer = 0;
    const room = rooms[player.roomKey];
    world.lastShrineRoom = player.roomKey;
    world.lastShrinePos = { x: room.shrine.x, y: room.shrine.y + 34 };
    saveGame();
    audio.shrineChime();
    document.getElementById('m-msg').textContent = '髪束を捧げ記録を刻んだ。聖堂の異端者たちが蘇る…';
    refreshModal();
  };

  function upgradeStat(k) {
    const c = lvCost();
    if (player.shards < c) return;
    player.shards -= c; player.level++;
    if (k === 'hp') { player.maxHp += 10; player.hp = player.maxHp; }
    if (k === 'st') { player.maxSt += 6; player.st = player.maxSt; }
    if (k === 'atk') { player.atk += 3; }
    saveGame(); audio.shrineChime();
    document.getElementById('m-msg').textContent = 'ポニーテールに冷たく重い神威が宿った。';
    refreshModal();
  }
  document.getElementById('m-hp').onclick = () => upgradeStat('hp');
  document.getElementById('m-st').onclick = () => upgradeStat('st');
  document.getElementById('m-atk').onclick = () => upgradeStat('atk');
  document.getElementById('m-grace').onclick = () => claimStageGrace();

  document.getElementById('m-offer').onclick = () => {
    if (!world.heldBossTail) return;
    world.heldBossTail = false;
    world.bossTailOffered = true;
    saveGame();
    modalOpen = false; modal.classList.remove('open');
    audio.severTail();
    const sh = rooms[player.roomKey].shrine;
    if (sh) burst(sh.x, sh.y, PAL.gold2, 32, 95);
    openClearModal();
  };

  function burst(x, y, col, n, spd) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.3 + Math.random() * 0.7) * spd;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.28 + Math.random() * 0.25, col });
    }
  }

  // ===== DOOR LOGIC & COLLISIONS =====
  function isDoorPassable(doorType) {
    if (!doorType) return false;
    if (bossLocked) return false;
    if (doorType === 'open') return true;
    if (doorType === 'iron') return !!world.unlockedDoors.iron;
    if (doorType === 'silver') return !!world.unlockedDoors.silver;
    if (doorType === 'switch') return !!(world.switches.sw1 && world.switches.sw2);
    if (doorType === 'short') return !!world.switches.shortcut;
    return false;
  }

  function tryUnlockOrNotify(doorType) {
    if (bossLocked) { showToast('ボス戦中は扉が閉ざされている！', 1.5); return false; }
    if (doorType === 'iron') {
      if (world.collected.ironKey) {
        world.unlockedDoors.iron = true;
        audio.shrineChime();
        showToast('錆びた鉄鍵で東翼の扉を開いた！', 2.2);
        saveGame(); renderMinimap();
        return true;
      }
      showToast('錆びた鉄鍵が必要だ（西の地下礼拝所を探せ）', 1.8);
      return false;
    }
    if (doorType === 'silver') {
      if (world.collected.silverKey) {
        world.unlockedDoors.silver = true;
        audio.shrineChime();
        showToast('聖堂の銀鍵で至聖所の扉を開いた！', 2.4);
        saveGame(); renderMinimap();
        return true;
      }
      showToast('聖堂の銀鍵が必要だ（東翼の封印を解け）', 1.8);
      return false;
    }
    if (doorType === 'switch') {
      showToast('東翼の2つの共鳴スイッチを押せば開くようだ', 1.8);
      return false;
    }
    if (doorType === 'short') {
      showToast('反対側（鐘楼の祠）のレバーで開く鉄格子だ', 1.8);
      return false;
    }
    return false;
  }

  function resolveRoomObstacles(ent, room) {
    const obstacles = [...room.pillars, ...room.pews];
    if (room.shrine) {
      obstacles.push({ x: room.shrine.x - 11, y: room.shrine.y - 6, w: 22, h: 14 });
    }
    for (const o of obstacles) {
      const cx = Math.max(o.x, Math.min(ent.x, o.x + o.w));
      const cy = Math.max(o.y, Math.min(ent.y, o.y + o.h));
      const dx = ent.x - cx, dy = ent.y - cy;
      const d = Math.hypot(dx, dy);
      if (d < ent.r) {
        const push = ent.r - d;
        const nx = d > 0.001 ? dx / d : 0;
        const ny = d > 0.001 ? dy / d : 1;
        ent.x += nx * push;
        ent.y += ny * push;
      }
    }
  }

  function checkPlayerRoomBoundsAndDoors() {
    const room = rooms[player.roomKey];
    const inH = Math.abs(player.x - RW / 2) < DOOR_W / 2 - 4;
    const inV = Math.abs(player.y - RH / 2) < DOOR_H / 2 - 4;

    // North door
    if (player.y < WALL + player.r) {
      if (inH && room.doors.n) {
        if (isDoorPassable(room.doors.n) || tryUnlockOrNotify(room.doors.n)) {
          if (player.y < 10) startScrollTransition('n');
          return;
        }
      }
      player.y = WALL + player.r;
    }
    // South door
    if (player.y > RH - WALL - player.r) {
      if (inH && room.doors.s) {
        if (isDoorPassable(room.doors.s) || tryUnlockOrNotify(room.doors.s)) {
          if (player.y > RH - 10) startScrollTransition('s');
          return;
        }
      }
      player.y = RH - WALL - player.r;
    }
    // West door
    if (player.x < WALL + player.r) {
      if (inV && room.doors.w) {
        if (isDoorPassable(room.doors.w) || tryUnlockOrNotify(room.doors.w)) {
          if (player.x < 10) startScrollTransition('w');
          return;
        }
      }
      player.x = WALL + player.r;
    }
    // East door
    if (player.x > RW - WALL - player.r) {
      if (inV && room.doors.e) {
        if (isDoorPassable(room.doors.e) || tryUnlockOrNotify(room.doors.e)) {
          if (player.x > RW - 10) startScrollTransition('e');
          return;
        }
      }
      player.x = RW - WALL - player.r;
    }
  }

  function startScrollTransition(dir) {
    const cur = rooms[player.roomKey];
    const dxy = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[dir];
    const nextKey = `${cur.gx + dxy[0]},${cur.gy + dxy[1]}`;
    if (!rooms[nextKey]) return;
    transition = { fromKey: player.roomKey, toKey: nextKey, dir, t: 0, dur: 0.36 };
    touch = null; moveVec.x = 0; moveVec.y = 0;
  }

  const titleAshCanvas = document.getElementById('title-ash');
  const titleAshCtx = titleAshCanvas ? titleAshCanvas.getContext('2d') : null;
  function renderTitleAsh(dt) {
    if (!titleAshCtx) return;
    titleAshCtx.clearRect(0, 0, 240, 384);
    for (const a of ash) {
      a.x += a.vx * dt * 0.7; a.y += a.vy * dt * 0.7;
      if (a.x < 0) a.x = 240;
      if (a.y > 384) a.y = 0;
      titleAshCtx.fillStyle = (a.x % 3 < 1) ? 'rgba(222,194,133,0.45)' : 'rgba(216,207,196,0.32)';
      titleAshCtx.fillRect(Math.round(a.x), Math.round(a.y), 2, 2);
    }
  }

  // ===== MAIN LOOP =====
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (titleOpen) renderTitleAsh(dt);
    if (!modalOpen && !titleOpen) update(dt);
    render();
    requestAnimationFrame(loop);
  }

  function update(dt) {
    time += dt;
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) banner.classList.remove('show'); }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) infoToast.classList.remove('show'); }

    // Smooth Zelda screen-to-screen scroll transition
    if (transition) {
      transition.t += dt;
      if (transition.t >= transition.dur) {
        const { toKey, dir } = transition;
        transition = null;
        if (dir === 'n') { player.x = RW / 2; player.y = RH - WALL - 14; }
        if (dir === 's') { player.x = RW / 2; player.y = WALL + 14; }
        if (dir === 'w') { player.x = RW - WALL - 14; player.y = RH / 2; }
        if (dir === 'e') { player.x = WALL + 14; player.y = RH / 2; }
        enterRoom(toKey, true);
      }
      return;
    }

    if (hitstop > 0) { hitstop -= dt; return; }
    if (shake > 0) shake = Math.max(0, shake - dt * 22);

    // Hold-in-place -> Start Charge
    if (touch && !touch.moved && !touch.charging && player.state === 'idle') {
      if (performance.now() - touch.t0 > 205) {
        touch.charging = true;
        startCharge();
      }
    }

    updatePlayer(dt);
    updateEnemies(dt);
    updateShockwaves(dt);
    updateTrapsAndHazards(dt);
    updateItemsAndDrops(dt);
    updateParticles(dt);
    updateHUD();
  }

  function updatePlayer(dt) {
    if (player.inv > 0) player.inv -= dt;
    for (let i = player.afterimages.length - 1; i >= 0; i--) {
      player.afterimages[i].a -= dt * 4;
      if (player.afterimages[i].a <= 0) player.afterimages.splice(i, 1);
    }

    let mx = moveVec.x, my = moveVec.y;
    if (keys['KeyW'] || keys['ArrowUp']) my -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) my += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }

    if (player.state === 'dead') {
      player.t += dt;
      if (player.t > 2.2) {
        player.hp = player.maxHp; player.st = player.maxSt;
        player.poisonTimer = 0;
        player.state = 'idle';
        player.x = world.lastShrinePos.x;
        player.y = world.lastShrinePos.y;
        enterRoom(world.lastShrineRoom, false);
      }
      return;
    }

    // Poison DoT gradual HP drain!
    if (player.poisonTimer > 0 && player.state !== 'dead') {
      player.poisonTimer = Math.max(0, player.poisonTimer - dt);
      player.hp = Math.max(0, player.hp - 3.6 * dt);
      if (Math.random() < dt * 7) {
        particles.push({
          x: player.x + (Math.random() - 0.5) * 10, y: player.y - 6,
          vx: (Math.random() - 0.5) * 10, vy: -14 - Math.random() * 10,
          life: 0.35, col: '#63a845'
        });
      }
      if (player.hp <= 0) {
        player.poisonTimer = 0;
        damagePlayer(1); // triggers normal death & bloodstain flow
        return;
      }
    }

    player.moving = false;
    if (player.state === 'idle') {
      player.x += mx * 78 * dt; player.y += my * 78 * dt;
      if (len > 0.1) {
        player.angle = Math.atan2(my, mx);
        player.moving = true;
        const prevStep = Math.floor(player.walkPhase / Math.PI);
        player.walkPhase += dt * 11.5 * Math.min(1, len);
        const curStep = Math.floor(player.walkPhase / Math.PI);
        if (curStep > prevStep) {
          audio.footstep(curStep);
          // Tiny footstep dust puff at boots!
          particles.push({
            x: player.x + (Math.random() - 0.5) * 4, y: player.y + 4,
            vx: -mx * 14 + (Math.random() - 0.5) * 8, vy: -my * 14 - 4,
            life: 0.22, col: 'rgba(180,170,160,0.45)'
          });
        }
      }
      player.st = Math.min(player.maxSt, player.st + 26 * dt);
    } else if (player.state === 'charge') {
      const prev = Math.floor(player.charge * 4);
      player.charge = Math.min(1, player.charge + dt * 1.25);
      if (Math.floor(player.charge * 4) > prev) audio.chargeTick(player.charge);
    } else if (player.state === 'bow') {
      player.t += dt;
      const p = player.t / player.dur;
      if (p < 0.32) {
        player.x += Math.cos(player.angle) * 52 * dt;
        player.y += Math.sin(player.angle) * 52 * dt;
      }
      if (p > 0.20 && p < 0.68) {
        hitEnemies(player.x + Math.cos(player.angle) * 19, player.y + Math.sin(player.angle) * 19, 17, player.atk, 65);
      }
      if (player.t >= player.dur) player.state = 'idle';
    } else if (player.state === 'spin') {
      player.t += dt;
      const p = player.t / player.dur;
      if (p > 0.08 && p < 0.85) {
        const dmg = Math.round(player.atk * (1.4 + player.charge * 0.7));
        hitEnemies(player.x, player.y, 30, dmg, 100);
      }
      if (player.t >= player.dur) player.state = 'idle';
    } else if (player.state === 'dodge') {
      player.t += dt;
      player.x += player.vx * dt; player.y += player.vy * dt;
      player.afterimages.push({ x: player.x, y: player.y, a: 0.65 });
      if (player.t >= player.dur) player.state = 'idle';
    } else if (player.state === 'hurt') {
      player.t += dt;
      if (player.t >= 0.2) player.state = 'idle';
    }

    resolveRoomObstacles(player, rooms[player.roomKey]);
    checkPlayerRoomBoundsAndDoors();
  }

  function hitEnemies(hx, hy, hr, dmg, kb) {
    for (const en of activeEnemies) {
      if (en.hp <= 0 || player.hitIds.has(en.id)) continue;
      if (Math.hypot(en.x - hx, en.y - hy) < hr + en.r) {
        player.hitIds.add(en.id);
        en.hp -= dmg; en.flash = 0.14;
        const a = Math.atan2(en.y - player.y, en.x - player.x);
        const k = en.boss ? kb * 0.28 : kb;
        en.kx = Math.cos(a) * k; en.ky = Math.sin(a) * k;
        hitstop = 0.04; shake = en.boss ? 4.5 : 2.5;
        audio.hit();
        burst(en.x, en.y, PAL.crimson2, 10, 60);
        dmgNums.push({
          x: en.x + (Math.random() - 0.5) * 10, y: en.y - 16,
          vy: -26, text: `-${dmg}`, life: 0.68,
          col: player.state === 'spin' ? PAL.gold3 : PAL.bone4
        });
        if (en.boss && !en.phase2Triggered && en.hp > 0 && en.hp < en.maxHp * 0.55) {
          en.phase2Triggered = true;
          audio.bellToll();
          shake = 7;
          shockwaves.push({ x: en.x, y: en.y, r: 12, maxR: 135, speed: 92, atk: en.atk, hit: false });
          showToast('鐘守の双尾司祭が狂乱した…！', 2.4);
        }
        if (en.hp <= 0) handleEnemyDeath(en);
      }
    }
  }

  function handleEnemyDeath(en) {
    drops.push({ x: en.x, y: en.y, type: 'shard', amount: en.drop });
    burst(en.x, en.y, PAL.gold2, 12, 55);
    if (en.boss) {
      world.bossDefeated = true;
      bossLocked = false;
      audio.severTail();
      audio.setBgm('explore');
      drops.push({ x: en.x, y: en.y + 12, type: 'bossTail', amount: 1 });
      showBanner('双尾を断ち切った', '鐘守の双尾を拾い、南の《鐘楼の祠》へ捧げよ', '#dec285', 3.4);
      saveGame();
      renderMinimap();
    }
  }

  function updateEnemies(dt) {
    const room = rooms[player.roomKey];
    for (const en of activeEnemies) {
      if (en.hp <= 0) continue;
      const enraged = en.boss && en.hp < en.maxHp * 0.55;
      en.ph += dt * (en.st === 'windup' ? 14 : enraged ? 7.5 : 4.2);
      if (en.flash > 0) en.flash -= dt;
      en.x += en.kx * dt; en.y += en.ky * dt;
      en.kx *= Math.pow(0.01, dt); en.ky *= Math.pow(0.01, dt);

      const dx = player.x - en.x, dy = player.y - en.y;
      const dist = Math.hypot(dx, dy);

      if (en.st === 'idle') {
        en.cd -= dt;
        if (player.state !== 'dead') {
          en.ang = Math.atan2(dy, dx);
          const atkRange = en.boss ? 58 : (en.kind === 'acolyte' ? 92 : (en.kind === 'poisoner' ? 70 : 28));
          if (dist > atkRange) {
            const sp = enraged ? en.spd * 1.25 : en.spd;
            en.x += Math.cos(en.ang) * sp * dt;
            en.y += Math.sin(en.ang) * sp * dt;
          } else if (en.cd <= 0) {
            en.st = 'windup'; en.t = 0;
            if (en.boss) {
              const r = Math.random();
              if (r < 0.36) { en.pat = 'bell'; en.windupDur = 0.72; }
              else if (enraged && r < 0.72) { en.pat = 'pincer'; en.windupDur = 0.55; }
              else { en.pat = 'whip'; en.windupDur = 0.58; }
            } else if (en.kind === 'acolyte') {
              en.pat = 'bell'; en.windupDur = 0.75;
            } else if (en.kind === 'poisoner') {
              en.pat = 'poison'; en.windupDur = 0.62;
            } else {
              en.pat = 'whip'; en.windupDur = 0.48;
            }
          }
        }
      } else if (en.st === 'windup') {
        en.t += dt;
        if (en.t >= en.windupDur) {
          en.st = 'attack'; en.t = 0;
          if (en.pat === 'bell') {
            // Spawn expanding cursed bell shockwave ring!
            audio.shrineChime();
            shockwaves.push({
              x: en.x, y: en.y, r: 10, maxR: en.boss ? 128 : 78,
              speed: en.boss ? 86 : 68, atk: en.atk, hit: false
            });
          } else if (en.pat === 'poison') {
            // Spit lingering toxic cloud toward player!
            audio.bowSlam();
            const tx = en.x + Math.cos(en.ang) * Math.min(58, Math.max(24, dist));
            const ty = en.y + Math.sin(en.ang) * Math.min(58, Math.max(24, dist));
            poisonClouds.push({ x: tx, y: ty, r: 19, life: 4.0, maxLife: 4.0 });
            burst(tx, ty, '#63a845', 10, 42);
          } else if (en.pat === 'pincer') {
            en.dashVx = Math.cos(en.ang) * 145;
            en.dashVy = Math.sin(en.ang) * 145;
          } else {
            const reach = en.boss ? 26 : 16;
            const rad = en.boss ? 21 : 13;
            const hx = en.x + Math.cos(en.ang) * reach;
            const hy = en.y + Math.sin(en.ang) * reach;
            if (Math.hypot(player.x - hx, player.y - hy) < rad + player.r) {
              damagePlayer(en.atk);
            }
            burst(hx, hy, PAL.crimson2, 8, 45);
          }
        }
      } else if (en.st === 'attack') {
        en.t += dt;
        if (en.pat === 'pincer') {
          en.x += en.dashVx * dt; en.y += en.dashVy * dt;
          en.dashVx *= Math.pow(0.06, dt); en.dashVy *= Math.pow(0.06, dt);
          if (Math.hypot(player.x - en.x, player.y - en.y) < 22 + player.r) {
            damagePlayer(en.atk);
          }
        }
        const dur = en.pat === 'pincer' ? 0.42 : 0.28;
        if (en.t >= dur) {
          en.st = 'idle';
          en.cd = en.boss ? (en.pat === 'pincer' ? 1.15 : (enraged ? 0.85 : 1.1)) : 1.25;
        }
      }

      en.x = Math.max(WALL + en.r, Math.min(RW - WALL - en.r, en.x));
      en.y = Math.max(WALL + en.r, Math.min(RH - WALL - en.r, en.y));
      resolveRoomObstacles(en, room);
    }
  }

  function updateShockwaves(dt) {
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const s = shockwaves[i];
      s.r += s.speed * dt;
      // Ring hitbox (dodgeable with i-frames!)
      const d = Math.hypot(player.x - s.x, player.y - s.y);
      if (!s.hit && Math.abs(d - s.r) < 7) {
        s.hit = true;
        damagePlayer(s.atk);
      }
      if (s.r >= s.maxR) shockwaves.splice(i, 1);
    }
  }

  function updateTrapsAndHazards(dt) {
    const room = rooms[player.roomKey];
    const obstacles = [...room.pillars, ...room.pews];

    // 1. Wall Arrow Traps
    for (const tr of trapTimers) {
      tr.timer += dt;
      if (tr.timer >= tr.interval) {
        tr.timer -= tr.interval;
        let ax, ay, vx, vy;
        const spd = 148;
        if (tr.side === 'n') { ax = tr.pos; ay = WALL + 2; vx = 0; vy = spd; }
        else if (tr.side === 's') { ax = tr.pos; ay = RH - WALL - 2; vx = 0; vy = -spd; }
        else if (tr.side === 'w') { ax = WALL + 2; ay = tr.pos; vx = spd; vy = 0; }
        else { ax = RW - WALL - 2; ay = tr.pos; vx = -spd; vy = 0; }
        arrows.push({ x: ax, y: ay, vx, vy, ang: Math.atan2(vy, vx) });
        audio.dodge();
      }
    }

    // Move & collide arrows
    for (let i = arrows.length - 1; i >= 0; i--) {
      const a = arrows[i];
      a.x += a.vx * dt; a.y += a.vy * dt;
      let hitWall = a.x < WALL || a.x > RW - WALL || a.y < WALL || a.y > RH - WALL;
      if (!hitWall) {
        for (const o of obstacles) {
          if (a.x > o.x && a.x < o.x + o.w && a.y > o.y && a.y < o.y + o.h) {
            hitWall = true; break;
          }
        }
      }
      if (hitWall) {
        burst(a.x, a.y, PAL.bone2, 4, 35);
        arrows.splice(i, 1);
        continue;
      }
      if (player.state !== 'dead' && Math.hypot(player.x - a.x, player.y - a.y) < player.r + 5) {
        damagePlayer(15);
        arrows.splice(i, 1);
      }
    }

    // 2. Lingering Poison Clouds
    for (let i = poisonClouds.length - 1; i >= 0; i--) {
      const c = poisonClouds[i];
      c.life -= dt;
      if (player.state !== 'dead' && Math.hypot(player.x - c.x, player.y - c.y) < c.r + player.r) {
        if (player.poisonTimer <= 0) {
          showToast('毒に侵された！徐々にHPが減る（祠で治療可）', 2.4);
        }
        player.poisonTimer = Math.max(player.poisonTimer, 7.0);
      }
      if (c.life <= 0) poisonClouds.splice(i, 1);
    }
  }

  function damagePlayer(amt) {
    if (player.inv > 0 || player.state === 'dead') return;
    player.hp = Math.max(0, player.hp - amt);
    player.inv = 0.58; shake = 5.5;
    audio.playerHurt();
    burst(player.x, player.y, PAL.crimson2, 12, 55);
    dmgNums.push({ x: player.x, y: player.y - 16, vy: -22, text: `-${amt}`, life: 0.65, col: PAL.crimson4 });
    if (player.hp <= 0) {
      player.state = 'dead'; player.t = 0;
      world.deaths = (world.deaths || 0) + 1;
      if (player.shards > 0) {
        bloodstain = { roomKey: player.roomKey, x: player.x, y: player.y, amount: player.shards };
        player.shards = 0;
      }
      audio.death();
      renderMinimap();
      showBanner('YOU DIED', '髪束はその場に落ちた…\n最後に休んだ祠へ戻されます', '#9c2d3b', 2.2);
    } else {
      player.state = 'hurt'; player.t = 0;
    }
  }

  function updateItemsAndDrops(dt) {
    if (player.state === 'dead') return;
    const room = rooms[player.roomKey];
    // Room fixed item (Key or Shard Cache)
    if (room.item && !world.collected[room.item.id]) {
      if (Math.hypot(player.x - room.item.x, player.y - room.item.y) < 16) {
        world.collected[room.item.id] = true;
        audio.shrineChime();
        burst(room.item.x, room.item.y, PAL.gold2, 16, 65);
        if (room.item.type === 'ironKey') {
          showToast('【錆びた鉄鍵】を手に入れた！（東翼の扉が開く）', 3.0);
        } else if (room.item.type === 'silverKey') {
          showToast('【聖堂の銀鍵】を手に入れた！（至聖所の扉が開く）', 3.0);
        } else if (room.item.type === 'shards') {
          player.shards += room.item.amount;
          showToast(`大きな髪束（+${room.item.amount}）を得た`, 2.2);
        }
        saveGame(); renderMinimap();
      }
    }

    // Enemy drops
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      const dist = Math.hypot(player.x - d.x, player.y - d.y);
      if (dist < 42) { d.x += (player.x - d.x) * 6 * dt; d.y += (player.y - d.y) * 6 * dt; }
      if (dist < 12) {
        if (d.type === 'shard') {
          player.shards += d.amount;
          audio.shardPickup();
        } else if (d.type === 'bossTail') {
          world.heldBossTail = true;
          audio.shrineChime();
          showToast('【鐘守の双尾】を取得！南の祠で女神に捧げよ', 3.2);
          saveGame();
        }
        drops.splice(i, 1);
      }
    }

    // Bloodstain recovery
    if (bloodstain && bloodstain.roomKey === player.roomKey) {
      if (Math.hypot(player.x - bloodstain.x, player.y - bloodstain.y) < 14) {
        player.shards += bloodstain.amount;
        bloodstain = null;
        audio.shrineChime();
        renderMinimap();
        showToast('落とした髪束を回収した', 2.0);
      }
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9;
      p.life -= dt; if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = dmgNums.length - 1; i >= 0; i--) {
      const n = dmgNums[i];
      n.y += n.vy * dt; n.vy *= 0.94; n.life -= dt;
      if (n.life <= 0) dmgNums.splice(i, 1);
    }
    for (const a of ash) {
      a.x += a.vx * dt; a.y += a.vy * dt;
      if (a.x < 0) a.x = RW;
      if (a.y > RH) a.y = 0;
    }
  }

  function updateHUD() {
    hpFill.style.width = `${(player.hp / player.maxHp) * 100}%`;
    hpFill.classList.toggle('poisoned', player.poisonTimer > 0);
    stFill.style.width = `${(player.st / player.maxSt) * 100}%`;
    lvVal.textContent = player.level;
    shardsVal.textContent = player.shards;

    let kHtml = '';
    if (player.poisonTimer > 0) kHtml += '<span class="key-badge" style="border-color:#63a845;color:#9ef078;">毒</span>';
    if (world.collected.ironKey) kHtml += '<span class="key-badge">鉄鍵</span>';
    if (world.collected.silverKey) kHtml += '<span class="key-badge" style="border-color:#dcd3c7;color:#fff;">銀鍵</span>';
    if (world.heldBossTail) kHtml += '<span class="key-badge" style="border-color:#b82538;color:#f0a8b0;">ボスの双尾</span>';
    keysRow.innerHTML = kHtml;

    const boss = activeEnemies.find(e => e.boss && e.hp > 0);
    bossHud.style.opacity = boss ? '1' : '0';
    if (boss) bossFill.style.width = `${(boss.hp / boss.maxHp) * 100}%`;

    const act = getContextAction();
    if (act && player.state !== 'dead' && !modalOpen && !transition && !titleOpen) {
      actionBtn.style.display = 'block';
      actionBtn.textContent = act.type === 'shrine' ? `${act.shrine.label}に祈る`
        : act.type === 'lore' ? `${act.lore.title}を読む`
        : `${act.sw.label}を押す`;
    } else {
      actionBtn.style.display = 'none';
    }
  }

  // ===== RENDERING (480x768 fine pixel canvas, S=2 per world unit) =====
  function render() {
    ctx.fillStyle = PAL.void;
    ctx.fillRect(0, 0, RW * S, RH * S);

    ctx.save();
    if (shake > 0) {
      ctx.translate(Math.round((Math.random() - 0.5) * shake * S), Math.round((Math.random() - 0.5) * shake * S));
    }

    if (transition) {
      const p = transition.t / transition.dur;
      const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const ox = (transition.dir === 'e' ? -RW * ease : transition.dir === 'w' ? RW * ease : 0) * S;
      const oy = (transition.dir === 's' ? -RH * ease : transition.dir === 'n' ? RH * ease : 0) * S;
      const nx = (transition.dir === 'e' ? RW : transition.dir === 'w' ? -RW : 0) * S;
      const ny = (transition.dir === 's' ? RH : transition.dir === 'n' ? -RH : 0) * S;

      ctx.save(); ctx.translate(Math.round(ox), Math.round(oy));
      drawRoomBase(rooms[transition.fromKey], false);
      ctx.restore();

      ctx.save(); ctx.translate(Math.round(ox + nx), Math.round(oy + ny));
      drawRoomBase(rooms[transition.toKey], false);
      ctx.restore();
    } else {
      const room = rooms[player.roomKey];
      drawRoomBase(room, true);
      drawDynamicEntities(room);
      drawAtmosphericOverlay(room);
    }

    ctx.restore();
  }

  function drawRoomBase(room, drawLiveItems) {
    // Cached high-density stone masonry, cracks, moss, carpet filigree & brick walls
    ctx.drawImage(getRoomBackground(room, RW, RH, WALL), 0, 0);

    // Doors
    drawDoor(room.doors.n, 'n');
    drawDoor(room.doors.s, 's');
    drawDoor(room.doors.w, 'w');
    drawDoor(room.doors.e, 'e');

    // Flickering ornate wall sconces with warm glow
    const flk = Math.floor(time * 9) % 2;
    for (const [tx, ty] of [[42, WALL - 2], [RW - 42, WALL - 2], [42, RH - WALL + 2], [RW - 42, RH - WALL + 2]]) {
      const fx = tx * S, fy = ty * S;
      const g = ctx.createRadialGradient(fx, fy - 4, 2, fx, fy - 4, 34);
      g.addColorStop(0, 'rgba(227, 173, 91, 0.22)');
      g.addColorStop(1, 'rgba(227, 173, 91, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(fx, fy - 4, 34, 0, Math.PI * 2); ctx.fill();

      px(ctx, fx - 4, fy - 3, 8, 6, PAL.gold0);
      px(ctx, fx - 3, fy - 2, 6, 4, PAL.gold1);
      px(ctx, fx - 3, fy - 8 - flk * 2, 6, 6, '#b85c2e');
      px(ctx, fx - 2, fy - 9 - flk * 2, 4, 5, flk ? '#f2d085' : '#e39e4b');
    }

    // Pillars & Pews
    for (const p of room.pillars) drawPillar(ctx, p.x, p.y, p.w, p.h);
    for (const p of room.pews) drawPew(ctx, p.x, p.y, p.w, p.h);

    // Wall Arrow Trap Slits (glint red just before firing!)
    for (const tr of trapTimers) {
      const tx = (tr.side === 'w' ? WALL - 4 : tr.side === 'e' ? RW - WALL + 4 : tr.pos) * S;
      const ty = (tr.side === 'n' ? WALL - 4 : tr.side === 's' ? RH - WALL + 4 : tr.pos) * S;
      const aboutToFire = tr.interval - tr.timer < 0.45;
      px(ctx, tx - 6, ty - 6, 12, 12, PAL.stone4);
      px(ctx, tx - 3, ty - 3, 6, 6, aboutToFire ? PAL.crimson4 : PAL.void);
    }

    // Switch
    if (room.sw) drawSwitch(ctx, room.sw.x, room.sw.y, !!world.switches[room.sw.id]);

    // Lore Tablet
    if (room.lore) {
      const lx = Math.round(room.lore.x * S), ly = Math.round(room.lore.y * S);
      px(ctx, lx - 10, ly - 16, 20, 24, PAL.ink);
      px(ctx, lx - 8, ly - 14, 16, 20, PAL.stone3);
      px(ctx, lx - 6, ly - 12, 12, 16, PAL.stone4);
      px(ctx, lx - 4, ly - 8, 8, 2, PAL.gold2);
      px(ctx, lx - 4, ly - 4, 6, 2, PAL.gold1);
      px(ctx, lx - 4, ly, 8, 2, PAL.gold1);
    }

    // Shrine
    if (room.shrine) {
      drawShrine(ctx, room.shrine.x, room.shrine.y, time, world.lastShrineRoom === room.key);
    }

    // Collectible item
    if (drawLiveItems && room.item && !world.collected[room.item.id]) {
      if (room.item.type === 'ironKey' || room.item.type === 'silverKey') {
        drawKey(ctx, room.item.x, room.item.y, room.item.type === 'silverKey' ? 'silver' : 'iron', time);
      } else {
        const ix = room.item.x * S;
        const iy = (room.item.y + Math.sin(time * 4) * 2) * S;
        ctx.fillStyle = 'rgba(222,194,133,0.25)';
        ctx.beginPath(); ctx.arc(ix, iy, 16, 0, Math.PI * 2); ctx.fill();
        px(ctx, ix - 5, iy - 5, 10, 10, PAL.gold1);
        px(ctx, ix - 3, iy - 4, 6, 8, PAL.gold3);
        px(ctx, ix - 1, iy - 2, 2, 4, PAL.gold4);
      }
    }
  }

  function drawDoor(doorType, dir) {
    if (!doorType) return;
    const passable = isDoorPassable(doorType);
    const col = passable ? PAL.stone0
      : bossLocked ? PAL.crimson1
      : doorType === 'silver' ? PAL.bone2
      : doorType === 'iron' ? PAL.gold1
      : PAL.stone4;
    const ws = WALL * S, dw = DOOR_W * S, dh = DOOR_H * S, cw = RW * S, ch = RH * S;

    if (dir === 'n' || dir === 's') {
      const y = dir === 'n' ? 0 : ch - ws;
      px(ctx, cw / 2 - dw / 2, y, dw, ws, col);
      // Carved stone doorframe jambs
      px(ctx, cw / 2 - dw / 2 - 8, y, 8, ws, PAL.stone4);
      px(ctx, cw / 2 - dw / 2 - 6, y, 3, ws, PAL.stone5);
      px(ctx, cw / 2 + dw / 2, y, 8, ws, PAL.stone4);
      px(ctx, cw / 2 + dw / 2 + 2, y, 3, ws, PAL.stone5);
      if (!passable) {
        // Ornate wrought-iron cathedral portcullis bars
        px(ctx, cw / 2 - dw / 2, y + 6, dw, 3, PAL.ink);
        px(ctx, cw / 2 - dw / 2, y + ws - 9, dw, 3, PAL.ink);
        for (let bx = cw / 2 - dw / 2 + 8; bx < cw / 2 + dw / 2 - 4; bx += 12) {
          px(ctx, bx, y + 2, 4, ws - 4, PAL.ink);
          px(ctx, bx + 1, y + 2, 1, ws - 4, PAL.stone5);
        }
      }
    } else {
      const x = dir === 'w' ? 0 : cw - ws;
      px(ctx, x, ch / 2 - dh / 2, ws, dh, col);
      px(ctx, x, ch / 2 - dh / 2 - 8, ws, 8, PAL.stone4);
      px(ctx, x, ch / 2 - dh / 2 - 6, ws, 3, PAL.stone5);
      px(ctx, x, ch / 2 + dh / 2, ws, 8, PAL.stone4);
      px(ctx, x, ch / 2 + dh / 2 + 2, ws, 3, PAL.stone5);
      if (!passable) {
        px(ctx, x + 6, ch / 2 - dh / 2, 3, dh, PAL.ink);
        px(ctx, x + ws - 9, ch / 2 - dh / 2, 3, dh, PAL.ink);
        for (let by = ch / 2 - dh / 2 + 8; by < ch / 2 + dh / 2 - 4; by += 12) {
          px(ctx, x + 2, by, ws - 4, 4, PAL.ink);
          px(ctx, x + 2, by + 1, ws - 4, 1, PAL.stone5);
        }
      }
    }
  }

  function drawDynamicEntities(room) {
    // Bloodstain (glowing severed hair-relic)
    if (bloodstain && bloodstain.roomKey === room.key) {
      const p = 1 + Math.sin(time * 6) * 0.2;
      const bx = bloodstain.x * S, by = bloodstain.y * S;
      ctx.fillStyle = 'rgba(222, 194, 133, 0.28)';
      ctx.beginPath(); ctx.arc(bx, by, 18 * p, 0, Math.PI * 2); ctx.fill();
      px(ctx, bx - 4, by - 4, 8, 8, PAL.gold2);
      px(ctx, bx - 2, by - 2, 4, 4, PAL.gold4);
    }

    // Drops
    for (const d of drops) {
      const dx = d.x * S;
      const dy = (d.y + Math.sin(time * 5) * 1.5) * S;
      if (d.type === 'shard') {
        ctx.fillStyle = 'rgba(222, 194, 133, 0.24)';
        ctx.beginPath(); ctx.arc(dx, dy, 8, 0, Math.PI * 2); ctx.fill();
        px(ctx, dx - 2, dy - 3, 4, 6, PAL.gold2);
        px(ctx, dx - 1, dy - 2, 2, 4, PAL.gold4);
      } else {
        // Severed Boss Twin-Tail relic!
        ctx.fillStyle = 'rgba(161, 47, 63, 0.35)';
        ctx.beginPath(); ctx.arc(dx, dy, 24, 0, Math.PI * 2); ctx.fill();
        px(ctx, dx - 10, dy - 10, 6, 18, PAL.flesh1);
        px(ctx, dx - 9, dy - 9, 3, 15, PAL.flesh3);
        px(ctx, dx + 4, dy - 10, 6, 18, PAL.flesh1);
        px(ctx, dx + 5, dy - 9, 3, 15, PAL.flesh3);
        px(ctx, dx - 6, dy - 2, 12, 5, PAL.gold3);
      }
    }

    // Lingering Poison Clouds
    for (const c of poisonClouds) {
      const alpha = Math.min(1, c.life / 1.0) * 0.42;
      const gx = c.x * S, gy = c.y * S, gr = c.r * S;
      const grad = ctx.createRadialGradient(gx, gy, 4, gx, gy, gr);
      grad.addColorStop(0, `rgba(110, 190, 75, ${alpha})`);
      grad.addColorStop(0.7, `rgba(55, 110, 48, ${alpha * 0.7})`);
      grad.addColorStop(1, 'rgba(30, 60, 28, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI * 2); ctx.fill();
    }

    // Wall Trap Arrows
    for (const a of arrows) {
      ctx.save();
      ctx.translate(a.x * S, a.y * S);
      ctx.rotate(a.ang);
      px(ctx, -12, -2, 22, 4, PAL.bone2);
      px(ctx, 8, -4, 6, 8, PAL.bone4); // steel arrowhead
      px(ctx, -14, -4, 5, 8, PAL.crimson3); // crimson fletching
      ctx.restore();
    }

    // Bell Shockwave Rings
    for (const s of shockwaves) {
      ctx.strokeStyle = PAL.crimson4;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(s.x * S, s.y * S, s.r * S, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = PAL.gold3;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s.x * S, s.y * S, Math.max(2, s.r * S - 3), 0, Math.PI * 2); ctx.stroke();
    }

    // Dodge afterimages
    for (const im of player.afterimages) {
      ctx.fillStyle = `rgba(220, 211, 199, ${im.a * 0.32})`;
      ctx.fillRect(Math.round(im.x * S - 8), Math.round(im.y * S - 22), 16, 28);
    }

    // Y-sort enemies & player for crisp 3/4 top-down depth
    const drawList = activeEnemies.filter(e => e.hp > 0).map(e => ({ y: e.y, fn: () => drawEnemy(ctx, e, time) }));
    if (player.state !== 'dead') {
      drawList.push({
        y: player.y,
        fn: () => drawSister(ctx, player.x, player.y, player.angle, player.state, player.t, player.dur, player.charge, player.inv, time, player.moving, player.walkPhase)
      });
    }
    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.fn();

    // Fine pixel particles
    for (const p of particles) {
      px(ctx, p.x * S, p.y * S, 3, 3, p.col);
    }

    // Floating damage numbers
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    for (const n of dmgNums) {
      ctx.globalAlpha = Math.min(1, n.life * 2);
      ctx.fillStyle = PAL.void;
      ctx.fillText(n.text, Math.round(n.x * S) + 1, Math.round(n.y * S) + 1);
      ctx.fillStyle = n.col;
      ctx.fillText(n.text, Math.round(n.x * S), Math.round(n.y * S));
    }
    ctx.globalAlpha = 1;
  }

  function drawAtmosphericOverlay(room) {
    // Floating fine ash motes
    ctx.fillStyle = 'rgba(216, 207, 196, 0.28)';
    for (const a of ash) ctx.fillRect(Math.round(a.x * S), Math.round(a.y * S), 2, 2);

    // Oppressive dark gothic radial vignette around player
    const g = ctx.createRadialGradient(player.x * S, player.y * S, 76, player.x * S, player.y * S, 380);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(6,4,9,0.58)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, RW * S, RH * S);

    // Subtle floating gesture ring when sliding
    if (touch && touch.moved) {
      ctx.strokeStyle = 'rgba(220, 211, 199, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(touch.sx * S, touch.sy * S, 36, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(222, 194, 133, 0.45)';
      ctx.beginPath(); ctx.arc(touch.cx * S, touch.cy * S, 10, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ===== MINIMAP (5x4 = 20 rooms) =====
  function renderMinimap() {
    mmCtx.fillStyle = '#09070c';
    mmCtx.fillRect(0, 0, 78, 64);
    const cellW = 13, cellH = 13, padX = 6, padY = 6;
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        const key = `${gx},${gy}`;
        const room = rooms[key];
        const x = padX + gx * cellW;
        const y = padY + gy * cellH;
        const visited = !!world.visited[key];
        const isCur = player.roomKey === key;

        if (!visited && !room.isBossRoom) {
          mmCtx.fillStyle = '#14111a';
          mmCtx.fillRect(x + 1, y + 1, cellW - 2, cellH - 2);
          continue;
        }
        mmCtx.fillStyle = isCur ? '#dcd3c7' : room.isBossRoom ? '#5e141c' : '#2e2938';
        mmCtx.fillRect(x + 1, y + 1, cellW - 2, cellH - 2);

        // Shrine marker (gold)
        if (room.shrine) {
          mmCtx.fillStyle = '#dec285';
          mmCtx.fillRect(x + 5, y + 5, 3, 3);
        }
        // Uncollected key / switch marker
        if (visited && ((room.item && !world.collected[room.item.id]) || (room.sw && !world.switches[room.sw.id]))) {
          mmCtx.fillStyle = '#73c2fb';
          mmCtx.fillRect(x + 5, y + 5, 3, 3);
        }
        // Boss marker
        if (room.isBossRoom && !world.bossDefeated) {
          mmCtx.fillStyle = '#c2515c';
          mmCtx.fillRect(x + 4, y + 4, 5, 5);
        }
        // Dropped Tail Shards (bloodstain) marker!
        if (bloodstain && bloodstain.roomKey === key) {
          mmCtx.fillStyle = '#f2dfb0';
          mmCtx.fillRect(x + 3, y + 3, 7, 7);
          mmCtx.fillStyle = '#a12f3f';
          mmCtx.fillRect(x + 5, y + 5, 3, 3);
        }
      }
    }
  }

  renderMinimap();
  requestAnimationFrame(loop);
})();
