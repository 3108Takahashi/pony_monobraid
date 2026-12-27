(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const mmCanvas = document.getElementById('minimap');
  const mmCtx = mmCanvas.getContext('2d');
  const audio = new DarkAudio();

  const { RW, RH, WALL, DOOR_W, DOOR_H, STAGE_META, buildStageRooms, buildEndlessFloor } = window.StageData;
  const { S, PAL, px, SKIN_META, getTintedSisterSprite, getRoomBackground, drawZones, drawSister, drawEnemy, drawShrine, drawPillar, drawPew, drawSwitch, drawKey } = window.Sprites;

  const SAVE_KEY = 'monobraid_stage1_v1';

  function createEmptyStageProgress(stageNum = 1) {
    const startKey = (STAGE_META[stageNum] && STAGE_META[stageNum].startRoom) || '2,3';
    return {
      visited: { [startKey]: true },
      collected: {},
      switches: {},
      unlockedDoors: {},
      bossDefeated: false,
      bossTailOffered: false,
      heldBossTail: false,
      lastShrineRoom: startKey,
      lastShrinePos: { x: 120, y: 215 }
    };
  }

  // Persistent multi-stage world progress (backward compatible with Stage 1 saves!)
  let world = {
    stage: 1,
    offeredCount: 0,
    deaths: 0,
    playSeconds: 0,
    clearTimeSeconds: null,
    everCleared: false,
    skin: 'default',
    unlockedSkins: { default: true },
    hideIntroAd: false,
    endlessBestFloor: 0,
    endlessBestKills: 0,
    graceClaimedStages: {}, // { stage1: true, stage2: true, ... }
    stages: {
      1: createEmptyStageProgress(1),
      2: createEmptyStageProgress(2),
      3: createEmptyStageProgress(3),
      4: createEmptyStageProgress(4)
    }
  };

  let curStageMeta = STAGE_META[1];
  let rooms = buildStageRooms(1);
  let endless = {
    active: false,
    floor: 1,
    kills: 0,
    visited: {},
    clearedRooms: {},
    slain: {},
    stairKey: null,
    savedCampaignPlayer: null
  };
  function stProg() { return world.stages[world.stage]; }
  function isGameCleared() {
    return !!world.everCleared || world.clearTimeSeconds !== null || (world.offeredCount || 0) >= 4 || !!(world.stages[4] && world.stages[4].bossTailOffered);
  }
  function isCurrentRunCompleted() {
    return !!(world.stages[4] && world.stages[4].bossTailOffered) || (world.offeredCount || 0) >= 4;
  }

  let player = {
    roomKey: '2,3',
    x: 120, y: 215, r: 6, angle: -Math.PI / 2,
    hp: 85, maxHp: 85, st: 60, maxSt: 60,
    atk: 20, level: 1, shards: 15,
    state: 'idle', t: 0, dur: 0, charge: 0,
    inv: 0, vx: 0, vy: 0, iceVx: 0, iceVy: 0, hitIds: new Set(),
    afterimages: [],
    moving: false, walkPhase: 0,
    poisonTimer: 0, poisonTick: 0, poisonLevel: 0
  };

  let ponyEvoStatus = null; // { found, level, stage, evolutionType, bonus }

  let bloodstain = null; // { stage, roomKey, x, y, amount }
  let slainInRun = {};   // Dark Souls-style: { [roomKey]: { [spawnIdx]: true } } — reset only on Shrine rest, death, or stage change
  let activeEnemies = [];
  let drops = [];
  let shockwaves = [];
  let arrows = [];
  let vacuumBlades = []; // Boss charged twin-tail vacuum crescent projectiles!
  let poisonClouds = [];
  let sandTraps = [];    // Stage 3 Boss sand-thread binding snares
  let trapTimers = [];
  let spikeTimers = [];  // Floor pop-up iron spike traps
  let particles = [];
  let dmgNums = [];
  let bossLocked = false;
  let bossIntroWait = 0;
  let transition = null;
  let modalOpen = false;
  let titleOpen = true;
  let time = 0, shake = 0, hitstop = 0, bannerT = 0, toastT = 0;

  // Ash / snow / sand motes
  const ash = Array.from({ length: 28 }, () => ({
    x: Math.random() * RW, y: Math.random() * RH,
    vx: -4 - Math.random() * 6, vy: 4 + Math.random() * 8
  }));

  function switchStage(stageNum, resetToStart = false) {
    world.stage = Math.max(1, Math.min(4, stageNum));
    slainInRun = {};
    if (!world.stages[world.stage]) world.stages[world.stage] = createEmptyStageProgress(world.stage);
    curStageMeta = STAGE_META[world.stage];
    rooms = buildStageRooms(world.stage);
    document.getElementById('boss-name').textContent = curStageMeta.bossName;
    const sp = stProg();
    const startKey = curStageMeta.startRoom || '2,3';
    // If migrating from an older layout where lastShrineRoom no longer has a shrine, safely reset to stage start shrine
    if (!rooms[sp.lastShrineRoom] || !rooms[sp.lastShrineRoom].shrine) {
      sp.lastShrineRoom = startKey;
      sp.lastShrinePos = { x: 120, y: 215 };
    }
    if (resetToStart) {
      player.roomKey = startKey;
      player.x = 120; player.y = 215;
      player.hp = player.maxHp; player.st = player.maxSt;
      player.poisonTimer = 0; player.poisonTick = 0; player.poisonLevel = 0; player.iceVx = 0; player.iceVy = 0;
    } else {
      player.roomKey = sp.lastShrineRoom || startKey;
      player.x = sp.lastShrinePos?.x || 120;
      player.y = sp.lastShrinePos?.y || 215;
    }
    enterRoom(player.roomKey, false);
  }

  function applySaveData(s) {
    if (!s) return;
    if (s.world) {
      // Backward compatibility: migrate legacy flat Stage 1 save into world.stages[1]
      if (!s.world.stages && s.world.visited) {
        world.stage = 1;
        world.deaths = s.world.deaths || 0;
        world.graceClaimedStages = s.world.graceClaimedStages || {};
        world.offeredCount = s.world.bossTailOffered ? 1 : 0;
        world.stages[1] = {
          visited: s.world.visited || { '2,3': true },
          collected: s.world.collected || {},
          switches: s.world.switches || {},
          unlockedDoors: s.world.unlockedDoors || {},
          bossDefeated: !!s.world.bossDefeated,
          bossTailOffered: !!s.world.bossTailOffered,
          heldBossTail: !!s.world.heldBossTail,
          lastShrineRoom: s.world.lastShrineRoom || '2,3',
          lastShrinePos: s.world.lastShrinePos || { x: 120, y: 215 }
        };
      } else {
        world.stage = s.world.stage || 1;
        world.offeredCount = s.world.offeredCount || 0;
        world.deaths = s.world.deaths || 0;
        world.playSeconds = s.world.playSeconds || 0;
        world.clearTimeSeconds = s.world.clearTimeSeconds ?? null;
        world.everCleared = !!(s.world.everCleared || s.world.clearTimeSeconds !== null || (s.world.offeredCount || 0) >= 4 || (s.world.stages?.[4]?.bossTailOffered));
        world.skin = (s.world.skin && SKIN_META[s.world.skin]) ? s.world.skin : 'default';
        world.unlockedSkins = Object.assign({ default: true }, s.world.unlockedSkins || {});
        world.hideIntroAd = !!s.world.hideIntroAd;
        if (world.hideIntroAd) {
          const adEl = document.querySelector('.notice-ad');
          if (adEl) adEl.style.display = 'none';
        }
        world.endlessBestFloor = s.world.endlessBestFloor || 0;
        world.endlessBestKills = s.world.endlessBestKills || 0;
        world.graceClaimedStages = s.world.graceClaimedStages || {};
        for (let i = 1; i <= 4; i++) {
          world.stages[i] = Object.assign(createEmptyStageProgress(i), s.world.stages?.[i] || {});
        }
      }
    }
    if (s.player) {
      player.maxHp = s.player.maxHp || 85; player.hp = player.maxHp;
      player.maxSt = s.player.maxSt || 60; player.st = player.maxSt;
      player.atk = s.player.atk || 20; player.level = s.player.level || 1;
      player.shards = s.player.shards ?? 15;
    }
    switchStage(world.stage, false);
    if (typeof refreshTitleUI === 'function') refreshTitleUI();
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      applySaveData(JSON.parse(raw));
    } catch {}
  }

  function buildSavePayload() {
    const campaignPlayer = (endless.active && endless.savedCampaignPlayer)
      ? endless.savedCampaignPlayer
      : {
          maxHp: player.maxHp, maxSt: player.maxSt,
          atk: player.atk, level: player.level, shards: player.shards
        };
    return {
      world,
      player: campaignPlayer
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
    const sp = stProg();
    player.roomKey = roomKey;
    if (endless.active) {
      endless.visited[roomKey] = true;
    } else {
      sp.visited[roomKey] = true;
    }
    const room = rooms[roomKey];
    drops = [];
    shockwaves = [];
    arrows = [];
    vacuumBlades = [];
    poisonClouds = [];
    sandTraps = [];
    particles = [];
    activeEnemies = [];
    trapTimers = (room.traps || []).map(tr => ({ ...tr, timer: tr.offset || 0 }));
    spikeTimers = (room.spikes || []).map(sp => ({ ...sp, timer: sp.offset || 0, active: false, warn: false, enemyHitCd: {} }));

    document.getElementById('room-toast').textContent = endless.active
      ? `地下隠れ家 B${endless.floor}F｜${room.name}`
      : `Stage ${world.stage}｜${room.name}`;

    // Spawn enemies (skip boss if already defeated, skip slain individual enemies in both Campaign & Endless Mode!)
    const skipSpawn = endless.active && !!endless.clearedRooms[roomKey];
    if (!skipSpawn) {
      room.enemies.forEach((def, idx) => {
        if (!endless.active && def.kind === 'boss' && sp.bossDefeated) return;
        if (!endless.active && def.kind !== 'boss' && slainInRun[roomKey] && slainInRun[roomKey][idx]) return;
        if (endless.active && endless.slain[roomKey] && endless.slain[roomKey][idx]) return;
        const inst = createEnemyInstance(def, idx + 1);
        inst.spawnIdx = idx;
        activeEnemies.push(inst);
      });
    }

    // Lock doors in Boss Room if Boss is alive!
    const hasAliveBoss = activeEnemies.some(e => e.boss);
    if (fromBossLockCheck && room.isBossRoom && hasAliveBoss) {
      bossLocked = true;
      bossIntroWait = 1.35;
      audio.bellToll();
      audio.setBgm('boss', curStageMeta.theme);
      showBanner(curStageMeta.bossName, endless.active ? '深層守護者が道を塞ぐ — 逃げ場はない' : '至聖所の鉄扉が閉ざされた — 逃げ場はない', '#b82538', 1.25);
    } else {
      bossLocked = false;
      bossIntroWait = 0;
      if (!titleOpen) audio.setBgm('explore');
    }
    renderMinimap();
  }

  function createEnemyInstance(def, id) {
    const stMult = endless.active ? (1.05 + (endless.floor - 1) * 0.34) : (1 + (world.stage - 1) * 0.28);
    const atkMult = endless.active ? (1.0 + (endless.floor - 1) * 0.18) : (1 + (world.stage - 1) * 0.16);
    const spdMult = endless.active ? Math.min(1.45, 1.04 + (endless.floor - 1) * 0.04) : 1.0;
    const dropMult = endless.active ? (1.2 + (endless.floor - 1) * 0.35) : (1 + (world.stage - 1) * 0.45);
    if (def.kind === 'boss') {
      return {
        id, boss: true, kind: 'boss', stageTheme: curStageMeta.theme,
        x: def.x, y: def.y, r: 12,
        hp: curStageMeta.bossHp, maxHp: curStageMeta.bossHp,
        atk: curStageMeta.bossAtk, spd: curStageMeta.bossSpd,
        ang: Math.PI / 2, st: 'idle', t: 0, cd: 1.05,
        pat: 'whip', windupDur: 0.60, flash: 0, kx: 0, ky: 0,
        drop: curStageMeta.bossDrop, ph: 0, dashVx: 0, dashVy: 0,
        submerged: false
      };
    }
    const base = {
      cultist: { r: 7, hp: 62, atk: 16, spd: 32, drop: 18 },
      crawler: { r: 6, hp: 44, atk: 13, spd: 48, drop: 14 },
      acolyte: { r: 7, hp: 56, atk: 18, spd: 24, drop: 24 },
      poisoner: { r: 7, hp: 54, atk: 12, spd: 28, drop: 22 }
    }[def.kind] || { r: 7, hp: 60, atk: 16, spd: 30, drop: 16 };
    const hp = Math.round(base.hp * stMult);
    return {
      id, boss: false, kind: def.kind,
      x: def.x, y: def.y, r: base.r,
      hp, maxHp: hp, atk: Math.round(base.atk * atkMult), spd: Math.round(base.spd * spdMult),
      ang: Math.PI / 2, st: 'idle', t: 0, cd: 0.7 + Math.random() * 0.6,
      pat: def.kind === 'acolyte' ? 'bell' : (def.kind === 'poisoner' ? 'poison' : 'whip'),
      windupDur: def.kind === 'acolyte' ? 0.72 : (def.kind === 'poisoner' ? 0.62 : 0.48),
      flash: 0, kx: 0, ky: 0, drop: Math.round(base.drop * dropMult), ph: Math.random() * 6
    };
  }

  loadSave();
  switchStage(world.stage, false);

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
    if (modalOpen || transition || titleOpen) return;
    audio.init();
    try { canvas.setPointerCapture(e.pointerId); } catch {}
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
  window.addEventListener('blur', () => {
    touch = null;
    moveVec.x = 0; moveVec.y = 0;
    for (const k of Object.keys(keys)) keys[k] = false;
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
    const stKey = `stage${world.stage}`;
    if (world.graceClaimedStages[stKey]) return;

    const b = ponyEvoStatus.bonus;
    player.shards += (b.shards || 0);
    player.maxHp += (b.maxHp || 0); player.hp = Math.min(player.maxHp, player.hp + (b.maxHp || 0));
    player.maxSt += (b.maxSt || 0); player.st = Math.min(player.maxSt, player.st + (b.maxSt || 0));
    player.atk += (b.atk || 0);

    world.graceClaimedStages[stKey] = true;
    saveGame();
    audio.shrineChime();
    const sh = rooms[player.roomKey].shrine;
    if (sh) burst(sh.x, sh.y, PAL.gold3, 24, 80);
    document.getElementById('m-msg').textContent = `女神の恩寵を授かった（${formatGraceSummary(b)}）`;
    refreshModal();
  }

  // Intro Notice Overlay (first tap unlocks browser audio & starts OP BGM!)
  const introNotice = document.getElementById('intro-notice');
  const previewMode = new URLSearchParams(location.search).get('preview');
  const isEndingPreview = previewMode === 'ending';
  const isEndlessPreview = previewMode === 'endless';
  if (introNotice) {
    if (isEndingPreview) {
      introNotice.querySelector('.notice-eyebrow').textContent = '— ENDING PREVIEW —';
      introNotice.querySelector('.notice-body').innerHTML = '<b>天罰エンディング演出（約5.7秒）</b>を再生します。<br>音声付きで確認できます。';
      introNotice.querySelector('.notice-tap').textContent = 'タップして天罰演出を再生';
    } else if (isEndlessPreview) {
      introNotice.querySelector('.notice-eyebrow').textContent = '— ENDLESS MODE PREVIEW —';
      introNotice.querySelector('.notice-body').innerHTML = '<b>ツインテール教団の地下隠れ家（無限殲滅モード）</b><br>ランダム20画面・セーブ不可の地下迷宮へ潜ります。';
      introNotice.querySelector('.notice-tap').textContent = 'タップして地下隠れ家へ潜る';
    }
    let introDismissed = false;
    const dismissIntro = () => {
      if (introDismissed) return;
      introDismissed = true;
      introNotice.classList.add('hidden');
      if (isEndingPreview) {
        audio.unlockFromGesture();
        titleOpen = false;
        titleScreen.classList.add('hidden');
        playDivineRetributionCutscene();
      } else if (isEndlessPreview) {
        audio.unlockFromGesture();
        startEndlessMode(1);
      } else {
        audio.unlockFromGesture('title');
      }
    };
    // Use `click` (and `touchend` fallback) so iOS Safari & Android Chrome treat it as a valid media-playback user gesture!
    introNotice.addEventListener('click', dismissIntro);
    // Belt-and-suspenders: if any mobile browser ever suspended BGM, resume on next tap
    window.addEventListener('click', () => audio.retryBgmIfPaused(), { passive: true });
    window.addEventListener('touchend', () => audio.retryBgmIfPaused(), { passive: true });
  }

  // Title / TOP Screen hooks
  const titleScreen = document.getElementById('title-screen');
  const btnStart = document.getElementById('btn-start');
  const btnEndless = document.getElementById('btn-endless');
  const btnGallery = document.getElementById('btn-gallery');
  const endlessRecordHint = document.getElementById('endless-record-hint');
  const btnTitleAuth = document.getElementById('btn-title-auth');
  function refreshTitleUI() {
    if (isCurrentRunCompleted()) {
      btnStart.textContent = '最初から巡礼する';
    } else if (localStorage.getItem(SAVE_KEY)) {
      btnStart.textContent = '巡礼を再開する';
    } else {
      btnStart.textContent = '巡礼を始める';
    }
    const unlocked = isGameCleared();
    if (btnEndless) btnEndless.style.display = unlocked ? 'block' : 'none';
    if (btnGallery) btnGallery.style.display = unlocked ? 'block' : 'none';
    if (endlessRecordHint) {
      if (unlocked && (world.endlessBestFloor || 0) > 0) {
        endlessRecordHint.style.display = 'block';
        endlessRecordHint.textContent = `最高到達 B${world.endlessBestFloor}F ｜ 最大殲滅 ${world.endlessBestKills || 0}体`;
      } else {
        endlessRecordHint.style.display = 'none';
      }
    }
  }
  refreshTitleUI();

  function returnToTitle() {
    modalOpen = false;
    touch = null; moveVec.x = 0; moveVec.y = 0;
    endingModal.classList.remove('open');
    endlessOverModal.classList.remove('open');
    if (endless.active) {
      endless.active = false;
      if (endless.savedCampaignPlayer) {
        Object.assign(player, endless.savedCampaignPlayer);
        endless.savedCampaignPlayer = null;
      }
      player.state = 'idle';
      player.hp = player.maxHp; player.st = player.maxSt;
      player.poisonTimer = 0; player.poisonTick = 0; player.poisonLevel = 0;
      player.iceVx = 0; player.iceVy = 0;
      switchStage(world.stage, false);
    }
    titleOpen = true;
    titleScreen.classList.remove('hidden');
    refreshTitleUI();
    audio.setBgm('title');
  }

  function startEndlessMode(floorNum = 1) {
    audio.init();
    if (floorNum === 1) {
      if (!endless.active) {
        endless.savedCampaignPlayer = {
          maxHp: player.maxHp, maxSt: player.maxSt, atk: player.atk,
          level: player.level, shards: player.shards
        };
      }
      endless.active = true;
      endless.floor = 1;
      endless.kills = 0;
      // Always start Endless Mode fresh at Lv.1 (roguelike progression per run)
      player.level = 1;
      player.maxHp = 85; player.hp = 85;
      player.maxSt = 60; player.st = 60;
      player.atk = 20;
      player.shards = 0;
      player.poisonTimer = 0; player.poisonTick = 0; player.poisonLevel = 0;
      player.state = 'idle';
    } else {
      endless.floor = floorNum;
      player.st = player.maxSt;
      player.state = 'idle';
    }

    if (endless.floor > (world.endlessBestFloor || 0)) {
      world.endlessBestFloor = endless.floor;
      saveGame();
    }

    const gen = buildEndlessFloor(endless.floor);
    rooms = gen.rooms;
    curStageMeta = gen.meta;
    endless.stairKey = gen.stairKey;
    endless.visited = { [gen.startKey]: true };
    endless.clearedRooms = { [gen.startKey]: true };
    endless.slain = {};
    document.getElementById('boss-name').textContent = curStageMeta.bossName;

    player.roomKey = gen.startKey;
    player.x = 120; player.y = 215;
    player.iceVx = 0; player.iceVy = 0;
    titleOpen = false;
    modalOpen = false;
    titleScreen.classList.add('hidden');
    endlessOverModal.classList.remove('open');
    enterRoom(gen.startKey, false);
    audio.bellToll();
    showBanner(`地下隠れ家 B${endless.floor}F`, 'ツインテール教団を殲滅せよ — セーブ不可', '#b82538', 2.6);
  }

  btnStart.onclick = () => {
    audio.init();
    audio.shrineChime();
    if (isCurrentRunCompleted()) {
      // Start a fresh Stage 1 Lv.1 campaign run while preserving post-clear unlocks & Endless Mode records!
      world.everCleared = true;
      world.stage = 1;
      world.offeredCount = 0;
      world.deaths = 0;
      world.playSeconds = 0;
      world.clearTimeSeconds = null;
      world.graceClaimedStages = {};
      for (let i = 1; i <= 4; i++) world.stages[i] = createEmptyStageProgress(i);
      player.level = 1;
      player.maxHp = 85; player.hp = 85;
      player.maxSt = 60; player.st = 60;
      player.atk = 20;
      player.shards = 15;
      player.poisonTimer = 0; player.poisonTick = 0; player.poisonLevel = 0;
      bloodstain = null;
      switchStage(1, true);
      saveGame();
    }
    audio.setBgm('explore');
    titleOpen = false;
    titleScreen.classList.add('hidden');
  };
  if (btnEndless) {
    btnEndless.onclick = () => startEndlessMode(1);
  }

  // ===== POST-CLEAR GALLERY (Artworks & Sound Test) =====
  const galleryModal = document.getElementById('gallery-modal');
  const GALLERY_ARTS = [
    { src: 'assets/title_bg.jpg', title: 'MONO BRAID — 単一の聖紐', desc: 'タイトルアート' },
    { src: 'assets/clear_stage1.jpg', title: 'Stage 1《朽ちた鐘楼聖堂》', desc: '鐘守の双尾を祭壇へ捧げる' },
    { src: 'assets/clear_stage2.jpg', title: 'Stage 2《水没せし洗礼神殿》', desc: '溺死聖母の双尾を捧げる' },
    { src: 'assets/clear_stage3.jpg', title: 'Stage 3《風化の砂漠神殿》', desc: '砂織預言者の奉納' },
    { src: 'assets/ending_wrath.jpg', title: 'ポニーテールの女神の天罰', desc: 'ツインテール教団を焼き払う聖なる雷光' },
    { src: 'assets/clear_stage4.jpg', title: 'Stage 4《凍てつく贖罪の雪神殿》', desc: '幾百年ぶりかの朝日 — 最終エンディング' }
  ];
  const GALLERY_BGMS = [
    { id: 'title', mode: 'title', theme: 'cathedral', title: 'Lux in Tenebris (Title)', sub: 'TOP画面テーマ' },
    { id: 'boss1', mode: 'boss', theme: 'cathedral', title: 'Lux in Tenebris', sub: 'Stage 1《鐘守の双尾司祭》' },
    { id: 'boss2', mode: 'boss', theme: 'water', title: 'Sub Undis', sub: 'Stage 2《溺死の双尾聖母》' },
    { id: 'boss3', mode: 'boss', theme: 'desert', title: 'Sol Crudelis', sub: 'Stage 3《砂織の双尾預言者》' },
    { id: 'boss4', mode: 'boss', theme: 'snow', title: 'Frigus Aeternum', sub: 'Stage 4《白銀の双尾教皇》' },
    { id: 'ending', mode: 'ending', theme: 'cathedral', title: 'Rest in Peace Beneath the Ash', sub: 'エンディングテーマ' }
  ];
  let galArtIdx = 0;
  let galPlayingBgmId = 'title';

  function getUnlockedGalleryArts() {
    const list = GALLERY_ARTS.slice();
    const bonusOrder = ['silver', 'crimson', 'blonde_pony', 'twintail'];
    for (const id of bonusOrder) {
      const m = SKIN_META[id];
      if (m && m.art && world.unlockedSkins && world.unlockedSkins[id]) {
        list.push({ src: m.art, title: m.artTitle || m.name, desc: m.artDesc || m.sub });
      }
    }
    return list;
  }

  function renderGalleryArt() {
    const arts = getUnlockedGalleryArts();
    if (galArtIdx >= arts.length) galArtIdx = 0;
    const a = arts[galArtIdx];
    document.getElementById('gal-img').src = a.src;
    document.getElementById('gal-cap').textContent = `${galArtIdx + 1} / ${arts.length}　${a.title}`;
    document.getElementById('gal-desc').textContent = a.desc;
  }

  function renderGalleryBgms() {
    const list = document.getElementById('gal-bgm-list');
    list.innerHTML = '';
    for (const tr of GALLERY_BGMS) {
      const btn = document.createElement('button');
      const isPlaying = galPlayingBgmId === tr.id;
      btn.className = 'bgm-item' + (isPlaying ? ' playing' : '');
      btn.innerHTML = `<div>${tr.title}<small>${tr.sub}</small></div><span>${isPlaying ? '▶ 再生中' : '♪ 再生'}</span>`;
      btn.onclick = () => {
        audio.init();
        galPlayingBgmId = tr.id;
        audio.setBgm(tr.mode, tr.theme);
        renderGalleryBgms();
      };
      list.appendChild(btn);
    }
  }

  function renderGallerySkins() {
    const list = document.getElementById('gal-skin-list');
    if (!list) return;
    list.innerHTML = '';
    const order = ['default', 'silver', 'crimson', 'blonde_pony', 'twintail'];
    for (const id of order) {
      const m = SKIN_META[id];
      const unlocked = id === 'default' || !!(world.unlockedSkins && world.unlockedSkins[id]);
      const equipped = (world.skin || 'default') === id;
      const row = document.createElement('div');
      row.className = 'skin-item' + (equipped ? ' equipped' : '') + (!unlocked ? ' locked' : '');
      const cv = document.createElement('canvas');
      cv.className = 'skin-prev';
      cv.width = 48; cv.height = 54;
      const pctx = cv.getContext('2d');
      const im = getTintedSisterSprite('sister_idle', id);
      if (im) {
        const th = 46;
        const tw = (im.width || im.naturalWidth) / (im.height || im.naturalHeight) * th;
        pctx.drawImage(im, (48 - tw) / 2, 54 - th - 2, tw, th);
      }
      const info = document.createElement('div');
      info.className = 'skin-info';
      info.innerHTML = `${m.name}<small>${m.sub}</small>`;
      const rightBox = document.createElement('div');
      rightBox.style.cssText = 'display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0;';
      const badge = document.createElement('span');
      badge.style.fontSize = '10.5px';
      badge.textContent = equipped ? '★ 装備中' : unlocked ? '着替える' : '🔒 未解放';
      rightBox.appendChild(badge);
      if (unlocked && m.art) {
        const artBtn = document.createElement('button');
        artBtn.type = 'button';
        artBtn.className = 'skin-art-btn';
        artBtn.textContent = '🖼 1枚絵';
        artBtn.onclick = (e) => {
          e.stopPropagation();
          openArtLightbox(m.art, `${m.artTitle || m.name} — ${m.artDesc || ''}`);
        };
        rightBox.appendChild(artBtn);
      }
      row.appendChild(cv);
      row.appendChild(info);
      row.appendChild(rightBox);
      if (unlocked) {
        row.onclick = () => {
          world.skin = id;
          audio.shrineChime();
          saveGame();
          renderGallerySkins();
        };
      }
      list.appendChild(row);
    }
  }

  function openGallery(initialTab = 'art') {
    audio.init();
    modalOpen = true;
    const cleared = isGameCleared();
    const tabsEl = galleryModal.querySelector('.gal-tabs');
    const titleEl = galleryModal.querySelector('.m-title');
    if (tabsEl) tabsEl.style.display = cleared ? 'flex' : 'none';
    if (titleEl) titleEl.textContent = cleared ? '聖堂ギャラリー' : '衣装変更・お礼コード';
    const tab = cleared ? initialTab : 'skin';
    renderGalleryArt();
    renderGalleryBgms();
    renderGallerySkins();
    setGalleryTab(tab);
    galleryModal.classList.add('open');
  }

  function setGalleryTab(tab) {
    ['art', 'bgm', 'skin'].forEach(k => {
      document.getElementById(`gal-tab-${k}`).classList.toggle('active', k === tab);
      const pane = document.getElementById(`gal-pane-${k}`);
      if (pane) pane.style.display = k === tab ? (k === 'art' ? 'block' : 'flex') : 'none';
    });
    if (tab === 'bgm') renderGalleryBgms();
    if (tab === 'skin') renderGallerySkins();
  }

  if (btnGallery) btnGallery.onclick = () => openGallery('art');
  const btnSkins = document.getElementById('btn-skins');
  if (btnSkins) btnSkins.onclick = () => openGallery('skin');
  document.getElementById('gal-tab-art').onclick = () => setGalleryTab('art');
  document.getElementById('gal-tab-bgm').onclick = () => setGalleryTab('bgm');
  document.getElementById('gal-tab-skin').onclick = () => setGalleryTab('skin');

  const redeemBtn = document.getElementById('redeem-btn');
  const redeemInput = document.getElementById('redeem-input');
  const redeemMsg = document.getElementById('redeem-msg');
  if (redeemBtn && redeemInput) {
    redeemBtn.onclick = async () => {
      const code = redeemInput.value.trim();
      if (!code) { redeemMsg.textContent = 'お礼コードを入力してください'; return; }
      redeemBtn.disabled = true;
      redeemMsg.textContent = '確認中…';
      try {
        const res = await fetch('/api/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          redeemMsg.style.color = '#e8909a';
          redeemMsg.textContent = data.error || 'コードが正しくありません';
        } else {
          if (!world.unlockedSkins) world.unlockedSkins = { default: true };
          for (const sk of (data.unlocked || [])) world.unlockedSkins[sk] = true;
          if (data.hideIntroAd) {
            world.hideIntroAd = true;
            const adEl = document.querySelector('.notice-ad');
            if (adEl) adEl.style.display = 'none';
          }
          const latest = (data.unlocked || [])[data.unlocked.length - 1];
          if (latest && SKIN_META[latest]) world.skin = latest;
          saveGame();
          audio.shrineChime();
          redeemInput.value = '';
          redeemMsg.style.color = '#f2dfb0';
          redeemMsg.textContent = data.label || '特典衣装を解放しました！';
          renderGallerySkins();
          renderGalleryArt();
        }
      } catch {
        redeemMsg.style.color = '#e8909a';
        redeemMsg.textContent = '通信エラーが発生しました';
      } finally {
        redeemBtn.disabled = false;
      }
    };
  }
  document.getElementById('gal-prev').onclick = () => {
    const arts = getUnlockedGalleryArts();
    galArtIdx = (galArtIdx - 1 + arts.length) % arts.length;
    renderGalleryArt();
  };
  document.getElementById('gal-next').onclick = () => {
    const arts = getUnlockedGalleryArts();
    galArtIdx = (galArtIdx + 1) % arts.length;
    renderGalleryArt();
  };
  document.getElementById('gal-play-ending').onclick = () => {
    galleryModal.classList.remove('open');
    playDivineRetributionCutscene(true);
  };
  document.getElementById('gal-close').onclick = () => {
    galleryModal.classList.remove('open');
    modalOpen = false;
    galPlayingBgmId = 'title';
    audio.setBgm('title');
  };

  // Fullscreen Lightbox with 2-finger pinch-zoom, 1-finger pan, double-tap & wheel zoom
  const artLightbox = document.getElementById('art-lightbox');
  const artLightboxStage = document.getElementById('art-lightbox-stage');
  const artLightboxImg = document.getElementById('art-lightbox-img');
  const artLightboxCap = document.getElementById('art-lightbox-cap');
  const artLightboxClose = document.getElementById('art-lightbox-close');
  let lbScale = 1, lbX = 0, lbY = 0;
  let lbPinchDist0 = 0, lbPinchScale0 = 1, lbLastTap = 0;
  const lbPtrs = new Map();

  function applyLbTransform() {
    if (lbScale <= 1.01) { lbScale = 1; lbX = 0; lbY = 0; }
    else {
      const maxX = (artLightboxImg.offsetWidth * (lbScale - 1)) * 0.55;
      const maxY = (artLightboxImg.offsetHeight * (lbScale - 1)) * 0.55;
      lbX = Math.max(-maxX, Math.min(maxX, lbX));
      lbY = Math.max(-maxY, Math.min(maxY, lbY));
    }
    artLightboxImg.style.transform = `translate(${lbX.toFixed(1)}px, ${lbY.toFixed(1)}px) scale(${lbScale.toFixed(3)})`;
  }

  function closeArtLightbox() {
    if (!artLightbox) return;
    artLightbox.classList.remove('open');
    lbPtrs.clear();
    lbScale = 1; lbX = 0; lbY = 0;
    applyLbTransform();
  }

  function openArtLightbox(src, caption = '') {
    if (!artLightbox) return;
    lbPtrs.clear();
    lbScale = 1; lbX = 0; lbY = 0;
    artLightboxImg.src = src;
    artLightboxCap.textContent = caption;
    applyLbTransform();
    artLightbox.classList.add('open');
  }

  if (artLightboxClose) artLightboxClose.onclick = e => { e.stopPropagation(); closeArtLightbox(); };
  if (artLightboxStage) {
    artLightboxStage.addEventListener('pointerdown', e => {
      e.stopPropagation();
      artLightboxStage.setPointerCapture(e.pointerId);
      lbPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (lbPtrs.size === 2) {
        const pts = [...lbPtrs.values()];
        lbPinchDist0 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
        lbPinchScale0 = lbScale;
      } else if (lbPtrs.size === 1) {
        const now = performance.now();
        if (now - lbLastTap < 280) {
          lbScale = lbScale > 1.2 ? 1 : 2.3;
          if (lbScale === 1) { lbX = 0; lbY = 0; }
          applyLbTransform();
          lbLastTap = 0;
        } else {
          lbLastTap = now;
        }
      }
    });
    artLightboxStage.addEventListener('pointermove', e => {
      if (!lbPtrs.has(e.pointerId)) return;
      e.stopPropagation();
      const prev = lbPtrs.get(e.pointerId);
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      lbPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (lbPtrs.size === 2) {
        const pts = [...lbPtrs.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lbPinchDist0 > 0) {
          lbScale = Math.max(1, Math.min(3.5, lbPinchScale0 * (d / lbPinchDist0)));
          applyLbTransform();
        }
      } else if (lbPtrs.size === 1 && lbScale > 1) {
        lbX += dx; lbY += dy;
        applyLbTransform();
      }
    });
    const endLbPtr = e => {
      lbPtrs.delete(e.pointerId);
      if (lbPtrs.size < 2) lbPinchDist0 = 0;
    };
    artLightboxStage.addEventListener('pointerup', endLbPtr);
    artLightboxStage.addEventListener('pointercancel', endLbPtr);
    artLightboxStage.addEventListener('wheel', e => {
      e.preventDefault();
      lbScale = Math.max(1, Math.min(3.5, lbScale + (e.deltaY < 0 ? 0.25 : -0.25)));
      applyLbTransform();
    }, { passive: false });
  }
  document.getElementById('gal-img').onclick = () => {
    const arts = getUnlockedGalleryArts();
    const a = arts[galArtIdx] || arts[0];
    openArtLightbox(a.src, `${a.title} — ${a.desc}`);
  };
  const clArtEl = document.getElementById('cl-art');
  if (clArtEl) {
    clArtEl.style.cursor = 'zoom-in';
    clArtEl.onclick = () => openArtLightbox(clArtEl.src, document.getElementById('cl-title').textContent);
  }
  const endArtEl = document.getElementById('end-art');
  if (endArtEl) {
    endArtEl.style.cursor = 'zoom-in';
    endArtEl.onclick = () => openArtLightbox(endArtEl.src, 'ポニーテールの女神の天罰 — 最終エンディング');
  }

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
        if (save && !endless.active) {
          applySaveData(save);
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
  const endingModal = document.getElementById('ending-modal');
  const endlessOverModal = document.getElementById('endless-over-modal');
  document.getElementById('lore-close').onclick = () => { modalOpen = false; loreModal.classList.remove('open'); };
  document.getElementById('clear-continue').onclick = () => { modalOpen = false; clearModal.classList.remove('open'); };
  document.getElementById('clear-next').onclick = () => {
    modalOpen = false;
    clearModal.classList.remove('open');
    advanceToStage(world.stage + 1);
  };
  document.getElementById('end-close').onclick = () => {
    returnToTitle();
  };
  document.getElementById('end-replay').onclick = () => {
    endingModal.classList.remove('open');
    playDivineRetributionCutscene();
  };
  document.getElementById('btn-endless-retry').onclick = () => startEndlessMode(1);
  document.getElementById('btn-endless-title').onclick = () => returnToTitle();

  // Preload ending cutscene illustrations
  const csWrathImg = new Image(); csWrathImg.src = 'assets/ending_wrath.jpg';
  const csDawnImg = new Image(); csDawnImg.src = 'assets/clear_stage4.jpg';

  function playDivineRetributionCutscene(fromGallery = false) {
    modalOpen = true;
    const overlay = document.getElementById('ending-cutscene');
    const csCanvas = document.getElementById('cutscene-canvas');
    const c = csCanvas.getContext('2d');
    const cap = document.getElementById('cutscene-caption');
    overlay.classList.add('open');

    const W = 480, H = 768;
    const embers = Array.from({ length: 48 }, () => ({
      x: Math.random() * W, y: H * (0.45 + Math.random() * 0.55),
      vx: (Math.random() - 0.5) * 45, vy: -45 - Math.random() * 95,
      s: 2 + Math.random() * 3, gold: Math.random() > 0.35
    }));
    const strikeTimes = [1.15, 2.05, 2.90];
    const firedStrikes = new Set();
    let flash = 0, csShake = 0, t = 0;
    let prev = performance.now();

    audio.setBgm('none');
    audio.bellToll();

    function drawBolt(x0, y0, x1, y1) {
      c.save();
      c.strokeStyle = '#fff8dc'; c.lineWidth = 4;
      c.shadowColor = '#f2d085'; c.shadowBlur = 18;
      c.beginPath(); c.moveTo(x0, y0);
      const segs = 9;
      for (let i = 1; i < segs; i++) {
        const f = i / segs;
        c.lineTo(x0 + (x1 - x0) * f + (Math.random() - 0.5) * 34, y0 + (y1 - y0) * f);
      }
      c.lineTo(x1, y1); c.stroke();
      c.restore();
    }

    function drawCoverImg(im, zoom, alpha, sx, sy) {
      if (!im.complete || !im.naturalWidth) return;
      c.save();
      c.globalAlpha = alpha;
      const ar = im.naturalWidth / im.naturalHeight;
      const drawH = H * zoom;
      const drawW = drawH * ar;
      c.drawImage(im, (W - drawW) / 2 + sx, (H - drawH) / 2 + sy, drawW, drawH);
      c.restore();
    }

    function step(now) {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      t += dt;
      flash = Math.max(0, flash - dt * 2.4);
      csShake = Math.max(0, csShake - dt * 38);

      c.fillStyle = '#050407';
      c.fillRect(0, 0, W, H);
      const sx = (Math.random() - 0.5) * csShake;
      const sy = (Math.random() - 0.5) * csShake;

      if (t < 1.15) {
        // Phase 1: 4 crimson-gold orbs spiraling into divine sigil
        cap.textContent = '四つの双尾が、女神の祭壇へ捧げられた――';
        const p = t / 1.15;
        const rad = 140 * (1 - p);
        for (let i = 0; i < 4; i++) {
          const a = p * Math.PI * 3.5 + (i * Math.PI) / 2;
          const ox = W / 2 + Math.cos(a) * rad;
          const oy = H * 0.44 + Math.sin(a) * rad;
          c.fillStyle = '#dec285';
          c.beginPath(); c.arc(ox, oy, 8 + p * 8, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#a12f3f';
          c.beginPath(); c.arc(ox, oy, 4 + p * 4, 0, Math.PI * 2); c.fill();
        }
      } else if (t < 3.95) {
        // Phase 2: Divine Retribution striking the Twin-Tail Cultists!
        cap.textContent = 'ポニーテールの女神の天罰が、ツインテール教を焼き払う――';
        for (let si = 0; si < strikeTimes.length; si++) {
          const st = strikeTimes[si];
          if (t >= st && !firedStrikes.has(st)) {
            firedStrikes.add(st);
            flash = si === 2 ? 1.0 : 0.92;
            csShake = si === 2 ? 24 : 18;
            audio.thunderStrike(si === 2 ? 1.25 : 1.0);
          }
        }
        const p = (t - 1.15) / 2.8;
        drawCoverImg(csWrathImg, 1.0 + p * 0.14, 1, sx, sy);
        if (flash > 0.35) {
          drawBolt(W * 0.52, 40, W * (0.25 + Math.random() * 0.5), H * 0.72);
          drawBolt(W * 0.48, 40, W * (0.2 + Math.random() * 0.6), H * 0.68);
        }
        // Rising incineration embers
        for (const e of embers) {
          e.x += e.vx * dt; e.y += e.vy * dt;
          if (e.y < 0) { e.y = H; e.x = Math.random() * W; }
          c.fillStyle = e.gold ? 'rgba(242, 223, 176, 0.85)' : 'rgba(210, 75, 65, 0.8)';
          c.fillRect(e.x, e.y, e.s, e.s);
        }
      } else {
        // Phase 3: Radiant crossfade into First Dawn (clear_stage4.jpg)
        cap.textContent = '幾百年ぶりかの朝日が、救われた世界へ差し込む――';
        const p = Math.min(1, (t - 3.95) / 1.65);
        if (p < 0.08 && flash < 0.5) { flash = 0.85; audio.shrineChime(); }
        drawCoverImg(csWrathImg, 1.14, 1 - p, 0, 0);
        drawCoverImg(csDawnImg, 1.06 - p * 0.06, p, 0, 0);
      }

      if (flash > 0) {
        c.fillStyle = `rgba(255, 245, 215, ${flash * 0.82})`;
        c.fillRect(0, 0, W, H);
      }

      if (t < 5.7) {
        requestAnimationFrame(step);
      } else {
        overlay.classList.remove('open');
        if (fromGallery) {
          galleryModal.classList.add('open');
          audio.setBgm('title');
        } else {
          openEndingModal();
        }
      }
    }
    requestAnimationFrame(step);
  }

  function advanceToStage(nextStage) {
    if (nextStage > 4) return;
    switchStage(nextStage, true);
    saveGame();
    audio.bellToll();
    showBanner(`Stage ${world.stage}`, curStageMeta.name, '#dec285', 2.8);
  }

  function openClearModal() {
    modalOpen = true;
    const sp = stProg();
    document.getElementById('cl-title').textContent = `STAGE ${world.stage} CLEARED`;
    document.getElementById('cl-sub').textContent = `${curStageMeta.bossTailName}を女神へ捧げた`;
    document.getElementById('cl-art').src = `assets/clear_stage${world.stage}.jpg`;
    document.getElementById('cl-lv').textContent = `Lv.${player.level}`;
    document.getElementById('cl-rooms').textContent = `${Object.keys(sp.visited).length} / 20`;
    document.getElementById('cl-deaths').textContent = `${world.deaths || 0}`;
    document.getElementById('cl-grace').textContent = (world.graceClaimedStages && world.graceClaimedStages[`stage${world.stage}`]) ? '使用済' : '未使用';
    document.getElementById('cl-teaser').innerHTML = `女神像に柔らかな光が宿り、次の神殿への道が開かれた――<br><b style="color:#e6d09c;">NEXT: ${curStageMeta.nextTeaser}</b>`;
    document.getElementById('clear-next').textContent = `Stage ${world.stage + 1} へ進む`;
    clearModal.classList.add('open');
  }

  function formatPlayTime(sec) {
    const total = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = n => String(n).padStart(2, '0');
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
  }

  function openEndingModal() {
    modalOpen = true;
    world.everCleared = true;
    audio.bellToll();
    audio.setBgm('ending');
    if (world.clearTimeSeconds === null) {
      world.clearTimeSeconds = Math.floor(world.playSeconds || 0);
      saveGame();
    }
    document.getElementById('end-lv').textContent = `Lv.${player.level}`;
    document.getElementById('end-deaths').textContent = `${world.deaths || 0}`;
    document.getElementById('end-time').textContent = formatPlayTime(world.clearTimeSeconds);
    endingModal.classList.add('open');
  }

  function getContextAction() {
    const room = rooms[player.roomKey];
    const sp = stProg();
    if (endless.active && room.stairs && Math.hypot(player.x - room.stairs.x, player.y - room.stairs.y) < 30) {
      return { type: 'stairs', stairs: room.stairs, locked: !endless.clearedRooms[room.key] };
    }
    if (room.shrine && Math.hypot(player.x - room.shrine.x, player.y - room.shrine.y) < 34) {
      return { type: 'shrine', shrine: room.shrine };
    }
    if (room.sw && !sp.switches[room.sw.id] && Math.hypot(player.x - room.sw.x, player.y - room.sw.y) < 26) {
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
    if (act.type === 'stairs') {
      if (act.locked) {
        showToast('この部屋のツインテール教団員をすべて殲滅すると階段が開く！', 2.4);
      } else {
        startEndlessMode(endless.floor + 1);
      }
      return;
    }
    if (act.type === 'shrine') {
      openShrineModal(act.shrine);
    } else if (act.type === 'lore') {
      modalOpen = true;
      audio.shrineChime();
      document.getElementById('lore-title').textContent = act.lore.title;
      document.getElementById('lore-body').textContent = act.lore.text;
      loreModal.classList.add('open');
    } else if (act.type === 'switch') {
      const sp = stProg();
      sp.switches[act.sw.id] = true;
      audio.shrineChime();
      burst(act.sw.x, act.sw.y, PAL.gold2, 16, 65);
      if (act.sw.id === 'shortcut') {
        showToast('中央身廊へのショートカット鉄格子が開いた！', 2.6);
      } else {
        const both = sp.switches.sw1 && sp.switches.sw2;
        showToast(both ? `遠くで${curStageMeta.silverKeyName}の宝室の封印が解ける音が響いた！` : `${act.sw.label}を起動した（残り1つ）`, 2.8);
      }
      saveGame();
      renderMinimap();
    }
  }

  function lvCost() { return 20 + (player.level - 1) * 18; }
  function saveCost() { return endless.active ? 10 : (10 + (player.level - 1) * 9); }
  function refreshModal() {
    const sp = stProg();
    document.getElementById('m-shards').textContent = player.shards;
    document.getElementById('m-lv').textContent = player.level;
    document.getElementById('m-offered').textContent = world.offeredCount || 0;
    const c = lvCost();
    const sc = saveCost();
    document.getElementById('c-save').textContent = `髪束 ${sc}`;
    document.getElementById('m-save').disabled = player.shards < sc;
    const restBtn = document.getElementById('m-rest');
    if (restBtn) restBtn.style.display = endless.active ? 'none' : 'flex';
    const saveLbl = document.querySelector('#m-save span');
    if (saveLbl) {
      saveLbl.textContent = endless.active ? '休息して回復（HP全快・セーブ不可）' : 'セーブする（記録保存・復活地点更新）';
    }
    for (const k of ['hp', 'st', 'atk']) {
      document.getElementById(`c-${k}`).textContent = `髪束 ${c}`;
      document.getElementById(`m-${k}`).disabled = player.shards < c;
    }
    const graceBtn = document.getElementById('m-grace');
    if (!endless.active && ponyEvoStatus && ponyEvoStatus.found && ponyEvoStatus.bonus) {
      const claimed = !!(world.graceClaimedStages && world.graceClaimedStages[`stage${world.stage}`]);
      graceBtn.style.display = 'flex';
      graceBtn.disabled = claimed;
      document.getElementById('lbl-grace').textContent = claimed
        ? '女神の恩寵（受取済）'
        : '女神の恩寵を受け取る';
      document.getElementById('val-grace').textContent = formatGraceSummary(ponyEvoStatus.bonus);
    } else {
      graceBtn.style.display = 'none';
    }
    const offerBtn = document.getElementById('m-offer');
    offerBtn.style.display = (!endless.active && sp.heldBossTail) ? 'flex' : 'none';
    document.getElementById('lbl-offer').textContent = `${curStageMeta.bossTailName}を女神へ捧げる`;

    const nextBtn = document.getElementById('m-next-stage');
    if (!endless.active && sp.bossTailOffered && world.stage < 4) {
      nextBtn.style.display = 'flex';
      document.getElementById('lbl-next-stage').textContent = `Stage ${world.stage + 1}《${STAGE_META[world.stage + 1].name}》へ旅立つ`;
    } else {
      nextBtn.style.display = 'none';
    }
  }

  function openShrineModal(shrine) {
    modalOpen = true;
    audio.shrineChime();
    document.getElementById('m-title').textContent = `女神の祠 — ${shrine.label}`;
    const evoNote = endless.active
      ? '地下隠れ家の祠。髪束を捧げて回復・成長できる（セーブ不可）'
      : (ponyEvoStatus && ponyEvoStatus.found)
        ? `女神の信仰レベル: Lv.${ponyEvoStatus.level}（${ponyEvoStatus.bonus?.label || ''}）`
        : 'ポニーテールの女神像が、静かに祈りを聞き届けている…';
    document.getElementById('m-msg').textContent = evoNote;
    refreshModal();
    modal.classList.add('open');
  }

  document.getElementById('m-rest').onclick = () => {
    if (endless.active) return;
    player.hp = player.maxHp; player.st = player.maxSt;
    player.poisonTimer = 0; player.poisonTick = 0; player.poisonLevel = 0;
    slainInRun = {};
    audio.shrineChime();
    document.getElementById('m-msg').textContent = '祠の前で休息し傷を癒やした。聖堂の異端者たちが蘇る…（未セーブ）';
    refreshModal();
  };

  document.getElementById('m-save').onclick = () => {
    const sc = saveCost();
    if (player.shards < sc) return;
    player.shards -= sc;
    player.hp = player.maxHp; player.st = player.maxSt;
    player.poisonTimer = 0; player.poisonTick = 0; player.poisonLevel = 0;
    audio.shrineChime();
    if (endless.active) {
      document.getElementById('m-msg').textContent = '髪束を捧げて傷と毒を癒やした（地下隠れ家ではセーブ不可）';
      refreshModal();
      return;
    }
    const room = rooms[player.roomKey];
    const sp = stProg();
    slainInRun = {}; // Resting at a Shrine respawns all regular enemies (Dark Souls bonfire rule)
    sp.lastShrineRoom = player.roomKey;
    sp.lastShrinePos = { x: room.shrine.x, y: room.shrine.y + 34 };
    saveGame();
    document.getElementById('m-msg').textContent = '髪束を捧げ記録と復活地点を刻んだ。聖堂の異端者たちが蘇る…';
    refreshModal();
  };

  function upgradeStat(k) {
    const c = lvCost();
    if (player.shards < c) return;
    player.shards -= c; player.level++;
    if (k === 'hp') { player.maxHp += 10; player.hp = player.maxHp; }
    if (k === 'st') { player.maxSt += 6; player.st = player.maxSt; }
    if (k === 'atk') { player.atk += 3; }
    if (!endless.active) saveGame();
    audio.shrineChime();
    document.getElementById('m-msg').textContent = 'ポニーテールに聖なる女神の加護が宿った。';
    refreshModal();
  }
  document.getElementById('m-hp').onclick = () => upgradeStat('hp');
  document.getElementById('m-st').onclick = () => upgradeStat('st');
  document.getElementById('m-atk').onclick = () => upgradeStat('atk');
  document.getElementById('m-grace').onclick = () => claimStageGrace();

  document.getElementById('m-offer').onclick = () => {
    const sp = stProg();
    if (!sp.heldBossTail) return;
    sp.heldBossTail = false;
    sp.bossTailOffered = true;
    world.offeredCount = [1, 2, 3, 4].filter(i => world.stages[i]?.bossTailOffered).length;
    saveGame();
    modalOpen = false; modal.classList.remove('open');
    audio.severTail();
    const sh = rooms[player.roomKey].shrine;
    if (sh) burst(sh.x, sh.y, PAL.gold2, 32, 95);
    if (world.stage >= 4) playDivineRetributionCutscene();
    else openClearModal();
  };
  document.getElementById('m-next-stage').onclick = () => {
    modalOpen = false; modal.classList.remove('open');
    advanceToStage(world.stage + 1);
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
    const sp = stProg();
    if (doorType === 'open') return true;
    if (doorType === 'iron') return !!sp.unlockedDoors.iron;
    if (doorType === 'silver') return !!sp.unlockedDoors.silver;
    if (doorType === 'switch') return !!(sp.switches.sw1 && sp.switches.sw2);
    if (doorType === 'short') return !!sp.switches.shortcut;
    return false;
  }

  function tryUnlockOrNotify(doorType) {
    if (bossLocked) { showToast('ボス戦中は扉が閉ざされている！', 1.5); return false; }
    const sp = stProg();
    if (doorType === 'iron') {
      if (sp.collected.ironKey) {
        sp.unlockedDoors.iron = true;
        audio.shrineChime();
        showToast(`${curStageMeta.ironKeyName}で東翼の扉を開いた！`, 2.2);
        saveGame(); renderMinimap();
        return true;
      }
      showToast(`${curStageMeta.ironKeyName}が必要だ（西側の地下礼拝所を探せ）`, 1.8);
      return false;
    }
    if (doorType === 'silver') {
      if (sp.collected.silverKey) {
        sp.unlockedDoors.silver = true;
        audio.shrineChime();
        showToast(`${curStageMeta.silverKeyName}で至聖所の扉を開いた！`, 2.4);
        saveGame(); renderMinimap();
        return true;
      }
      showToast(`${curStageMeta.silverKeyName}が必要だ（東翼の封印を解け）`, 1.8);
      return false;
    }
    if (doorType === 'switch') {
      showToast('東翼の2つの仕掛けを起動すれば開くようだ', 1.8);
      return false;
    }
    if (doorType === 'short') {
      showToast('反対側の祠にあるレバーで開く鉄格子だ', 1.8);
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
    if (world.clearTimeSeconds === null) {
      world.playSeconds = (world.playSeconds || 0) + dt;
    }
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
      if (endless.active) {
        if (player.t > 1.8 && !modalOpen) {
          modalOpen = true;
          document.getElementById('el-floor').textContent = `B${endless.floor}F`;
          document.getElementById('el-kills').textContent = `${endless.kills}体`;
          document.getElementById('el-best').textContent = `B${world.endlessBestFloor || endless.floor}F ／ ${world.endlessBestKills || endless.kills}体`;
          endlessOverModal.classList.add('open');
        }
        return;
      }
      if (player.t > 2.2) {
        const sp = stProg();
        slainInRun = {}; // Dying respawns all regular enemies (Dark Souls rule)
        player.hp = player.maxHp; player.st = player.maxSt;
        player.poisonTimer = 0; player.poisonTick = 0; player.poisonLevel = 0; player.iceVx = 0; player.iceVy = 0;
        player.state = 'idle';
        player.x = sp.lastShrinePos.x;
        player.y = sp.lastShrinePos.y;
        enterRoom(sp.lastShrineRoom, false);
      }
      return;
    }

    // Poison / Toxic DoT: 30s duration, 2% (poison) or 4% (toxic) maxHp damage every 3 seconds
    if (player.poisonTimer > 0 && player.state !== 'dead') {
      const isToxic = player.poisonLevel >= 2;
      player.poisonTimer = Math.max(0, player.poisonTimer - dt);
      player.poisonTick += dt;
      if (Math.random() < dt * (isToxic ? 6.0 : 3.5)) {
        particles.push({
          x: player.x + (Math.random() - 0.5) * 10, y: player.y - 6,
          vx: (Math.random() - 0.5) * 10, vy: -14 - Math.random() * 10,
          life: 0.35, col: isToxic ? '#a855f7' : '#63a845'
        });
      }
      if (player.poisonTick >= 3.0) {
        player.poisonTick -= 3.0;
        const rate = isToxic ? 0.04 : 0.02;
        const pDmg = Math.max(isToxic ? 4 : 2, Math.round(player.maxHp * rate));
        player.hp = Math.max(0, player.hp - pDmg);
        dmgNums.push({ x: player.x, y: player.y - 16, vy: -20, text: `-${pDmg}`, life: 0.65, col: isToxic ? '#d98cff' : '#9ef078' });
        if (player.hp <= 0) {
          player.poisonTimer = 0; player.poisonTick = 0; player.poisonLevel = 0;
          killPlayer(); // bypasses invuln frames so HP 0 never zombies!
          return;
        }
      }
      if (player.poisonTimer <= 0) { player.poisonTick = 0; player.poisonLevel = 0; }
    }

    // Determine terrain under player's feet (water / sand / ice / sandTrap)
    const curRoom = rooms[player.roomKey];
    let terrain = null;
    for (const z of (curRoom.zones || [])) {
      if (player.x >= z.x && player.x <= z.x + z.w && player.y >= z.y && player.y <= z.y + z.h) {
        terrain = z.type; break;
      }
    }
    let inSandTrap = false;
    for (const st of sandTraps) {
      if (Math.hypot(player.x - st.x, player.y - st.y) < st.r + player.r) {
        inSandTrap = true; break;
      }
    }

    player.moving = false;
    if (player.state === 'idle') {
      const baseSpd = 78;
      const spdMult = inSandTrap ? 0.34 : terrain === 'water' ? 0.58 : terrain === 'sand' ? 0.62 : 1.0;

      if (terrain === 'ice' && !inSandTrap) {
        // Sliding ice momentum physics!
        const accel = 185;
        player.iceVx += mx * accel * dt;
        player.iceVy += my * accel * dt;
        const drag = Math.pow(0.24, dt);
        player.iceVx *= drag; player.iceVy *= drag;
        const spd = Math.hypot(player.iceVx, player.iceVy);
        if (spd > 96) { player.iceVx = (player.iceVx / spd) * 96; player.iceVy = (player.iceVy / spd) * 96; }
        player.x += player.iceVx * dt;
        player.y += player.iceVy * dt;
      } else {
        player.iceVx *= Math.pow(0.01, dt); player.iceVy *= Math.pow(0.01, dt);
        player.x += mx * baseSpd * spdMult * dt;
        player.y += my * baseSpd * spdMult * dt;
      }

      if (len > 0.1) {
        player.angle = Math.atan2(my, mx);
        player.moving = true;
        const prevStep = Math.floor(player.walkPhase / Math.PI);
        player.walkPhase += dt * (terrain === 'water' || terrain === 'sand' ? 8.5 : 11.5) * Math.min(1, len);
        const curStep = Math.floor(player.walkPhase / Math.PI);
        if (curStep > prevStep) {
          audio.footstep(curStep);
          const pCol = terrain === 'water' ? 'rgba(135,205,224,0.6)'
            : terrain === 'sand' ? 'rgba(218,182,120,0.6)'
            : terrain === 'ice' ? 'rgba(215,240,255,0.65)'
            : 'rgba(180,170,160,0.45)';
          particles.push({
            x: player.x + (Math.random() - 0.5) * 4, y: player.y + 4,
            vx: -mx * 14 + (Math.random() - 0.5) * 8, vy: -my * 14 - 4,
            life: 0.24, col: pCol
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
      if (en.hp <= 0 || en.submerged || player.hitIds.has(en.id)) continue;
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
          showToast(`${curStageMeta.bossName}が狂乱した…！`, 2.4);
        }
        if (en.hp <= 0) handleEnemyDeath(en);
      }
    }
  }

  function handleEnemyDeath(en) {
    drops.push({ x: en.x, y: en.y, type: 'shard', amount: en.drop });
    burst(en.x, en.y, PAL.gold2, 12, 55);
    if (endless.active) {
      endless.kills++;
      if (en.spawnIdx !== undefined) {
        if (!endless.slain[player.roomKey]) endless.slain[player.roomKey] = {};
        endless.slain[player.roomKey][en.spawnIdx] = true;
      }
      if (en.boss) {
        bossLocked = false;
        audio.severTail();
        audio.setBgm('explore');
        showBanner('深層守護者を殲滅', '地下階段の封印が弱まった', '#dec285', 2.4);
      }
      if (activeEnemies.every(e => e.hp <= 0)) {
        endless.clearedRooms[player.roomKey] = true;
        if (rooms[player.roomKey].stairs) {
          audio.shrineChime();
          showToast(`階段の封印が解けた！ B${endless.floor + 1}F へ降りられる`, 3.0);
        }
        renderMinimap();
      }
      return;
    }
    if (en.boss) {
      const sp = stProg();
      sp.bossDefeated = true;
      bossLocked = false;
      audio.severTail();
      audio.setBgm('explore');
      drops.push({ x: en.x, y: en.y + 12, type: 'bossTail', amount: 1 });
      showBanner('双尾を断ち切った', `${curStageMeta.bossTailName}を拾い、南の祠へ捧げよ`, '#dec285', 3.4);
      saveGame();
      renderMinimap();
    } else if (en.spawnIdx !== undefined) {
      if (!slainInRun[player.roomKey]) slainInRun[player.roomKey] = {};
      slainInRun[player.roomKey][en.spawnIdx] = true;
    }
  }

  function updateEnemies(dt) {
    if (bossIntroWait > 0) {
      bossIntroWait = Math.max(0, bossIntroWait - dt);
      return;
    }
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
          const atkRange = en.boss ? 128 : (en.kind === 'acolyte' ? 92 : (en.kind === 'poisoner' ? 70 : 28));
          if (dist > atkRange) {
            const sp = enraged ? en.spd * 1.25 : en.spd;
            en.x += Math.cos(en.ang) * sp * dt;
            en.y += Math.sin(en.ang) * sp * dt;
          } else if (en.cd <= 0) {
            en.st = 'windup'; en.t = 0;
            if (en.boss) {
              const r = Math.random();
              if (dist > 54) {
                // Mid / Far range: ONLY choose attacks that actually reach the player (no melee whiffs!)
                if (en.stageTheme === 'water' && r < 0.30) {
                  en.pat = 'submerge'; en.windupDur = 0.80; en.submerged = true;
                } else if (en.stageTheme === 'desert' && r < 0.32) {
                  en.pat = 'sandTrap'; en.windupDur = 0.56;
                } else if (en.stageTheme === 'snow' && r < 0.36) {
                  en.pat = 'iceSpin'; en.windupDur = 0.48;
                } else if (r < 0.72) {
                  en.pat = 'vacuum'; en.windupDur = enraged ? 0.70 : 0.82;
                  audio.chargeTick(0.8);
                } else if (dist <= 92 && r < 0.88) {
                  en.pat = 'pincer'; en.windupDur = enraged ? 0.34 : 0.38;
                } else {
                  en.pat = 'bell'; en.windupDur = 0.66;
                }
              } else {
                // Close range: snappy melee whip / pincer + occasional signature / shockwave
                if (r < 0.44) {
                  en.pat = 'whip'; en.windupDur = enraged ? 0.32 : 0.37;
                } else if (r < 0.68) {
                  en.pat = 'pincer'; en.windupDur = enraged ? 0.34 : 0.38;
                } else if (en.stageTheme === 'water' && r < 0.82) {
                  en.pat = 'submerge'; en.windupDur = 0.78; en.submerged = true;
                } else if (en.stageTheme === 'desert' && r < 0.82) {
                  en.pat = 'sandTrap'; en.windupDur = 0.55;
                } else if (en.stageTheme === 'snow' && r < 0.86) {
                  en.pat = 'iceSpin'; en.windupDur = 0.46;
                } else {
                  en.pat = 'bell'; en.windupDur = 0.64;
                }
              }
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
        // Boss tracks player slightly during vacuum blade charge-up!
        if (en.pat === 'vacuum') {
          en.ang = Math.atan2(player.y - en.y, player.x - en.x);
          if (Math.random() < dt * 16) {
            const ca = Math.random() * Math.PI * 2;
            particles.push({
              x: en.x + Math.cos(ca) * 20, y: en.y - 6 + Math.sin(ca) * 20,
              vx: -Math.cos(ca) * 45, vy: -Math.sin(ca) * 45,
              life: 0.28, col: en.stageTheme === 'snow' ? '#c3e8ff' : en.stageTheme === 'water' ? '#7bd0e6' : PAL.crimson4
            });
          }
        }
        // Stage 2 Drowned Mother glides underwater toward player while submerged!
        if (en.pat === 'submerge') {
          const sa = Math.atan2(player.y - en.y, player.x - en.x);
          en.x += Math.cos(sa) * 62 * dt;
          en.y += Math.sin(sa) * 62 * dt;
        }
        if (en.t >= en.windupDur) {
          en.st = 'attack'; en.t = 0;
          if (en.pat === 'vacuum') {
            // Unleash Twin-Tail Vacuum Blades! (2-spread normally, 3-fan in Phase 2 or Stage 4!)
            audio.spinAttack();
            const spreads = (enraged || en.stageTheme === 'snow') ? [-0.28, 0, 0.28] : [-0.17, 0.17];
            const bSpd = en.stageTheme === 'snow' ? 168 : 148;
            for (const spA of spreads) {
              const a = en.ang + spA;
              vacuumBlades.push({
                x: en.x + Math.cos(a) * 14, y: en.y + Math.sin(a) * 14,
                vx: Math.cos(a) * bSpd, vy: Math.sin(a) * bSpd,
                ang: a, atk: Math.round(en.atk * 0.9), life: 2.2, theme: en.stageTheme
              });
            }
            burst(en.x, en.y, PAL.crimson3, 12, 65);
          } else if (en.pat === 'submerge') {
            en.submerged = false;
            audio.severTail();
            burst(en.x, en.y, '#7bd0e6', 16, 75);
            if (Math.hypot(player.x - en.x, player.y - en.y) < 32 + player.r) {
              damagePlayer(en.atk);
            }
          } else if (en.pat === 'sandTrap') {
            audio.bowSlam();
            for (const off of [-26, 26]) {
              const tx = Math.max(WALL + 22, Math.min(RW - WALL - 22, player.x + off));
              const ty = Math.max(WALL + 22, Math.min(RH - WALL - 22, player.y + (Math.random() - 0.5) * 24));
              sandTraps.push({ x: tx, y: ty, r: 22, life: 6.5, tick: 0 });
              burst(tx, ty, PAL.gold2, 10, 45);
            }
          } else if (en.pat === 'iceSpin') {
            audio.spinAttack();
            en.dashVx = Math.cos(en.ang) * 165;
            en.dashVy = Math.sin(en.ang) * 165;
            burst(en.x, en.y, '#c3e8ff', 14, 70);
          } else if (en.pat === 'bell') {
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
            audio.bowSlam();
            en.dashVx = Math.cos(en.ang) * 155;
            en.dashVy = Math.sin(en.ang) * 155;
          } else {
            if (en.boss) {
              audio.bowSlam();
              en.x += Math.cos(en.ang) * 8;
              en.y += Math.sin(en.ang) * 8;
            }
            const reach = en.boss ? 28 : 16;
            const rad = en.boss ? 22 : 13;
            const hx = en.x + Math.cos(en.ang) * reach;
            const hy = en.y + Math.sin(en.ang) * reach;
            if (Math.hypot(player.x - hx, player.y - hy) < rad + player.r) {
              damagePlayer(en.atk);
            }
            burst(hx, hy, PAL.crimson2, en.boss ? 12 : 8, en.boss ? 55 : 45);
          }
        }
      } else if (en.st === 'attack') {
        en.t += dt;
        if (en.pat === 'pincer' || en.pat === 'iceSpin') {
          en.x += en.dashVx * dt; en.y += en.dashVy * dt;
          const damp = en.pat === 'iceSpin' ? 0.22 : 0.06;
          en.dashVx *= Math.pow(damp, dt); en.dashVy *= Math.pow(damp, dt);
          const hitR = en.pat === 'iceSpin' ? 28 : 22;
          if (Math.hypot(player.x - en.x, player.y - en.y) < hitR + player.r) {
            damagePlayer(en.atk);
          }
        }
        const dur = (en.pat === 'pincer' || en.pat === 'iceSpin') ? 0.48 : 0.28;
        if (en.t >= dur) {
          en.st = 'idle';
          en.cd = en.boss ? (en.pat === 'pincer' ? 0.95 : (enraged ? 0.72 : 0.96)) : 1.25;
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

    // 1.5. Floor Pop-Up Iron Spike Traps
    for (const sp of spikeTimers) {
      sp.timer += dt;
      const cyc = sp.timer % sp.interval;
      const wasActive = sp.active;
      sp.active = cyc >= (sp.interval - sp.activeDur);
      sp.warn = !sp.active && cyc >= (sp.interval - sp.activeDur - 0.55);
      if (!wasActive && sp.active) {
        audio.playNoise(0.08, 1350, 0.14);
      }
      for (const id of Object.keys(sp.enemyHitCd)) {
        sp.enemyHitCd[id] -= dt;
        if (sp.enemyHitCd[id] <= 0) delete sp.enemyHitCd[id];
      }
      if (sp.active) {
        if (player.state !== 'dead' && player.x > sp.x + 2 && player.x < sp.x + sp.w - 2 && player.y > sp.y + 2 && player.y < sp.y + sp.h - 2) {
          damagePlayer(16);
        }
        // Enemies lured onto active spikes also take damage!
        for (const en of activeEnemies) {
          if (en.hp <= 0 || en.boss || sp.enemyHitCd[en.id]) continue;
          if (en.x > sp.x + 2 && en.x < sp.x + sp.w - 2 && en.y > sp.y + 2 && en.y < sp.y + sp.h - 2) {
            en.hp -= 12; en.flash = 0.12;
            sp.enemyHitCd[en.id] = 0.65;
            burst(en.x, en.y, PAL.crimson3, 5, 40);
            dmgNums.push({ x: en.x, y: en.y - 14, vy: -22, text: '-12', life: 0.55, col: PAL.crimson4 });
            if (en.hp <= 0) handleEnemyDeath(en);
          }
        }
      }
    }

    // 2. Lingering Poison Clouds (stacking a second cloud while poisoned escalates to 猛毒!)
    for (let i = poisonClouds.length - 1; i >= 0; i--) {
      const c = poisonClouds[i];
      c.life -= dt;
      if (player.state !== 'dead' && player.inv <= 0 && !c.hitPlayer && Math.hypot(player.x - c.x, player.y - c.y) < c.r + player.r) {
        c.hitPlayer = true;
        if (player.poisonTimer <= 0 || player.poisonLevel === 0) {
          player.poisonLevel = 1;
          player.poisonTick = 0;
          player.poisonTimer = 30.0;
          showToast('毒に侵された！（30秒間・3秒ごとに2%減少）', 2.4);
        } else if (player.poisonLevel === 1) {
          player.poisonLevel = 2;
          player.poisonTimer = 30.0;
          burst(player.x, player.y, '#a855f7', 12, 55);
          showToast('猛毒に侵された！（30秒間・3秒ごとに4%減少）', 2.8);
        } else {
          player.poisonTimer = 30.0;
        }
      }
      if (c.life <= 0) poisonClouds.splice(i, 1);
    }

    // 3. Stage 3 Boss Sand-Thread Traps
    for (let i = sandTraps.length - 1; i >= 0; i--) {
      const st = sandTraps[i];
      st.life -= dt;
      if (player.state !== 'dead' && Math.hypot(player.x - st.x, player.y - st.y) < st.r + player.r) {
        st.tick += dt;
        if (st.tick >= 0.75) {
          st.tick = 0;
          damagePlayer(8);
        }
      }
      if (st.life <= 0) sandTraps.splice(i, 1);
    }

    // 4. Boss Twin-Tail Vacuum Blades (blocked by pillars/walls, dodgeable with i-frames!)
    for (let i = vacuumBlades.length - 1; i >= 0; i--) {
      const b = vacuumBlades[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      let hitSolid = b.life <= 0 || b.x < WALL || b.x > RW - WALL || b.y < WALL || b.y > RH - WALL;
      if (!hitSolid) {
        for (const o of obstacles) {
          if (b.x > o.x && b.x < o.x + o.w && b.y > o.y && b.y < o.y + o.h) {
            hitSolid = true; break;
          }
        }
      }
      if (hitSolid) {
        burst(b.x, b.y, PAL.crimson3, 6, 45);
        vacuumBlades.splice(i, 1);
        continue;
      }
      if (player.state !== 'dead' && Math.hypot(player.x - b.x, player.y - b.y) < player.r + 9) {
        damagePlayer(b.atk);
        vacuumBlades.splice(i, 1);
      }
    }
  }

  function killPlayer() {
    if (player.state === 'dead') return;
    player.hp = 0;
    player.state = 'dead'; player.t = 0;
    audio.death();
    if (endless.active) {
      let updated = false;
      if (endless.floor > (world.endlessBestFloor || 0)) { world.endlessBestFloor = endless.floor; updated = true; }
      if (endless.kills > (world.endlessBestKills || 0)) { world.endlessBestKills = endless.kills; updated = true; }
      if (updated) saveGame();
      showBanner('YOU DIED', `地下隠れ家 B${endless.floor}F にて力尽きた（殲滅 ${endless.kills}体）`, '#9c2d3b', 1.8);
    } else {
      world.deaths = (world.deaths || 0) + 1;
      if (player.shards > 0) {
        bloodstain = { stage: world.stage, roomKey: player.roomKey, x: player.x, y: player.y, amount: player.shards };
        player.shards = 0;
      }
      renderMinimap();
      showBanner('YOU DIED', '髪束はその場に落ちた…\n最後に休んだ祠へ戻されます', '#9c2d3b', 2.2);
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
      killPlayer();
    } else {
      player.state = 'hurt'; player.t = 0;
    }
  }

  function updateItemsAndDrops(dt) {
    if (player.state === 'dead') return;
    const room = rooms[player.roomKey];
    const sp = stProg();
    // Room fixed item (Key or Shard Cache)
    if (room.item && !sp.collected[room.item.id]) {
      if (Math.hypot(player.x - room.item.x, player.y - room.item.y) < 16) {
        sp.collected[room.item.id] = true;
        audio.shrineChime();
        burst(room.item.x, room.item.y, PAL.gold2, 16, 65);
        if (room.item.type === 'ironKey') {
          showToast(`【${curStageMeta.ironKeyName}】を手に入れた！（鉄格子の扉が開く）`, 3.0);
        } else if (room.item.type === 'silverKey') {
          showToast(`【${curStageMeta.silverKeyName}】を手に入れた！（至聖所の扉が開く）`, 3.0);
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
          sp.heldBossTail = true;
          audio.shrineChime();
          showToast(`【${curStageMeta.bossTailName}】を取得！南の祠で女神に捧げよ`, 3.2);
          saveGame();
        }
        drops.splice(i, 1);
      }
    }

    // Bloodstain recovery (Campaign only — isolated from Endless Mode!)
    if (!endless.active && bloodstain && bloodstain.stage === world.stage && bloodstain.roomKey === player.roomKey) {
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
    hpFill.classList.toggle('poisoned', player.poisonTimer > 0 && player.poisonLevel < 2);
    hpFill.classList.toggle('toxic', player.poisonTimer > 0 && player.poisonLevel >= 2);
    stFill.style.width = `${(player.st / player.maxSt) * 100}%`;
    lvVal.textContent = player.level;
    shardsVal.textContent = player.shards;

    const sp = stProg();
    let kHtml = '';
    if (player.poisonTimer > 0) {
      if (player.poisonLevel >= 2) {
        kHtml += `<span class="key-badge" style="border-color:#a855f7;color:#e9b8ff;">猛毒 ${Math.ceil(player.poisonTimer)}s</span>`;
      } else {
        kHtml += `<span class="key-badge" style="border-color:#63a845;color:#9ef078;">毒 ${Math.ceil(player.poisonTimer)}s</span>`;
      }
    }
    if (endless.active) {
      kHtml += `<span class="key-badge" style="border-color:#b82538;color:#f4c0c6;">B${endless.floor}F</span>`;
      kHtml += `<span class="key-badge" style="border-color:#dec285;color:#f2dfb0;">殲滅 ${endless.kills}</span>`;
    } else {
      if (sp.collected.ironKey) kHtml += '<span class="key-badge">鉄鍵</span>';
      if (sp.collected.silverKey) kHtml += '<span class="key-badge" style="border-color:#dcd3c7;color:#fff;">銀鍵</span>';
      if (sp.heldBossTail) kHtml += '<span class="key-badge" style="border-color:#b82538;color:#f0a8b0;">ボスの双尾</span>';
    }
    if (kHtml !== updateHUD.prevKeysHtml) {
      keysRow.innerHTML = kHtml;
      updateHUD.prevKeysHtml = kHtml;
    }

    const boss = activeEnemies.find(e => e.boss && e.hp > 0);
    bossHud.style.opacity = boss ? '1' : '0';
    if (boss) bossFill.style.width = `${(boss.hp / boss.maxHp) * 100}%`;

    const act = getContextAction();
    if (act && player.state !== 'dead' && !modalOpen && !transition && !titleOpen) {
      actionBtn.style.display = 'block';
      actionBtn.textContent = act.type === 'stairs'
        ? (act.locked ? '階段は封印中（敵を殲滅せよ）' : `B${endless.floor + 1}F へ降りる（階段）`)
        : act.type === 'shrine' ? `${act.shrine.label}に祈る`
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
    const sp = stProg();
    // Cached high-density stone masonry per stage theme
    ctx.drawImage(getRoomBackground(room, RW, RH, WALL, curStageMeta.theme), 0, 0);

    // Stage terrain zones (Water / Deep Sand / Slippery Ice)
    drawZones(ctx, room.zones, time);

    // Floor Pop-Up Iron Spike Traps
    for (const sp of spikeTimers) {
      const sx = Math.round(sp.x * S), sy = Math.round(sp.y * S);
      const sw = Math.round(sp.w * S), sh = Math.round(sp.h * S);
      // Dark iron floor grate base
      px(ctx, sx, sy, sw, sh, PAL.ink);
      px(ctx, sx + 2, sy + 2, sw - 4, sh - 4, sp.warn ? '#362328' : '#25212b');
      px(ctx, sx + 4, sy + 4, sw - 8, sh - 8, '#17141c');
      // 3x3 spike sockets & protruding steel spikes
      const cols = 3, rows = 3;
      const cellW = (sw - 12) / cols, cellH = (sh - 12) / rows;
      for (let ry = 0; ry < rows; ry++) {
        for (let rx = 0; rx < cols; rx++) {
          const hx = Math.round(sx + 6 + rx * cellW + cellW / 2);
          const hy = Math.round(sy + 6 + ry * cellH + cellH / 2);
          px(ctx, hx - 3, hy - 3, 6, 6, '#08060c');
          if (sp.warn) {
            // Telegraph glint + emerging spike tips
            px(ctx, hx - 2, hy - 2, 4, 4, '#c2515c');
            px(ctx, hx - 1, hy - 3, 2, 3, PAL.gold3);
          } else if (sp.active) {
            // Fully thrust iron spikes with crimson-stained tips
            px(ctx, hx - 4, hy + 1, 8, 3, 'rgba(0,0,0,0.6)');
            px(ctx, hx - 3, hy - 4, 6, 7, PAL.stone4);
            px(ctx, hx - 2, hy - 10, 4, 12, PAL.bone2);
            px(ctx, hx - 1, hy - 13, 2, 5, PAL.crimson4);
            px(ctx, hx, hy - 14, 1, 3, '#fff');
          }
        }
      }
    }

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
    if (room.sw) drawSwitch(ctx, room.sw.x, room.sw.y, !!sp.switches[room.sw.id]);

    // Dropped Weathered Letter / Scribbled Note on the floor (1 per stage)
    if (room.lore) {
      const lx = Math.round(room.lore.x * S), ly = Math.round(room.lore.y * S);
      // Faint candlelight glint
      const glow = 0.16 + Math.sin(time * 3.5) * 0.08;
      ctx.fillStyle = `rgba(222, 194, 133, ${glow})`;
      ctx.beginPath(); ctx.arc(lx, ly, 16, 0, Math.PI * 2); ctx.fill();
      // Slightly tilted yellowed parchment sheet with crimson wax smudge
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(-0.18);
      px(ctx, -10, -7, 20, 14, PAL.ink);
      px(ctx, -9, -6, 18, 12, PAL.bone2);
      px(ctx, -8, -5, 16, 10, PAL.bone3);
      // Scribbled ink lines
      px(ctx, -6, -3, 11, 1, PAL.ink);
      px(ctx, -6, 0, 9, 1, PAL.ink);
      px(ctx, -6, 3, 7, 1, PAL.ink);
      // Crimson wax seal / bloodstain corner
      px(ctx, 4, 1, 3, 3, PAL.crimson3);
      ctx.restore();
    }

    // Shrine
    if (room.shrine) {
      drawShrine(ctx, room.shrine.x, room.shrine.y, time, sp.lastShrineRoom === room.key);
    }

    // Endless Mode Descending Staircase
    if (room.stairs) {
      const sx = Math.round(room.stairs.x * S);
      const sy = Math.round(room.stairs.y * S);
      const unlocked = !endless.active || !!endless.clearedRooms[room.key];
      const glowAlpha = unlocked ? (0.26 + Math.sin(time * 4) * 0.1) : 0.14;
      ctx.fillStyle = unlocked ? `rgba(222, 194, 133, ${glowAlpha})` : `rgba(161, 47, 63, ${glowAlpha})`;
      ctx.beginPath(); ctx.arc(sx, sy, 30, 0, Math.PI * 2); ctx.fill();
      // Stone stairwell frame
      px(ctx, sx - 22, sy - 18, 44, 36, PAL.ink);
      px(ctx, sx - 20, sy - 16, 40, 32, PAL.stone4);
      px(ctx, sx - 16, sy - 12, 32, 24, '#08060c');
      // Descending stone steps
      for (let i = 0; i < 5; i++) {
        const shade = ['#4e4759', '#3d3747', '#2c2734', '#1d1924', '#110e16'][i];
        px(ctx, sx - 14, sy - 10 + i * 4, 28, 3, shade);
      }
      if (!unlocked) {
        // Crimson seal bars over locked staircase
        px(ctx, sx - 16, sy - 2, 32, 4, PAL.crimson3);
        px(ctx, sx - 2, sy - 12, 4, 24, PAL.crimson3);
      } else {
        // Golden down-arrow glint
        const bob = Math.round(Math.sin(time * 5) * 2);
        px(ctx, sx - 5, sy - 2 + bob, 10, 3, PAL.gold3);
        px(ctx, sx - 3, sy + 1 + bob, 6, 3, PAL.gold4);
        px(ctx, sx - 1, sy + 4 + bob, 2, 2, PAL.gold4);
      }
    }

    // Collectible item
    if (drawLiveItems && room.item && !sp.collected[room.item.id]) {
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
    // Bloodstain (glowing severed hair-relic — Campaign only!)
    if (!endless.active && bloodstain && bloodstain.stage === world.stage && bloodstain.roomKey === room.key) {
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

    // Stage 3 Boss Sand-Thread Traps
    for (const st of sandTraps) {
      const sx = st.x * S, sy = st.y * S, sr = st.r * S;
      ctx.fillStyle = 'rgba(173, 132, 68, 0.34)';
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(218, 178, 102, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.stroke();
      // Woven web threads
      ctx.beginPath();
      ctx.moveTo(sx - sr, sy); ctx.lineTo(sx + sr, sy);
      ctx.moveTo(sx, sy - sr); ctx.lineTo(sx, sy + sr);
      ctx.stroke();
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

    // Boss Twin-Tail Vacuum Blades (curving luminous crescent energy slashes!)
    for (const b of vacuumBlades) {
      ctx.save();
      ctx.translate(b.x * S, b.y * S);
      ctx.rotate(b.ang);
      const outerCol = b.theme === 'snow' ? '#89c4f4' : b.theme === 'water' ? '#5bb8d4' : b.theme === 'desert' ? '#d4a259' : PAL.crimson3;
      const innerCol = b.theme === 'snow' ? '#eef8ff' : PAL.gold4;
      ctx.strokeStyle = outerCol; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(-4, 0, 18, -0.95, 0.95); ctx.stroke();
      ctx.strokeStyle = innerCol; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(-2, 0, 18, -0.75, 0.75); ctx.stroke();
      ctx.restore();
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
        fn: () => drawSister(ctx, player.x, player.y, player.angle, player.state, player.t, player.dur, player.charge, player.inv, time, player.moving, player.walkPhase, world.skin || 'default')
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
    // Floating stage motes (ash / mist / sand / snow)
    ctx.fillStyle = curStageMeta.theme === 'snow' ? 'rgba(235, 245, 255, 0.55)'
      : curStageMeta.theme === 'desert' ? 'rgba(222, 186, 122, 0.38)'
      : curStageMeta.theme === 'water' ? 'rgba(155, 210, 230, 0.30)'
      : 'rgba(216, 207, 196, 0.28)';
    for (const a of ash) ctx.fillRect(Math.round(a.x * S), Math.round(a.y * S), curStageMeta.theme === 'snow' ? 3 : 2, curStageMeta.theme === 'snow' ? 3 : 2);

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
    const sp = stProg();
    const visitedMap = endless.active ? endless.visited : sp.visited;
    mmCtx.fillStyle = '#09070c';
    mmCtx.fillRect(0, 0, 78, 64);
    const cellW = 13, cellH = 13, padX = 6, padY = 6;
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        const key = `${gx},${gy}`;
        const room = rooms[key];
        if (!room) continue;
        const x = padX + gx * cellW;
        const y = padY + gy * cellH;
        const visited = !!visitedMap[key];
        const isCur = player.roomKey === key;

        if (!visited && !room.isBossRoom) {
          mmCtx.fillStyle = '#14111a';
          mmCtx.fillRect(x + 1, y + 1, cellW - 2, cellH - 2);
          continue;
        }
        const clearedEndless = endless.active && !!endless.clearedRooms[key];
        mmCtx.fillStyle = isCur ? '#dcd3c7'
          : room.stairs ? '#5e141c'
          : room.isBossRoom ? '#5e141c'
          : clearedEndless ? '#3b3347'
          : '#2e2938';
        mmCtx.fillRect(x + 1, y + 1, cellW - 2, cellH - 2);

        if (room.stairs && visited) {
          mmCtx.fillStyle = endless.clearedRooms[key] ? '#f2dfb0' : '#c2515c';
          mmCtx.fillRect(x + 4, y + 4, 5, 5);
        }
        if (room.shrine) {
          mmCtx.fillStyle = '#dec285';
          mmCtx.fillRect(x + 5, y + 5, 3, 3);
        }
        if (!endless.active && visited && ((room.item && !sp.collected[room.item.id]) || (room.sw && !sp.switches[room.sw.id]))) {
          mmCtx.fillStyle = '#73c2fb';
          mmCtx.fillRect(x + 5, y + 5, 3, 3);
        }
        if (!endless.active && room.isBossRoom && !sp.bossDefeated) {
          mmCtx.fillStyle = '#c2515c';
          mmCtx.fillRect(x + 4, y + 4, 5, 5);
        }
        if (!endless.active && bloodstain && bloodstain.stage === world.stage && bloodstain.roomKey === key) {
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
