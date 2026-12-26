// MONO BRAID — Complete 4-Stage Campaign (4 x 20 = 80 Connected Rooms)
// Stage 1: 朽ちた鐘楼聖堂 (Cathedral)
// Stage 2: 水没せし洗礼神殿 (~20% Submerged Water — slows movement)
// Stage 3: 風化の砂漠神殿 (Deep Sand — slows movement + sand traps)
// Stage 4: 凍てつく贖罪の雪神殿 (Ice Floors — sliding momentum physics)
window.StageData = (() => {
  const RW = 240;
  const RH = 384;
  const WALL = 18;
  const DOOR_W = 44;
  const DOOR_H = 48;

  const STAGE_META = {
    1: {
      id: 1,
      name: '朽ちた鐘楼聖堂',
      theme: 'cathedral',
      bossName: '鐘守の双尾司祭',
      bossTailName: '鐘守の双尾',
      ironKeyName: '錆びた鉄鍵',
      silverKeyName: '聖堂の銀鍵',
      nextTeaser: 'Stage 2《水没せし洗礼神殿》— 膝まで浸かる冷たい聖水が足を取る',
      bossHp: 340, bossAtk: 26, bossSpd: 34, bossDrop: 120
    },
    2: {
      id: 2,
      name: '水没せし洗礼神殿',
      theme: 'water',
      bossName: '溺死の双尾聖母',
      bossTailName: '溺死聖母の双尾',
      ironKeyName: '水門の鉄鍵',
      silverKeyName: '聖水殿の銀鍵',
      nextTeaser: 'Stage 3《風化の砂漠神殿》— 深い砂と砂糸の罠が巡礼者を呑む',
      bossHp: 440, bossAtk: 30, bossSpd: 36, bossDrop: 180
    },
    3: {
      id: 3,
      name: '風化の砂漠神殿',
      theme: 'desert',
      bossName: '砂織の双尾預言者',
      bossTailName: '砂織預言者の双尾',
      ironKeyName: '砂葬の鉄鍵',
      silverKeyName: '黄金灰の銀鍵',
      nextTeaser: 'Stage 4《凍てつく贖罪の雪神殿》— 氷床が滑る最終聖域、白銀の双尾教皇が待つ',
      bossHp: 540, bossAtk: 34, bossSpd: 38, bossDrop: 240
    },
    4: {
      id: 4,
      name: '凍てつく贖罪の雪神殿',
      theme: 'snow',
      bossName: '白銀の双尾教皇',
      bossTailName: '白銀教皇の双尾',
      ironKeyName: '凍てつく鉄鍵',
      silverKeyName: '白銀の聖鍵',
      nextTeaser: '',
      bossHp: 680, bossAtk: 38, bossSpd: 44, bossDrop: 350
    }
  };

  function buildStageRooms(stageNum) {
    const rooms = {};
    const add = (gx, gy, def) => {
      const key = `${gx},${gy}`;
      rooms[key] = {
        gx, gy, key,
        name: def.name,
        carpet: def.carpet || null,
        doors: def.doors || {},
        pillars: def.pillars || [],
        pews: def.pews || [],
        zones: def.zones || [], // [{type:'water'|'sand'|'ice', x, y, w, h}]
        shrine: def.shrine || null,
        item: def.item || null,
        sw: def.sw || null,
        lore: def.lore || null,
        npc: def.npc || null, // {x,y,name,kind,lines:[...]}
        traps: def.traps || [],
        enemies: def.enemies || [],
        isBossRoom: !!def.isBossRoom
      };
    };

    if (stageNum === 1) return buildStage1(add, rooms);
    if (stageNum === 2) return buildStage2(add, rooms);
    if (stageNum === 3) return buildStage3(add, rooms);
    return buildStage4(add, rooms);
  }

  // ===== STAGE 1: 朽ちた鐘楼聖堂 (Original 20 rooms preserved) =====
  function buildStage1(add, rooms) {
    add(2, 3, {
      name: '聖堂入口・単尾の礼拝堂', carpet: 'v', doors: { n: 'open', w: 'open', e: 'iron' },
      shrine: { x: 120, y: 158, id: 'shrine1', label: '入口の祠' },
      npc: {
        x: 172, y: 204, name: '盲目の老修道士', kind: 'monk',
        lines: [
          '「……おお、まだ単尾を束ねた娘が生きていたか。\n　女神の声が聞こえるのだろう？\n　まずは西の地下礼拝所へ向かい、錆びた鉄鍵を探すといい。」',
          '「双尾の狂信者どもは憐れなものよ。女神の束縛から逃れようとして、あんな肉塊に成り果てた。\n　……だがな、娘。お前が仕えるポニーテールの女神も、決して慈悲深い正義ではないのだよ。」',
          '「鐘楼の奥に棲む司祭は、呪われた鐘で音の輪を放つ。\n　怯えて逃げるな……波紋が迫る瞬間に回避で踏み込み、すり抜けるのだ。……ククク。」'
        ]
      },
      lore: { x: 68, y: 190, title: '風化した戒律の石碑', text: '「万物を一本の紐にて縛れ。二股に裂かれし髪は異端の証なり。\n　慈悲を望むな。女神はただ、単一の秩序のみを愛で給う。」' },
      pillars: [{ x: 42, y: 92, w: 18, h: 18 }, { x: 180, y: 92, w: 18, h: 18 }, { x: 42, y: 268, w: 18, h: 18 }, { x: 180, y: 268, w: 18, h: 18 }]
    });
    add(1, 3, {
      name: '崩れた南回廊', carpet: 'h', doors: { e: 'open', w: 'open', n: 'open' },
      traps: [{ side: 'n', pos: 80, interval: 2.6, offset: 0.4 }, { side: 'n', pos: 160, interval: 2.6, offset: 1.7 }],
      pews: [{ x: 46, y: 122, w: 48, h: 14 }, { x: 146, y: 122, w: 48, h: 14 }, { x: 46, y: 256, w: 48, h: 14 }, { x: 146, y: 256, w: 48, h: 14 }],
      enemies: [{ kind: 'cultist', x: 85, y: 188 }, { kind: 'cultist', x: 158, y: 210 }]
    });
    add(0, 3, {
      name: '西の納骨堂', doors: { e: 'open', n: 'open' },
      pillars: [{ x: 64, y: 132, w: 18, h: 18 }, { x: 156, y: 132, w: 18, h: 18 }, { x: 64, y: 244, w: 18, h: 18 }, { x: 156, y: 244, w: 18, h: 18 }],
      enemies: [{ kind: 'poisoner', x: 120, y: 156 }, { kind: 'crawler', x: 118, y: 260 }]
    });
    add(3, 3, {
      name: '東翼の玄関', carpet: 'h', doors: { w: 'iron', e: 'open', n: 'open' },
      pillars: [{ x: 56, y: 112, w: 18, h: 18 }, { x: 166, y: 112, w: 18, h: 18 }, { x: 56, y: 258, w: 18, h: 18 }, { x: 166, y: 258, w: 18, h: 18 }],
      enemies: [{ kind: 'cultist', x: 120, y: 145 }, { kind: 'acolyte', x: 156, y: 230 }]
    });
    add(4, 3, {
      name: '東の懺悔室', doors: { w: 'open', n: 'open' },
      pews: [{ x: 46, y: 144, w: 46, h: 14 }, { x: 148, y: 144, w: 46, h: 14 }, { x: 46, y: 236, w: 46, h: 14 }, { x: 148, y: 236, w: 46, h: 14 }],
      sw: { x: 120, y: 312, id: 'sw1', label: '共鳴スイッチ①' },
      enemies: [{ kind: 'poisoner', x: 96, y: 196 }, { kind: 'crawler', x: 146, y: 274 }]
    });
    add(0, 2, {
      name: '西の地下礼拝所', carpet: 'v', doors: { s: 'open', n: 'open' },
      pillars: [{ x: 44, y: 128, w: 18, h: 18 }, { x: 178, y: 128, w: 18, h: 18 }, { x: 44, y: 248, w: 18, h: 18 }, { x: 178, y: 248, w: 18, h: 18 }],
      item: { x: 120, y: 186, id: 'ironKey', type: 'ironKey' },
      enemies: [{ kind: 'cultist', x: 86, y: 160 }, { kind: 'acolyte', x: 156, y: 220 }]
    });
    add(1, 2, {
      name: '灰の身廊・西', doors: { s: 'open', e: 'open', n: 'open' },
      pillars: [{ x: 111, y: 120, w: 18, h: 18 }, { x: 111, y: 248, w: 18, h: 18 }],
      enemies: [{ kind: 'cultist', x: 76, y: 188 }, { kind: 'crawler', x: 164, y: 192 }]
    });
    add(2, 2, {
      name: '大聖堂の中央身廊', carpet: 'v', doors: { s: 'open', w: 'open', n: 'short' },
      lore: { x: 120, y: 318, title: '血塗れの祈祷書', text: '「女神の束縛に耐えかね、我らは髪を二つに裂いた。\n　だが自由の果てに残ったのは、飢えと肉塊の双尾のみ。\n　……単尾の狂信者も、双尾の異端も、もはや救いはない。」' },
      pews: [{ x: 36, y: 118, w: 46, h: 14 }, { x: 158, y: 118, w: 46, h: 14 }, { x: 36, y: 184, w: 46, h: 14 }, { x: 158, y: 184, w: 46, h: 14 }, { x: 36, y: 250, w: 46, h: 14 }, { x: 158, y: 250, w: 46, h: 14 }],
      enemies: [{ kind: 'cultist', x: 120, y: 148 }, { kind: 'cultist', x: 120, y: 234 }]
    });
    add(3, 2, {
      name: '東の回廊', carpet: 'v', doors: { s: 'open', e: 'open', n: 'open' },
      traps: [{ side: 'w', pos: 130, interval: 2.4, offset: 0.2 }, { side: 'w', pos: 256, interval: 2.4, offset: 1.4 }],
      pillars: [{ x: 52, y: 148, w: 18, h: 18 }, { x: 170, y: 148, w: 18, h: 18 }, { x: 52, y: 236, w: 18, h: 18 }, { x: 170, y: 236, w: 18, h: 18 }],
      enemies: [{ kind: 'cultist', x: 120, y: 190 }, { kind: 'crawler', x: 120, y: 124 }]
    });
    add(4, 2, {
      name: '異端の聖歌隊席', doors: { s: 'open', w: 'open', n: 'open' },
      pews: [{ x: 46, y: 116, w: 148, h: 14 }, { x: 46, y: 256, w: 148, h: 14 }],
      enemies: [{ kind: 'acolyte', x: 86, y: 186 }, { kind: 'acolyte', x: 154, y: 186 }]
    });
    add(0, 1, {
      name: '西翼・聖水盤の祠', carpet: 'v', doors: { s: 'open', e: 'open', n: 'open' },
      shrine: { x: 120, y: 176, id: 'shrine2', label: '西翼の祠' },
      pillars: [{ x: 44, y: 100, w: 18, h: 18 }, { x: 178, y: 100, w: 18, h: 18 }]
    });
    add(1, 1, {
      name: '鐘楼への渡り廊下', carpet: 'h', doors: { w: 'open', s: 'open', e: 'open' },
      traps: [{ side: 'n', pos: 120, interval: 2.2, offset: 0.6 }],
      pillars: [{ x: 74, y: 124, w: 18, h: 18 }, { x: 148, y: 124, w: 18, h: 18 }, { x: 74, y: 244, w: 18, h: 18 }, { x: 148, y: 244, w: 18, h: 18 }],
      enemies: [{ kind: 'crawler', x: 120, y: 154 }, { kind: 'cultist', x: 120, y: 232 }]
    });
    add(2, 1, {
      name: '至聖所前・鐘楼の祠', carpet: 'cross', doors: { w: 'open', e: 'open', s: 'short', n: 'silver' },
      shrine: { x: 120, y: 162, id: 'shrine3', label: '鐘楼の祠' },
      sw: { x: 120, y: 320, id: 'shortcut', label: '中央身廊ショートカット' },
      lore: { x: 174, y: 186, title: '鐘守の遺言', text: '「北の至聖所へ入るな。扉は内より閉ざされ、祠の加護は届かぬ。\n　鐘が鳴り響くとき、波紋を恐れず踏み込んでかわすのだ。」' },
      pillars: [{ x: 42, y: 88, w: 18, h: 18 }, { x: 180, y: 88, w: 18, h: 18 }, { x: 42, y: 274, w: 18, h: 18 }, { x: 180, y: 274, w: 18, h: 18 }]
    });
    add(3, 1, {
      name: '東の鐘楼回廊', carpet: 'cross', doors: { w: 'open', s: 'open', e: 'open', n: 'switch' },
      pillars: [{ x: 52, y: 112, w: 18, h: 18 }, { x: 170, y: 112, w: 18, h: 18 }, { x: 52, y: 256, w: 18, h: 18 }, { x: 170, y: 256, w: 18, h: 18 }],
      enemies: [{ kind: 'cultist', x: 96, y: 188 }, { kind: 'acolyte', x: 152, y: 188 }]
    });
    add(4, 1, {
      name: '北東の祈祷室', doors: { s: 'open', w: 'open', n: 'open' },
      pillars: [{ x: 64, y: 136, w: 18, h: 18 }, { x: 158, y: 136, w: 18, h: 18 }],
      sw: { x: 176, y: 292, id: 'sw2', label: '共鳴スイッチ②' },
      traps: [{ side: 'e', pos: 196, interval: 2.5, offset: 0.8 }],
      enemies: [{ kind: 'poisoner', x: 100, y: 196 }, { kind: 'cultist', x: 140, y: 240 }]
    });
    add(0, 0, {
      name: '西の髪束祭壇', carpet: 'v', doors: { s: 'open', e: 'open' },
      pillars: [{ x: 52, y: 110, w: 18, h: 18 }, { x: 170, y: 110, w: 18, h: 18 }],
      item: { x: 120, y: 114, id: 'cache1', type: 'shards', amount: 60 },
      enemies: [{ kind: 'acolyte', x: 86, y: 184 }, { kind: 'acolyte', x: 154, y: 184 }, { kind: 'cultist', x: 120, y: 248 }]
    });
    add(1, 0, {
      name: '北西の廃鐘室', doors: { w: 'open' },
      pillars: [{ x: 104, y: 164, w: 32, h: 32 }],
      item: { x: 176, y: 108, id: 'cache2', type: 'shards', amount: 40 },
      enemies: [{ kind: 'cultist', x: 80, y: 122 }, { kind: 'crawler', x: 150, y: 256 }]
    });
    add(2, 0, {
      name: '大聖堂・至聖所', carpet: 'boss', isBossRoom: true, doors: { s: 'silver' },
      pillars: [{ x: 40, y: 92, w: 18, h: 18 }, { x: 182, y: 92, w: 18, h: 18 }, { x: 40, y: 266, w: 18, h: 18 }, { x: 182, y: 266, w: 18, h: 18 }],
      enemies: [{ kind: 'boss', x: 120, y: 116 }]
    });
    add(3, 0, {
      name: '封鎖された銀の宝室', carpet: 'v', doors: { s: 'switch', e: 'open' },
      pillars: [{ x: 50, y: 140, w: 18, h: 18 }, { x: 172, y: 140, w: 18, h: 18 }],
      item: { x: 120, y: 108, id: 'silverKey', type: 'silverKey' },
      enemies: [{ kind: 'acolyte', x: 120, y: 184 }, { kind: 'cultist', x: 120, y: 248 }]
    });
    add(4, 0, {
      name: '北東の廃塔', doors: { s: 'open', w: 'open' },
      pillars: [{ x: 64, y: 156, w: 18, h: 18 }, { x: 158, y: 156, w: 18, h: 18 }],
      item: { x: 120, y: 92, id: 'cache3', type: 'shards', amount: 35 },
      enemies: [{ kind: 'crawler', x: 88, y: 228 }, { kind: 'crawler', x: 152, y: 228 }]
    });
    return rooms;
  }

  // Helper to generate rich 20-room temple layouts for Stages 2, 3, and 4 with stage-specific terrain zones (~20-25% coverage)
  function buildThemedTemple(add, rooms, cfg) {
    const z = (x, y, w, h) => ({ type: cfg.zoneType, x, y, w, h });
    // Row 3 (South)
    add(2, 3, {
      name: cfg.names[0], carpet: 'v', doors: { n: 'open', w: 'open', e: 'iron' },
      shrine: { x: 120, y: 158, id: 'shrine1', label: cfg.shrineNames[0] },
      lore: { x: 66, y: 192, title: cfg.lores[0].title, text: cfg.lores[0].text },
      zones: [z(24, 290, 62, 64), z(154, 290, 62, 64)],
      pillars: [{ x: 44, y: 92, w: 18, h: 18 }, { x: 178, y: 92, w: 18, h: 18 }]
    });
    add(1, 3, {
      name: cfg.names[1], carpet: 'h', doors: { e: 'open', w: 'open', n: 'open' },
      zones: [z(56, 152, 128, 76)],
      traps: [{ side: 'n', pos: 84, interval: 2.3, offset: 0.3 }, { side: 's', pos: 156, interval: 2.3, offset: 1.4 }],
      pillars: [{ x: 48, y: 108, w: 18, h: 18 }, { x: 174, y: 252, w: 18, h: 18 }],
      enemies: [{ kind: 'cultist', x: 84, y: 188 }, { kind: 'poisoner', x: 156, y: 204 }]
    });
    add(0, 3, {
      name: cfg.names[2], doors: { e: 'open', n: 'open' },
      zones: [z(28, 120, 90, 140)],
      pillars: [{ x: 146, y: 132, w: 18, h: 18 }, { x: 146, y: 244, w: 18, h: 18 }],
      enemies: [{ kind: 'crawler', x: 96, y: 164 }, { kind: 'crawler', x: 134, y: 252 }, { kind: 'cultist', x: 76, y: 256 }]
    });
    add(3, 3, {
      name: cfg.names[3], carpet: 'h', doors: { w: 'iron', e: 'open', n: 'open' },
      zones: [z(66, 130, 108, 120)],
      pillars: [{ x: 46, y: 112, w: 18, h: 18 }, { x: 176, y: 112, w: 18, h: 18 }, { x: 46, y: 256, w: 18, h: 18 }, { x: 176, y: 256, w: 18, h: 18 }],
      enemies: [{ kind: 'acolyte', x: 120, y: 144 }, { kind: 'cultist', x: 156, y: 232 }]
    });
    add(4, 3, {
      name: cfg.names[4], doors: { w: 'open', n: 'open' },
      zones: [z(44, 150, 152, 86)],
      sw: { x: 120, y: 312, id: 'sw1', label: cfg.swLabels[0] },
      enemies: [{ kind: 'poisoner', x: 86, y: 196 }, { kind: 'acolyte', x: 154, y: 254 }]
    });

    // Row 2 (Mid-Lower)
    add(0, 2, {
      name: cfg.names[5], carpet: 'v', doors: { s: 'open', n: 'open' },
      zones: [z(30, 144, 180, 96)],
      pillars: [{ x: 44, y: 116, w: 18, h: 18 }, { x: 178, y: 116, w: 18, h: 18 }, { x: 44, y: 256, w: 18, h: 18 }, { x: 178, y: 256, w: 18, h: 18 }],
      item: { x: 120, y: 190, id: 'ironKey', type: 'ironKey' },
      enemies: [{ kind: 'acolyte', x: 86, y: 162 }, { kind: 'poisoner', x: 154, y: 224 }, { kind: 'crawler', x: 120, y: 126 }]
    });
    add(1, 2, {
      name: cfg.names[6], doors: { s: 'open', e: 'open', n: 'open' },
      zones: [z(36, 98, 72, 184)],
      pillars: [{ x: 120, y: 132, w: 18, h: 18 }, { x: 120, y: 238, w: 18, h: 18 }],
      enemies: [{ kind: 'cultist', x: 76, y: 188 }, { kind: 'crawler', x: 168, y: 190 }]
    });
    add(2, 2, {
      name: cfg.names[7], carpet: 'v', doors: { s: 'open', w: 'open', n: 'short' },
      zones: [z(26, 134, 62, 116), z(152, 134, 62, 116)],
      lore: { x: 120, y: 318, title: cfg.lores[1].title, text: cfg.lores[1].text },
      pillars: [{ x: 46, y: 104, w: 18, h: 18 }, { x: 176, y: 104, w: 18, h: 18 }, { x: 46, y: 266, w: 18, h: 18 }, { x: 176, y: 266, w: 18, h: 18 }],
      enemies: [{ kind: 'cultist', x: 120, y: 146 }, { kind: 'acolyte', x: 120, y: 232 }]
    });
    add(3, 2, {
      name: cfg.names[8], carpet: 'v', doors: { s: 'open', e: 'open', n: 'open' },
      zones: [z(52, 150, 136, 84)],
      traps: [{ side: 'w', pos: 130, interval: 2.1, offset: 0.2 }, { side: 'w', pos: 256, interval: 2.1, offset: 1.2 }],
      pillars: [{ x: 52, y: 108, w: 18, h: 18 }, { x: 170, y: 252, w: 18, h: 18 }],
      enemies: [{ kind: 'cultist', x: 120, y: 192 }, { kind: 'poisoner', x: 120, y: 120 }]
    });
    add(4, 2, {
      name: cfg.names[9], doors: { s: 'open', w: 'open', n: 'open' },
      zones: [z(42, 124, 156, 132)],
      traps: [{ side: 'e', pos: 192, interval: 2.2, offset: 0.5 }],
      enemies: [{ kind: 'acolyte', x: 86, y: 186 }, { kind: 'acolyte', x: 154, y: 186 }]
    });

    // Row 1 (Mid-Upper)
    add(0, 1, {
      name: cfg.names[10], carpet: 'v', doors: { s: 'open', e: 'open', n: 'open' },
      shrine: { x: 120, y: 176, id: 'shrine2', label: cfg.shrineNames[1] },
      npc: cfg.npcShrine2 || null,
      zones: [z(26, 260, 74, 80), z(140, 260, 74, 80)],
      pillars: [{ x: 44, y: 100, w: 18, h: 18 }, { x: 178, y: 100, w: 18, h: 18 }]
    });
    add(1, 1, {
      name: cfg.names[11], carpet: 'h', doors: { w: 'open', s: 'open', e: 'open' },
      zones: [z(54, 136, 132, 112)],
      traps: [{ side: 'n', pos: 120, interval: 2.0, offset: 0.4 }],
      pillars: [{ x: 74, y: 104, w: 18, h: 18 }, { x: 148, y: 262, w: 18, h: 18 }],
      enemies: [{ kind: 'crawler', x: 120, y: 154 }, { kind: 'poisoner', x: 120, y: 236 }]
    });
    add(2, 1, {
      name: cfg.names[12], carpet: 'cross', doors: { w: 'open', e: 'open', s: 'short', n: 'silver' },
      shrine: { x: 120, y: 162, id: 'shrine3', label: cfg.shrineNames[2] },
      npc: cfg.npcShrine3 || null,
      sw: { x: 120, y: 320, id: 'shortcut', label: '中央ショートカット' },
      lore: { x: 174, y: 186, title: cfg.lores[2].title, text: cfg.lores[2].text },
      pillars: [{ x: 42, y: 88, w: 18, h: 18 }, { x: 180, y: 88, w: 18, h: 18 }, { x: 42, y: 274, w: 18, h: 18 }, { x: 180, y: 274, w: 18, h: 18 }]
    });
    add(3, 1, {
      name: cfg.names[13], carpet: 'cross', doors: { w: 'open', s: 'open', e: 'open', n: 'switch' },
      zones: [z(56, 134, 128, 116)],
      pillars: [{ x: 48, y: 106, w: 18, h: 18 }, { x: 174, y: 106, w: 18, h: 18 }, { x: 48, y: 260, w: 18, h: 18 }, { x: 174, y: 260, w: 18, h: 18 }],
      enemies: [{ kind: 'cultist', x: 94, y: 188 }, { kind: 'acolyte', x: 152, y: 188 }, { kind: 'crawler', x: 120, y: 244 }]
    });
    add(4, 1, {
      name: cfg.names[14], doors: { s: 'open', w: 'open', n: 'open' },
      zones: [z(38, 152, 164, 96)],
      sw: { x: 176, y: 292, id: 'sw2', label: cfg.swLabels[1] },
      traps: [{ side: 'e', pos: 196, interval: 2.1, offset: 0.7 }],
      enemies: [{ kind: 'poisoner', x: 96, y: 196 }, { kind: 'acolyte', x: 146, y: 242 }]
    });

    // Row 0 (North: Vaults & BOSS SANCTUARY)
    add(0, 0, {
      name: cfg.names[15], carpet: 'v', doors: { s: 'open', e: 'open' },
      zones: [z(48, 156, 144, 108)],
      item: { x: 120, y: 108, id: 'cache1', type: 'shards', amount: cfg.cacheAmt },
      enemies: [{ kind: 'acolyte', x: 84, y: 184 }, { kind: 'acolyte', x: 156, y: 184 }, { kind: 'poisoner', x: 120, y: 252 }]
    });
    add(1, 0, {
      name: cfg.names[16], doors: { w: 'open' },
      zones: [z(36, 120, 168, 144)],
      pillars: [{ x: 104, y: 164, w: 32, h: 32 }],
      item: { x: 176, y: 104, id: 'cache2', type: 'shards', amount: Math.round(cfg.cacheAmt * 0.7) },
      enemies: [{ kind: 'cultist', x: 78, y: 122 }, { kind: 'crawler', x: 150, y: 256 }]
    });
    add(2, 0, {
      name: cfg.names[17], carpet: 'boss', isBossRoom: true, doors: { s: 'silver' },
      zones: cfg.bossZones,
      pillars: [{ x: 40, y: 92, w: 18, h: 18 }, { x: 182, y: 92, w: 18, h: 18 }, { x: 40, y: 266, w: 18, h: 18 }, { x: 182, y: 266, w: 18, h: 18 }],
      enemies: [{ kind: 'boss', x: 120, y: 116 }]
    });
    add(3, 0, {
      name: cfg.names[18], carpet: 'v', doors: { s: 'switch', e: 'open' },
      zones: [z(46, 144, 148, 108)],
      pillars: [{ x: 46, y: 116, w: 18, h: 18 }, { x: 176, y: 116, w: 18, h: 18 }],
      item: { x: 120, y: 106, id: 'silverKey', type: 'silverKey' },
      enemies: [{ kind: 'acolyte', x: 120, y: 184 }, { kind: 'poisoner', x: 120, y: 248 }]
    });
    add(4, 0, {
      name: cfg.names[19], doors: { s: 'open', w: 'open' },
      zones: [z(44, 132, 152, 124)],
      item: { x: 120, y: 92, id: 'cache3', type: 'shards', amount: Math.round(cfg.cacheAmt * 0.6) },
      enemies: [{ kind: 'crawler', x: 86, y: 228 }, { kind: 'crawler', x: 154, y: 228 }]
    });
    return rooms;
  }

  // ===== STAGE 2: 水没せし洗礼神殿 =====
  function buildStage2(add, rooms) {
    return buildThemedTemple(add, rooms, {
      zoneType: 'water',
      cacheAmt: 90,
      shrineNames: ['洗礼堂の祠', '沈んだ回廊の祠', '深淵前の祠'],
      swLabels: ['水門スイッチ①', '水門スイッチ②'],
      bossZones: [{ type: 'water', x: 34, y: 146, w: 172, h: 92 }],
      npcShrine2: {
        x: 170, y: 204, name: '髪を失った巡礼女', kind: 'pilgrim',
        lines: [
          '「……私の髪？ 女神さまに捧げ尽くして、もう一本も残っていないの。\n　水没した床は足が重いでしょう。乾いた石畳の縁を選んで歩くのよ。」',
          '「ここに満ちている濁り水は、髪を裂かれた異端者たちの涙だと言うわ。\n　東翼にある二つの水門スイッチを動かせば、銀鍵の宝室が開くはず。」',
          '「奥の聖池に潜む《溺死の双尾聖母》は、水底へ消えて足元から突き上げてくる。\n　足元に波紋が寄ってきたら、すぐ回避で逃げて……。」'
        ]
      },
      names: [
        '水没神殿・洗礼堂入口', '浸水せし南回廊', '溺者の納骨池', '東水門の前室', '涙壺の懺悔池',
        '沈んだ地下洗礼所', '湿りし西身廊', '水没せし中央聖池', '濁流の東回廊', '水底の聖歌隊席',
        '西翼・沈んだ回廊の祠', '水門への渡り橋', '至聖池前・深淵前の祠', '東の水門回廊', '北東の湛水室',
        '西の髪束水壇', '北西の貯水槽', '水没神殿・深淵の至聖池', '封印されし聖水宝室', '北東の水没塔'
      ],
      lores: [
        { title: '濡れた洗礼碑', text: '「濁りし聖水に足を浸せば、歩みは重く鈍る。\n　だが異端の双尾は水面の下より忍び寄るのだ。」' },
        { title: '溺れた修道女のメモ', text: '「女神は涙を流さぬ。この水はすべて、髪を裂かれた信徒らの嘆き。\n　水門の2つの仕掛けを解けば、銀鍵への道が開く。」' },
        { title: '深淵前の警告', text: '「《溺死の双尾聖母》は水面へ潜り、足元から突き上げる。\n　波紋が広がった瞬間、回避で距離を取るのだ。」' }
      ]
    });
  }

  // ===== STAGE 3: 風化の砂漠神殿 =====
  function buildStage3(add, rooms) {
    return buildThemedTemple(add, rooms, {
      zoneType: 'sand',
      cacheAmt: 130,
      shrineNames: ['砂門の祠', '風化回廊の祠', '砂時計の祠'],
      swLabels: ['砂時計スイッチ①', '砂時計スイッチ②'],
      bossZones: [{ type: 'sand', x: 38, y: 140, w: 164, h: 108 }],
      npcShrine2: {
        x: 170, y: 204, name: '砂を数える審問官', kind: 'inquisitor',
        lines: [
          '「一粒、二粒……女神が焼き払った町の灰を数えている。\n　深い砂地では足を取られるぞ。二つの砂時計を反転させ、黄金灰の銀鍵を奪え。」',
          '「気づいているか？ お前が双尾を断ち、髪束を喰らうたび、女神の石像の瞳が少しずつ開いているのを。\n　……天罰とは、救済ではなく再支配のことだ。」',
          '「《砂織の双尾預言者》は床に砂の糸を張り巡らせる。\n　絡まれば足が止まるぞ。溜め回転で一気に間合いを詰めろ。」'
        ]
      },
      names: [
        '砂漠神殿・風化の砂門', '埋もれた南回廊', '乾渇の白骨室', '東砂翼の玄関', '苦行の砂懺悔室',
        '西の砂葬礼拝所', '砂塵の西身廊', '風化せし中央砂廊', '流砂の東回廊', '乾いた聖歌隊席',
        '西翼・風化回廊の祠', '砂嵐の渡り廊下', '至聖砂前・砂時計の祠', '東の砂時計回廊', '北東の砂祈祷室',
        '西の黄金灰祭壇', '北西の埋没鐘室', '砂漠神殿・砂織の至聖所', '封印されし黄金灰宝室', '北東の風化塔'
      ],
      lores: [
        { title: '風化した砂岩碑', text: '「深き砂は巡礼者の足を奪い、熱風は祈りを乾かす。\n　石畳の縁を辿り、砂地の罠を見極めよ。」' },
        { title: '砂噛みの記録', text: '「三番目の聖女は砂を織り、触れた者を縛る糸を張る。\n　二つの砂時計を反転させ、黄金灰の銀鍵を奪え。」' },
        { title: '砂時計前の遺言', text: '「《砂織の双尾預言者》の張る砂糸に足を止めるな。\n　溜め回転で砂糸ごと距離を詰めるのだ。」' }
      ]
    });
  }

  // ===== STAGE 4: 凍てつく贖罪の雪神殿 =====
  function buildStage4(add, rooms) {
    return buildThemedTemple(add, rooms, {
      zoneType: 'ice',
      cacheAmt: 180,
      shrineNames: ['雪門の祠', '氷柱回廊の祠', '贖罪前の祠'],
      swLabels: ['解氷の燭台①', '解氷の燭台②'],
      bossZones: [{ type: 'ice', x: 26, y: 72, w: 188, h: 240 }],
      npcShrine3: {
        x: 68, y: 196, name: '凍てつく古のシスター', kind: 'ancient',
        lines: [
          '「……よくここまで辿り着いたね。\n　氷床の上は滑るけれど、その勢いを乗せた回転攻撃なら、どんな双尾も断ち切れる。」',
          '「昔、私もお前と同じようにポニーテールを束ね、女神の天罰を信じていた。\n　四つ目の双尾を捧げた先にあるのは、静かすぎる灰の世界だけだよ……。」',
          '「玉座の《白銀の双尾教皇》は、かつての私と同じ舞を舞う。\n　……さあ、お前の信じる祈りの果てを、その目で見届けておいで。」'
        ]
      },
      names: [
        '雪神殿・凍てつく雪門', '氷結の南回廊', '凍土の納骨堂', '東氷翼の玄関', '白霜の懺悔室',
        '西の氷棺礼拝所', '吹雪の西身廊', '鏡氷の中央大聖堂', '滑氷の東回廊', '凍れる聖歌隊席',
        '西翼・氷柱回廊の祠', '氷橋の渡り廊下', '最終聖域前・贖罪の祠', '東の解氷回廊', '北東の雪祈祷室',
        '西の白銀髪束祭壇', '北西の氷鐘室', '雪神殿・白銀教皇の玉座', '解氷せし白銀宝室', '北東の凍塔'
      ],
      lores: [
        { title: '凍てついた戒律碑', text: '「氷床の上では足が滑る。だが恐れるな。\n　滑走の勢いこそ、単尾の回転斬りに最大の威力を宿す。」' },
        { title: '最後の異端審問録', text: '「四つ目の双尾が捧げられるとき、女神の天罰が世界を焼き尽くす。\n　……それでもお前は、女神の剣であり続けるのか。」' },
        { title: '玉座前の遺言', text: '「《白銀の双尾教皇》は氷上を舞い、お前と同じ回転斬りを放つ。\n　最後の双尾を断ち、女神の審判を完了せよ。」' }
      ]
    });
  }

  return { RW, RH, WALL, DOOR_W, DOOR_H, STAGE_META, buildStageRooms };
})();
