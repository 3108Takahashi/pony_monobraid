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
      startRoom: '2,3',
      bossName: '鐘守の双尾司祭',
      bossTailName: '鐘守の双尾',
      ironKeyName: '錆びた鉄鍵',
      silverKeyName: '聖堂の銀鍵',
      nextTeaser: 'Stage 2《水没せし洗礼神殿》— 膝まで浸かる冷たい聖水が足を取る',
      bossHp: 420, bossAtk: 28, bossSpd: 36, bossDrop: 140
    },
    2: {
      id: 2,
      name: '水没せし洗礼神殿',
      theme: 'water',
      startRoom: '0,3',
      bossName: '溺死の双尾聖母',
      bossTailName: '溺死聖母の双尾',
      ironKeyName: '水門の鉄鍵',
      silverKeyName: '聖水殿の銀鍵',
      nextTeaser: 'Stage 3《風化の砂漠神殿》— 深い砂と砂糸の罠が巡礼者を呑む',
      bossHp: 540, bossAtk: 32, bossSpd: 38, bossDrop: 210
    },
    3: {
      id: 3,
      name: '風化の砂漠神殿',
      theme: 'desert',
      startRoom: '0,2',
      bossName: '砂織の双尾預言者',
      bossTailName: '砂織預言者の双尾',
      ironKeyName: '砂葬の鉄鍵',
      silverKeyName: '黄金灰の銀鍵',
      nextTeaser: 'Stage 4《凍てつく贖罪の雪神殿》— 氷床が滑る最終聖域、白銀の双尾教皇が待つ',
      bossHp: 660, bossAtk: 36, bossSpd: 40, bossDrop: 280
    },
    4: {
      id: 4,
      name: '凍てつく贖罪の雪神殿',
      theme: 'snow',
      startRoom: '4,3',
      bossName: '白銀の双尾教皇',
      bossTailName: '白銀教皇の双尾',
      ironKeyName: '凍てつく鉄鍵',
      silverKeyName: '白銀の聖鍵',
      nextTeaser: '',
      bossHp: 820, bossAtk: 40, bossSpd: 46, bossDrop: 400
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
        traps: def.traps || [],
        spikes: def.spikes || [],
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
      pillars: [{ x: 42, y: 92, w: 18, h: 18 }, { x: 180, y: 92, w: 18, h: 18 }, { x: 42, y: 268, w: 18, h: 18 }, { x: 180, y: 268, w: 18, h: 18 }]
    });
    add(1, 3, {
      name: '崩れた南回廊', carpet: 'h', doors: { e: 'open', w: 'open', n: 'open' },
      traps: [{ side: 'n', pos: 80, interval: 2.6, offset: 0.4 }, { side: 'n', pos: 160, interval: 2.6, offset: 1.7 }],
      spikes: [{ x: 102, y: 174, w: 36, h: 36, interval: 3.1, activeDur: 0.9, offset: 0.5 }],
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
      spikes: [
        { x: 52, y: 174, w: 36, h: 36, interval: 2.9, activeDur: 0.9, offset: 0.0 },
        { x: 152, y: 174, w: 36, h: 36, interval: 2.9, activeDur: 0.9, offset: 1.45 }
      ],
      enemies: [{ kind: 'cultist', x: 76, y: 188 }, { kind: 'crawler', x: 164, y: 192 }]
    });
    add(2, 2, {
      name: '大聖堂の中央身廊', carpet: 'v', doors: { s: 'open', w: 'open', n: 'short' },
      lore: {
        x: 120, y: 318, title: '破れた修道女の走り書き',
        text: '「あのおぞましい双尾の女たちが聖堂を呑み込んだ。\n　引き裂かれた髪が生き物のように蠢き、鐘の音とともに人々を狂わせていく……。\n　波紋から逃げようとした者ほど飲み込まれた。踏み込んで抜けるしかなかったのか……。\n　どうかポニーテールの女神さま、この地に救いを……。」'
      },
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
      pillars: [{ x: 42, y: 88, w: 18, h: 18 }, { x: 180, y: 88, w: 18, h: 18 }, { x: 42, y: 274, w: 18, h: 18 }, { x: 180, y: 274, w: 18, h: 18 }]
    });
    add(3, 1, {
      name: '東の鐘楼回廊', carpet: 'cross', doors: { w: 'open', s: 'open', e: 'open', n: 'switch' },
      pillars: [{ x: 52, y: 112, w: 18, h: 18 }, { x: 170, y: 112, w: 18, h: 18 }, { x: 52, y: 256, w: 18, h: 18 }, { x: 170, y: 256, w: 18, h: 18 }],
      spikes: [{ x: 102, y: 174, w: 36, h: 36, interval: 2.8, activeDur: 0.95, offset: 0.9 }],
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

  // ===== STAGE 2: 水没せし洗礼神殿 (Start SW 0,3 -> IronKey SE 4,3 -> West Wing -> SilverKey 2,0 -> Boss NE 4,0) =====
  function buildStage2(add, rooms) {
    const w = (x, y, ww, h) => ({ type: 'water', x, y, w: ww, h });
    // Row 3 (South Canal — open from Start 0,3 to IronKey 4,3)
    add(0, 3, {
      name: '水没神殿・南西の水門', carpet: 'v', doors: { n: 'iron', e: 'open' },
      shrine: { x: 120, y: 158, id: 'shrine1', label: '南西水門の祠' },
      zones: [w(26, 286, 62, 68), w(152, 286, 62, 68)],
      pillars: [{ x: 44, y: 92, w: 18, h: 18 }, { x: 178, y: 92, w: 18, h: 18 }]
    });
    add(1, 3, {
      name: '浸水せし南回廊', carpet: 'h', doors: { w: 'open', e: 'open' },
      zones: [w(56, 152, 128, 80)],
      traps: [{ side: 'n', pos: 84, interval: 2.3, offset: 0.3 }, { side: 's', pos: 156, interval: 2.3, offset: 1.4 }],
      spikes: [{ x: 102, y: 174, w: 36, h: 36, interval: 2.8, activeDur: 0.95, offset: 0.6 }],
      enemies: [{ kind: 'cultist', x: 84, y: 188 }, { kind: 'poisoner', x: 156, y: 204 }]
    });
    add(2, 3, {
      name: '南の水門橋', carpet: 'cross', doors: { w: 'open', n: 'open', e: 'open' },
      zones: [w(26, 134, 62, 116), w(152, 134, 62, 116)],
      pillars: [{ x: 46, y: 104, w: 18, h: 18 }, { x: 176, y: 266, w: 18, h: 18 }],
      enemies: [{ kind: 'crawler', x: 96, y: 164 }, { kind: 'cultist', x: 144, y: 232 }]
    });
    add(3, 3, {
      name: '溺者の納骨池', doors: { w: 'open', n: 'open', e: 'open' },
      zones: [w(64, 130, 112, 124)],
      pillars: [{ x: 46, y: 112, w: 18, h: 18 }, { x: 176, y: 112, w: 18, h: 18 }, { x: 46, y: 256, w: 18, h: 18 }, { x: 176, y: 256, w: 18, h: 18 }],
      enemies: [{ kind: 'acolyte', x: 120, y: 144 }, { kind: 'poisoner', x: 154, y: 234 }]
    });
    add(4, 3, {
      name: '南東の水没礼拝所', carpet: 'v', doors: { w: 'open', n: 'open' },
      zones: [w(30, 144, 180, 96)],
      pillars: [{ x: 44, y: 116, w: 18, h: 18 }, { x: 178, y: 116, w: 18, h: 18 }, { x: 44, y: 256, w: 18, h: 18 }, { x: 178, y: 256, w: 18, h: 18 }],
      item: { x: 120, y: 190, id: 'ironKey', type: 'ironKey' },
      enemies: [{ kind: 'acolyte', x: 86, y: 162 }, { kind: 'poisoner', x: 154, y: 224 }, { kind: 'crawler', x: 120, y: 126 }]
    });

    // Row 2 (Mid-Lower: West Wing 0,2 & 1,2 gated behind Iron Door; Center/East 2,2..4,2 open)
    add(0, 2, {
      name: '西水門の前室', carpet: 'v', doors: { s: 'iron', n: 'open', e: 'open' },
      zones: [w(48, 140, 144, 100)],
      traps: [{ side: 'e', pos: 128, interval: 2.2, offset: 0.4 }],
      enemies: [{ kind: 'cultist', x: 120, y: 150 }, { kind: 'crawler', x: 120, y: 238 }]
    });
    add(1, 2, {
      name: '湿りし西身廊', doors: { w: 'open', n: 'open' },
      zones: [w(36, 110, 72, 164)],
      lore: {
        x: 120, y: 316, title: '水に滲んだ手記',
        text: '「洗礼堂の聖水まで、双尾の怪物どもに濁されてしまった。\n　水場は足が重く、水底から迫る波紋に気づいたときにはもう遅かった……。\n　北西と中央の水門を二つ開けば、銀鍵の宝室へ辿り着けるはずだったのに。\n　ポニーテールの女神さま、どうか私たちをお救いください……。」'
      },
      pillars: [{ x: 136, y: 136, w: 18, h: 18 }, { x: 136, y: 240, w: 18, h: 18 }],
      enemies: [{ kind: 'acolyte', x: 86, y: 186 }, { kind: 'poisoner', x: 164, y: 192 }]
    });
    add(2, 2, {
      name: '水没の中央洗礼堂・祠', carpet: 'cross', doors: { s: 'open', n: 'open', e: 'open' },
      shrine: { x: 120, y: 170, id: 'shrine2', label: '中央聖池の祠' },
      zones: [w(26, 260, 74, 80), w(140, 260, 74, 80)],
      pillars: [{ x: 44, y: 98, w: 18, h: 18 }, { x: 178, y: 98, w: 18, h: 18 }]
    });
    add(3, 2, {
      name: '濁流の東回廊', carpet: 'v', doors: { w: 'open', s: 'open', e: 'open', n: 'open' },
      zones: [w(52, 150, 136, 84)],
      spikes: [
        { x: 102, y: 122, w: 36, h: 36, interval: 2.7, activeDur: 0.95, offset: 0.0 },
        { x: 102, y: 226, w: 36, h: 36, interval: 2.7, activeDur: 0.95, offset: 1.35 }
      ],
      enemies: [{ kind: 'cultist', x: 120, y: 192 }, { kind: 'poisoner', x: 120, y: 120 }]
    });
    add(4, 2, {
      name: '涙壺の懺悔池', doors: { w: 'open', s: 'open', n: 'short' },
      zones: [w(42, 124, 156, 132)],
      traps: [{ side: 'e', pos: 192, interval: 2.2, offset: 0.5 }],
      enemies: [{ kind: 'acolyte', x: 86, y: 186 }, { kind: 'acolyte', x: 154, y: 186 }]
    });

    // Row 1 (Mid-Upper)
    add(0, 1, {
      name: '西翼の沈める回廊', carpet: 'v', doors: { s: 'open', n: 'open', e: 'open' },
      zones: [w(54, 136, 132, 112)],
      spikes: [{ x: 102, y: 174, w: 36, h: 36, interval: 2.6, activeDur: 0.95, offset: 0.8 }],
      enemies: [{ kind: 'crawler', x: 120, y: 154 }, { kind: 'poisoner', x: 120, y: 236 }]
    });
    add(1, 1, {
      name: '水底の聖歌隊席', doors: { w: 'open', s: 'open', n: 'open' },
      zones: [w(38, 152, 164, 96)],
      pews: [{ x: 46, y: 116, w: 148, h: 14 }, { x: 46, y: 256, w: 148, h: 14 }],
      enemies: [{ kind: 'acolyte', x: 88, y: 188 }, { kind: 'cultist', x: 152, y: 188 }]
    });
    add(2, 1, {
      name: '中央の水門広間', carpet: 'h', doors: { s: 'open', e: 'open' },
      zones: [w(44, 148, 152, 88)],
      sw: { x: 120, y: 108, id: 'sw2', label: '水門スイッチ②' },
      pillars: [{ x: 52, y: 112, w: 18, h: 18 }, { x: 170, y: 252, w: 18, h: 18 }],
      enemies: [{ kind: 'poisoner', x: 86, y: 196 }, { kind: 'acolyte', x: 154, y: 244 }]
    });
    add(3, 1, {
      name: '東の水門渡り廊下', carpet: 'cross', doors: { w: 'open', s: 'open', n: 'open', e: 'open' },
      zones: [w(56, 134, 128, 116)],
      traps: [{ side: 'n', pos: 76, interval: 2.1, offset: 0.5 }],
      enemies: [{ kind: 'cultist', x: 94, y: 188 }, { kind: 'acolyte', x: 152, y: 188 }, { kind: 'crawler', x: 120, y: 244 }]
    });
    add(4, 1, {
      name: '至聖池前・深淵の祠', carpet: 'cross', doors: { w: 'open', s: 'short', n: 'silver' },
      shrine: { x: 120, y: 162, id: 'shrine3', label: '深淵前の祠' },
      sw: { x: 120, y: 320, id: 'shortcut', label: '東翼ショートカット' },
      pillars: [{ x: 42, y: 88, w: 18, h: 18 }, { x: 180, y: 88, w: 18, h: 18 }, { x: 42, y: 274, w: 18, h: 18 }, { x: 180, y: 274, w: 18, h: 18 }]
    });

    // Row 0 (North: sw1 at 0,0, SilverKey vault at 2,0, Boss at NE 4,0)
    add(0, 0, {
      name: '北西の貯水槽', carpet: 'v', doors: { s: 'open', e: 'open' },
      zones: [w(40, 124, 160, 136)],
      sw: { x: 120, y: 102, id: 'sw1', label: '水門スイッチ①' },
      enemies: [{ kind: 'acolyte', x: 86, y: 184 }, { kind: 'acolyte', x: 154, y: 184 }, { kind: 'cultist', x: 120, y: 248 }]
    });
    add(1, 0, {
      name: '北西の髪束水壇', doors: { w: 'open', s: 'open', e: 'switch' },
      zones: [w(36, 120, 168, 144)],
      item: { x: 120, y: 98, id: 'cache1', type: 'shards', amount: 90 },
      enemies: [{ kind: 'cultist', x: 84, y: 170 }, { kind: 'crawler', x: 156, y: 248 }]
    });
    add(2, 0, {
      name: '封印されし聖水宝室', carpet: 'v', doors: { w: 'switch' },
      zones: [w(46, 144, 148, 108)],
      pillars: [{ x: 46, y: 116, w: 18, h: 18 }, { x: 176, y: 116, w: 18, h: 18 }],
      item: { x: 120, y: 106, id: 'silverKey', type: 'silverKey' },
      enemies: [{ kind: 'acolyte', x: 120, y: 184 }, { kind: 'poisoner', x: 120, y: 248 }]
    });
    add(3, 0, {
      name: '北東の水没塔', doors: { s: 'open' },
      zones: [w(44, 132, 152, 124)],
      item: { x: 120, y: 92, id: 'cache2', type: 'shards', amount: 65 },
      enemies: [{ kind: 'crawler', x: 86, y: 228 }, { kind: 'crawler', x: 154, y: 228 }]
    });
    add(4, 0, {
      name: '水没神殿・深淵の至聖池', carpet: 'boss', isBossRoom: true, doors: { s: 'silver' },
      zones: [w(24, 124, 72, 144), w(144, 124, 72, 144)],
      pillars: [{ x: 40, y: 92, w: 18, h: 18 }, { x: 182, y: 92, w: 18, h: 18 }, { x: 40, y: 266, w: 18, h: 18 }, { x: 182, y: 266, w: 18, h: 18 }],
      enemies: [{ kind: 'boss', x: 120, y: 116 }]
    });
    return rooms;
  }

  // ===== STAGE 3: 風化の砂漠神殿 (Start West 0,2 -> IronKey South 2,3 -> Diagonal Switches 0,0 & 4,3 -> SilverKey 3,0 -> Boss East 4,1) =====
  function buildStage3(add, rooms) {
    const s = (x, y, ww, h) => ({ type: 'sand', x, y, w: ww, h });
    // West Wing (open from Start 0,2)
    add(0, 2, {
      name: '砂漠神殿・西の風化門', carpet: 'h', doors: { n: 'open', s: 'open', e: 'iron' },
      shrine: { x: 120, y: 158, id: 'shrine1', label: '西砂門の祠' },
      zones: [s(26, 286, 62, 68), s(152, 286, 62, 68)],
      pillars: [{ x: 44, y: 92, w: 18, h: 18 }, { x: 178, y: 92, w: 18, h: 18 }]
    });
    add(0, 3, {
      name: '南西の砂葬室', doors: { n: 'open', e: 'open' },
      zones: [s(36, 130, 168, 120)],
      pillars: [{ x: 56, y: 112, w: 18, h: 18 }, { x: 166, y: 256, w: 18, h: 18 }],
      enemies: [{ kind: 'crawler', x: 96, y: 176 }, { kind: 'cultist', x: 152, y: 224 }]
    });
    add(1, 3, {
      name: '流砂の南回廊', carpet: 'h', doors: { w: 'open', e: 'open' },
      zones: [s(56, 152, 128, 80)],
      traps: [{ side: 'n', pos: 84, interval: 2.2, offset: 0.2 }, { side: 's', pos: 156, interval: 2.2, offset: 1.3 }],
      spikes: [{ x: 102, y: 174, w: 36, h: 36, interval: 2.7, activeDur: 0.95, offset: 0.5 }],
      enemies: [{ kind: 'poisoner', x: 84, y: 188 }, { kind: 'cultist', x: 156, y: 204 }]
    });
    add(2, 3, {
      name: '埋没せし鉄鍵の祭壇', carpet: 'v', doors: { w: 'open' },
      zones: [s(30, 144, 180, 96)],
      pillars: [{ x: 44, y: 116, w: 18, h: 18 }, { x: 178, y: 116, w: 18, h: 18 }, { x: 44, y: 256, w: 18, h: 18 }, { x: 178, y: 256, w: 18, h: 18 }],
      item: { x: 120, y: 190, id: 'ironKey', type: 'ironKey' },
      enemies: [{ kind: 'acolyte', x: 86, y: 162 }, { kind: 'poisoner', x: 154, y: 224 }, { kind: 'crawler', x: 120, y: 126 }]
    });
    add(0, 1, {
      name: '北西の砂塵廊', carpet: 'v', doors: { s: 'open', n: 'open' },
      zones: [s(50, 136, 140, 112)],
      traps: [{ side: 'e', pos: 192, interval: 2.1, offset: 0.5 }],
      enemies: [{ kind: 'cultist', x: 120, y: 148 }, { kind: 'crawler', x: 120, y: 242 }]
    });
    add(0, 0, {
      name: '北西の砂時計塔', carpet: 'v', doors: { s: 'open', e: 'open' },
      zones: [s(40, 132, 160, 128)],
      sw: { x: 120, y: 102, id: 'sw1', label: '砂時計スイッチ①' },
      enemies: [{ kind: 'acolyte', x: 86, y: 184 }, { kind: 'poisoner', x: 154, y: 220 }]
    });
    add(1, 0, {
      name: '風化の北回廊', doors: { w: 'open', e: 'open' },
      zones: [s(48, 140, 144, 108)],
      spikes: [{ x: 102, y: 174, w: 36, h: 36, interval: 2.6, activeDur: 0.95, offset: 0.4 }],
      item: { x: 120, y: 98, id: 'cache1', type: 'shards', amount: 130 },
      enemies: [{ kind: 'cultist', x: 78, y: 162 }, { kind: 'crawler', x: 162, y: 236 }]
    });
    add(2, 0, {
      name: '乾渇の礼拝所', doors: { w: 'open' },
      zones: [s(36, 124, 168, 128)],
      lore: {
        x: 120, y: 312, title: '砂に埋もれた走り書き',
        text: '「砂漠の神殿までツインテール教に堕ちた。砂の糸に絡め取られ、引きずり込まれる悲鳴が夜ごと響く……。\n　北西と南東、二つの砂時計を反転させた先にある銀鍵に、とうとう届かなかった。\n　だが祠の女神像だけは、今もかすかに温もりを保っている。祈りはまだ消えていないはずだ……。」'
      },
      enemies: [{ kind: 'acolyte', x: 88, y: 184 }, { kind: 'acolyte', x: 152, y: 184 }]
    });

    // Iron-Gated Central & East Wing (entered via 0,2 <-iron-> 1,2)
    add(1, 2, {
      name: '中央砂廊・西門', carpet: 'h', doors: { w: 'iron', n: 'open', e: 'open' },
      zones: [s(56, 146, 128, 96)],
      pillars: [{ x: 48, y: 110, w: 18, h: 18 }, { x: 174, y: 254, w: 18, h: 18 }],
      enemies: [{ kind: 'cultist', x: 120, y: 152 }, { kind: 'poisoner', x: 120, y: 238 }]
    });
    add(1, 1, {
      name: '砂嵐の中央広間・祠', carpet: 'v', doors: { s: 'open', e: 'open' },
      shrine: { x: 120, y: 170, id: 'shrine2', label: '風化回廊の祠' },
      zones: [s(26, 260, 74, 80), s(140, 260, 74, 80)],
      pillars: [{ x: 44, y: 98, w: 18, h: 18 }, { x: 178, y: 98, w: 18, h: 18 }]
    });
    add(2, 2, {
      name: '風化せし中央砂廊', carpet: 'cross', doors: { w: 'open', n: 'open', e: 'open' },
      zones: [s(46, 140, 148, 108)],
      spikes: [
        { x: 102, y: 122, w: 36, h: 36, interval: 2.6, activeDur: 0.95, offset: 0.0 },
        { x: 102, y: 226, w: 36, h: 36, interval: 2.6, activeDur: 0.95, offset: 1.3 }
      ],
      enemies: [{ kind: 'cultist', x: 84, y: 188 }, { kind: 'acolyte', x: 156, y: 188 }]
    });
    add(2, 1, {
      name: '砂織の渡り廊下', carpet: 'h', doors: { w: 'open', s: 'open', e: 'open' },
      zones: [s(54, 136, 132, 112)],
      traps: [{ side: 'n', pos: 120, interval: 2.0, offset: 0.4 }],
      enemies: [{ kind: 'crawler', x: 120, y: 154 }, { kind: 'poisoner', x: 120, y: 236 }]
    });
    add(3, 2, {
      name: '東砂翼の回廊', carpet: 'cross', doors: { w: 'open', s: 'open', n: 'short', e: 'open' },
      zones: [s(52, 150, 136, 84)],
      traps: [{ side: 'w', pos: 130, interval: 2.1, offset: 0.2 }, { side: 'w', pos: 256, interval: 2.1, offset: 1.2 }],
      enemies: [{ kind: 'cultist', x: 96, y: 188 }, { kind: 'acolyte', x: 152, y: 188 }, { kind: 'crawler', x: 120, y: 244 }]
    });
    add(3, 3, {
      name: '苦行の砂懺悔室', doors: { n: 'open', e: 'open' },
      zones: [s(44, 144, 152, 96)],
      pews: [{ x: 46, y: 118, w: 148, h: 14 }, { x: 46, y: 256, w: 148, h: 14 }],
      enemies: [{ kind: 'poisoner', x: 88, y: 192 }, { kind: 'cultist', x: 152, y: 192 }]
    });
    add(4, 3, {
      name: '南東の砂時計塔', doors: { w: 'open', n: 'open' },
      zones: [s(40, 144, 160, 100)],
      sw: { x: 120, y: 312, id: 'sw2', label: '砂時計スイッチ②' },
      enemies: [{ kind: 'acolyte', x: 86, y: 186 }, { kind: 'poisoner', x: 154, y: 244 }]
    });
    add(4, 2, {
      name: '東端の風化鐘室', doors: { s: 'open', w: 'open' },
      zones: [s(42, 128, 156, 124)],
      item: { x: 120, y: 102, id: 'cache2', type: 'shards', amount: 95 },
      enemies: [{ kind: 'crawler', x: 86, y: 214 }, { kind: 'crawler', x: 154, y: 214 }]
    });
    add(3, 1, {
      name: '至聖砂前・砂時計の祠', carpet: 'cross', doors: { w: 'open', s: 'short', n: 'switch', e: 'silver' },
      shrine: { x: 120, y: 162, id: 'shrine3', label: '砂時計の祠' },
      sw: { x: 120, y: 320, id: 'shortcut', label: '東砂翼ショートカット' },
      pillars: [{ x: 42, y: 88, w: 18, h: 18 }, { x: 180, y: 88, w: 18, h: 18 }, { x: 42, y: 274, w: 18, h: 18 }, { x: 180, y: 274, w: 18, h: 18 }]
    });
    add(3, 0, {
      name: '封印されし黄金灰宝室', carpet: 'v', doors: { s: 'switch', e: 'open' },
      zones: [s(46, 144, 148, 108)],
      pillars: [{ x: 46, y: 116, w: 18, h: 18 }, { x: 176, y: 116, w: 18, h: 18 }],
      item: { x: 120, y: 106, id: 'silverKey', type: 'silverKey' },
      enemies: [{ kind: 'acolyte', x: 120, y: 184 }, { kind: 'poisoner', x: 120, y: 248 }]
    });
    add(4, 0, {
      name: '北東の黄金灰宝庫', doors: { w: 'open' },
      zones: [s(44, 132, 152, 124)],
      item: { x: 120, y: 92, id: 'cache3', type: 'shards', amount: 110 },
      enemies: [{ kind: 'acolyte', x: 86, y: 220 }, { kind: 'cultist', x: 154, y: 220 }]
    });
    add(4, 1, {
      name: '砂漠神殿・砂織の至聖所', carpet: 'boss', isBossRoom: true, doors: { w: 'silver' },
      zones: [s(28, 120, 184, 68), s(28, 214, 184, 68)],
      pillars: [{ x: 40, y: 92, w: 18, h: 18 }, { x: 182, y: 92, w: 18, h: 18 }, { x: 40, y: 266, w: 18, h: 18 }, { x: 182, y: 266, w: 18, h: 18 }],
      enemies: [{ kind: 'boss', x: 120, y: 116 }]
    });
    return rooms;
  }

  // ===== STAGE 4: 凍てつく贖罪の雪神殿 (Start SE 4,3 -> East Spiral IronKey NE 4,0 -> SW Switches 0,3 & 2,1 -> SilverKey 2,0 -> Boss NW 0,0) =====
  function buildStage4(add, rooms) {
    const ic = (x, y, ww, h) => ({ type: 'ice', x, y, w: ww, h });
    // East Spiral (open from Start SE 4,3 up to IronKey NE 4,0)
    add(4, 3, {
      name: '雪神殿・南東の雪門', carpet: 'v', doors: { n: 'open', w: 'iron' },
      shrine: { x: 120, y: 158, id: 'shrine1', label: '雪門の祠' },
      zones: [ic(26, 286, 62, 68), ic(152, 286, 62, 68)],
      pillars: [{ x: 44, y: 92, w: 18, h: 18 }, { x: 178, y: 92, w: 18, h: 18 }]
    });
    add(4, 2, {
      name: '東氷翼の回廊', carpet: 'v', doors: { s: 'open', n: 'open', w: 'open' },
      zones: [ic(48, 140, 144, 108)],
      traps: [{ side: 'e', pos: 192, interval: 2.0, offset: 0.3 }],
      spikes: [{ x: 102, y: 174, w: 36, h: 36, interval: 2.6, activeDur: 0.95, offset: 0.6 }],
      enemies: [{ kind: 'cultist', x: 86, y: 188 }, { kind: 'poisoner', x: 154, y: 214 }]
    });
    add(3, 2, {
      name: '氷結の東身廊', doors: { e: 'open', n: 'open' },
      zones: [ic(42, 126, 156, 132)],
      pillars: [{ x: 64, y: 132, w: 18, h: 18 }, { x: 158, y: 242, w: 18, h: 18 }],
      enemies: [{ kind: 'acolyte', x: 90, y: 184 }, { kind: 'crawler', x: 152, y: 192 }]
    });
    add(4, 1, {
      name: '吹雪の東渡り廊下', carpet: 'v', doors: { s: 'open', n: 'open', w: 'open' },
      zones: [ic(52, 134, 136, 116)],
      traps: [{ side: 'n', pos: 76, interval: 1.9, offset: 0.5 }],
      enemies: [{ kind: 'crawler', x: 120, y: 152 }, { kind: 'poisoner', x: 120, y: 238 }]
    });
    add(3, 1, {
      name: '鏡氷の中央聖堂・祠', carpet: 'v', doors: { e: 'open', s: 'open', n: 'open' },
      shrine: { x: 120, y: 170, id: 'shrine2', label: '氷柱回廊の祠' },
      zones: [ic(26, 260, 74, 80), ic(140, 260, 74, 80)],
      pillars: [{ x: 44, y: 98, w: 18, h: 18 }, { x: 178, y: 98, w: 18, h: 18 }]
    });
    add(4, 0, {
      name: '北東の凍塔', carpet: 'v', doors: { s: 'open', w: 'open' },
      zones: [ic(30, 144, 180, 96)],
      pillars: [{ x: 44, y: 116, w: 18, h: 18 }, { x: 178, y: 116, w: 18, h: 18 }, { x: 44, y: 256, w: 18, h: 18 }, { x: 178, y: 256, w: 18, h: 18 }],
      item: { x: 120, y: 190, id: 'ironKey', type: 'ironKey' },
      enemies: [{ kind: 'acolyte', x: 86, y: 162 }, { kind: 'poisoner', x: 154, y: 224 }, { kind: 'crawler', x: 120, y: 126 }]
    });
    add(3, 0, {
      name: '北東の氷鐘室', doors: { e: 'open', s: 'open' },
      zones: [ic(40, 128, 160, 128)],
      item: { x: 120, y: 98, id: 'cache1', type: 'shards', amount: 180 },
      enemies: [{ kind: 'cultist', x: 84, y: 180 }, { kind: 'acolyte', x: 156, y: 228 }]
    });

    // Iron-Gated South & West Spiral (entered via 4,3 <-iron-> 3,3)
    add(3, 3, {
      name: '南の滑氷回廊', carpet: 'h', doors: { e: 'iron', w: 'open' },
      zones: [ic(36, 140, 168, 108)],
      traps: [{ side: 'n', pos: 84, interval: 2.0, offset: 0.2 }, { side: 's', pos: 156, interval: 2.0, offset: 1.2 }],
      enemies: [{ kind: 'cultist', x: 96, y: 188 }, { kind: 'crawler', x: 152, y: 196 }]
    });
    add(2, 3, {
      name: '凍土の納骨堂', carpet: 'cross', doors: { e: 'open', w: 'open', n: 'open' },
      zones: [ic(26, 134, 62, 116), ic(152, 134, 62, 116)],
      lore: {
        x: 120, y: 318, title: '凍てついた最後の手記',
        text: '「これが最後の神殿……玉座の双尾教皇を倒せば、このおぞましい呪いも終わるはずだった。\n　氷床を滑る勢いのまま斬り込めば届くはずなのに、もう指が動かない……。\n　だが、ポニーテールの女神の厳格な規律に我々は耐えられなかったのだ。\n　愚かだった……反省している。許してくれ、女神よ……！」'
      },
      enemies: [{ kind: 'acolyte', x: 120, y: 146 }, { kind: 'poisoner', x: 120, y: 232 }]
    });
    add(1, 3, {
      name: '白霜の南懺悔室', carpet: 'h', doors: { e: 'open', w: 'open' },
      zones: [ic(46, 148, 148, 92)],
      spikes: [{ x: 102, y: 174, w: 36, h: 36, interval: 2.5, activeDur: 0.95, offset: 0.4 }],
      enemies: [{ kind: 'cultist', x: 86, y: 188 }, { kind: 'acolyte', x: 154, y: 188 }]
    });
    add(0, 3, {
      name: '南西の解氷室', doors: { e: 'open', n: 'open' },
      zones: [ic(44, 146, 152, 92)],
      sw: { x: 120, y: 312, id: 'sw1', label: '解氷の燭台①' },
      enemies: [{ kind: 'poisoner', x: 86, y: 196 }, { kind: 'acolyte', x: 154, y: 244 }]
    });
    add(2, 2, {
      name: '中央の氷柱広間', carpet: 'v', doors: { s: 'open', w: 'open', n: 'open' },
      zones: [ic(48, 140, 144, 108)],
      spikes: [
        { x: 102, y: 122, w: 36, h: 36, interval: 2.5, activeDur: 0.95, offset: 0.0 },
        { x: 102, y: 226, w: 36, h: 36, interval: 2.5, activeDur: 0.95, offset: 1.25 }
      ],
      enemies: [{ kind: 'cultist', x: 84, y: 188 }, { kind: 'crawler', x: 156, y: 188 }, { kind: 'poisoner', x: 120, y: 148 }]
    });
    add(1, 2, {
      name: '西の氷棺礼拝所', doors: { e: 'open', w: 'open', n: 'open' },
      zones: [ic(40, 128, 160, 128)],
      pillars: [{ x: 52, y: 110, w: 18, h: 18 }, { x: 170, y: 254, w: 18, h: 18 }],
      enemies: [{ kind: 'acolyte', x: 90, y: 186 }, { kind: 'acolyte', x: 150, y: 186 }]
    });
    add(0, 2, {
      name: '西氷翼の回廊', carpet: 'v', doors: { s: 'open', e: 'open', n: 'short' },
      zones: [ic(52, 136, 136, 112)],
      traps: [{ side: 'w', pos: 130, interval: 2.0, offset: 0.2 }, { side: 'w', pos: 256, interval: 2.0, offset: 1.1 }],
      enemies: [{ kind: 'cultist', x: 120, y: 156 }, { kind: 'poisoner', x: 120, y: 236 }]
    });
    add(2, 1, {
      name: '北中央の解氷回廊', carpet: 'cross', doors: { s: 'open', w: 'open', n: 'switch' },
      zones: [ic(46, 140, 148, 108)],
      sw: { x: 174, y: 192, id: 'sw2', label: '解氷の燭台②' },
      enemies: [{ kind: 'acolyte', x: 90, y: 188 }, { kind: 'cultist', x: 148, y: 236 }]
    });
    add(1, 1, {
      name: '西の氷橋', carpet: 'h', doors: { s: 'open', e: 'open', w: 'open' },
      zones: [ic(54, 136, 132, 112)],
      traps: [{ side: 'n', pos: 120, interval: 1.9, offset: 0.4 }],
      enemies: [{ kind: 'crawler', x: 120, y: 154 }, { kind: 'poisoner', x: 120, y: 236 }]
    });
    add(0, 1, {
      name: '最終聖域前・贖罪の祠', carpet: 'cross', doors: { e: 'open', s: 'short', n: 'silver' },
      shrine: { x: 120, y: 162, id: 'shrine3', label: '贖罪前の祠' },
      sw: { x: 120, y: 320, id: 'shortcut', label: '西氷翼ショートカット' },
      pillars: [{ x: 42, y: 88, w: 18, h: 18 }, { x: 180, y: 88, w: 18, h: 18 }, { x: 42, y: 274, w: 18, h: 18 }, { x: 180, y: 274, w: 18, h: 18 }]
    });

    // Switch-Gated Silver Vault (2,0 & 1,0) and Silver-Gated Boss Throne (NW 0,0)
    add(2, 0, {
      name: '解氷せし白銀宝室', carpet: 'v', doors: { s: 'switch', w: 'open' },
      zones: [ic(46, 144, 148, 108)],
      pillars: [{ x: 46, y: 116, w: 18, h: 18 }, { x: 176, y: 116, w: 18, h: 18 }],
      item: { x: 120, y: 106, id: 'silverKey', type: 'silverKey' },
      enemies: [{ kind: 'acolyte', x: 120, y: 184 }, { kind: 'poisoner', x: 120, y: 248 }]
    });
    add(1, 0, {
      name: '白銀の聖歌隊席', doors: { e: 'open' },
      zones: [ic(44, 132, 152, 124)],
      item: { x: 120, y: 92, id: 'cache2', type: 'shards', amount: 150 },
      enemies: [{ kind: 'acolyte', x: 86, y: 224 }, { kind: 'crawler', x: 154, y: 224 }]
    });
    add(0, 0, {
      name: '雪神殿・白銀教皇の玉座', carpet: 'boss', isBossRoom: true, doors: { s: 'silver' },
      zones: [ic(26, 72, 188, 240)],
      pillars: [{ x: 40, y: 92, w: 18, h: 18 }, { x: 182, y: 92, w: 18, h: 18 }, { x: 40, y: 266, w: 18, h: 18 }, { x: 182, y: 266, w: 18, h: 18 }],
      enemies: [{ kind: 'boss', x: 120, y: 116 }]
    });
    return rooms;
  }

  // ===== ENDLESS MODE: ツインテール教団の地下隠れ家 (Random 20-room 5x4 labyrinth per floor, NO shrines!) =====
  function buildEndlessFloor(floorNum) {
    const f = Math.max(1, floorNum || 1);
    const themes = ['cathedral', 'water', 'desert', 'snow'];
    const theme = themes[(f - 1) % themes.length];
    const rooms = {};
    const cols = 5, rows = 4;

    const randInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
    const shuffle = arr => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };

    // 1. Initialize 20 empty cells on 5x4 grid
    const adj = {};
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        adj[`${gx},${gy}`] = {};
      }
    }

    // 2. Randomized DFS spanning tree from random start cell -> guarantees all 20 rooms connected
    const startGx = randInt(0, cols - 1);
    const startGy = randInt(0, rows - 1);
    const startKey = `${startGx},${startGy}`;
    const visited = new Set([startKey]);
    const dirs = [
      { d: 'n', opp: 's', dx: 0, dy: -1 },
      { d: 's', opp: 'n', dx: 0, dy: 1 },
      { d: 'w', opp: 'e', dx: -1, dy: 0 },
      { d: 'e', opp: 'w', dx: 1, dy: 0 }
    ];

    function carve(gx, gy) {
      const key = `${gx},${gy}`;
      for (const dir of shuffle(dirs)) {
        const nx = gx + dir.dx, ny = gy + dir.dy;
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
        const nkey = `${nx},${ny}`;
        if (!visited.has(nkey)) {
          visited.add(nkey);
          adj[key][dir.d] = 'open';
          adj[nkey][dir.opp] = 'open';
          carve(nx, ny);
        }
      }
    }
    carve(startGx, startGy);

    // 3. Add 6-9 extra loop doors so hideout has rich branching routes
    const extraTarget = randInt(6, 9);
    let added = 0;
    for (let tries = 0; tries < 60 && added < extraTarget; tries++) {
      const gx = randInt(0, cols - 1), gy = randInt(0, rows - 1);
      const dir = dirs[randInt(0, dirs.length - 1)];
      const nx = gx + dir.dx, ny = gy + dir.dy;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      const k1 = `${gx},${gy}`, k2 = `${nx},${ny}`;
      if (!adj[k1][dir.d]) {
        adj[k1][dir.d] = 'open';
        adj[k2][dir.opp] = 'open';
        added++;
      }
    }

    // 4. BFS from startKey to find farthest room for the Descending Staircase
    const distMap = { [startKey]: 0 };
    const queue = [startKey];
    let stairKey = startKey, maxDist = -1;
    while (queue.length) {
      const cur = queue.shift();
      const d0 = distMap[cur];
      if (d0 > maxDist && cur !== startKey) { maxDist = d0; stairKey = cur; }
      const [cx, cy] = cur.split(',').map(Number);
      for (const dir of dirs) {
        if (!adj[cur][dir.d]) continue;
        const nkey = `${cx + dir.dx},${cy + dir.dy}`;
        if (distMap[nkey] === undefined) {
          distMap[nkey] = d0 + 1;
          queue.push(nkey);
        }
      }
    }

    const roomNames = [
      '双尾の密議室', '血髪の拷問廊', '異端の地下礼拝所', '編まれた地下牢',
      '呪髪の貯蔵庫', '毒霧の培養室', '狂信者の宿舎', '剥落の地下回廊',
      '双尾教の処刑場', '灰まみれの納骨廊', '暗黒の洗礼槽', '禁断の聖歌室',
      '絡まる髪の広間', '異形の祭具庫', '深層の懺悔室', '朽ちた地下鐘楼',
      '呪われし講堂', '双尾の練兵室', '血濡れの地下通路', '異端者の隠し部屋'
    ];

    const pillarPatterns = [
      [{ x: 46, y: 102, w: 18, h: 18 }, { x: 176, y: 102, w: 18, h: 18 }, { x: 46, y: 262, w: 18, h: 18 }, { x: 176, y: 262, w: 18, h: 18 }],
      [{ x: 111, y: 132, w: 18, h: 18 }, { x: 111, y: 236, w: 18, h: 18 }],
      [{ x: 64, y: 162, w: 18, h: 18 }, { x: 158, y: 162, w: 18, h: 18 }],
      [{ x: 52, y: 122, w: 18, h: 18 }, { x: 170, y: 244, w: 18, h: 18 }],
      []
    ];
    const pewPatterns = [
      [{ x: 44, y: 138, w: 46, h: 14 }, { x: 150, y: 138, w: 46, h: 14 }, { x: 44, y: 242, w: 46, h: 14 }, { x: 150, y: 242, w: 46, h: 14 }],
      [{ x: 46, y: 122, w: 148, h: 14 }, { x: 46, y: 256, w: 148, h: 14 }],
      []
    ];

    const enemySpawnSlots = [
      { x: 76, y: 118 }, { x: 164, y: 118 }, { x: 120, y: 146 },
      { x: 72, y: 192 }, { x: 168, y: 192 }, { x: 120, y: 204 },
      { x: 78, y: 264 }, { x: 162, y: 264 }, { x: 120, y: 286 }
    ];

    function pickEnemyKind() {
      const r = Math.random();
      if (f >= 3) {
        if (r < 0.28) return 'cultist';
        if (r < 0.52) return 'crawler';
        if (r < 0.78) return 'acolyte';
        return 'poisoner';
      }
      if (r < 0.36) return 'cultist';
      if (r < 0.62) return 'crawler';
      if (r < 0.82) return 'acolyte';
      return 'poisoner';
    }

    function overlapsSolid(x, y, solids) {
      for (const o of solids) {
        if (x > o.x - 10 && x < o.x + o.w + 10 && y > o.y - 10 && y < o.y + o.h + 10) return true;
      }
      return false;
    }

    let nameIdx = 0;
    const shuffledNames = shuffle(roomNames);
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        const key = `${gx},${gy}`;
        const isStart = key === startKey;
        const isStair = key === stairKey;

        const pillars = isStart
          ? pillarPatterns[0]
          : isStair
            ? pillarPatterns[0]
            : pillarPatterns[randInt(0, pillarPatterns.length - 1)];
        const pews = (!isStart && !isStair && pillars.length === 0 && Math.random() < 0.45)
          ? pewPatterns[randInt(0, pewPatterns.length - 1)]
          : [];
        const solids = [...pillars, ...pews];

        // Optional floor terrain zones matching floor theme
        const zones = [];
        if (!isStart && theme !== 'cathedral' && Math.random() < 0.42) {
          zones.push({ type: theme === 'water' ? 'water' : theme === 'desert' ? 'sand' : 'ice', x: 34, y: 118, w: 172, h: 148 });
        }

        // Occasional arrow traps scaling with floor depth
        const traps = [];
        if (!isStart && !isStair && Math.random() < Math.min(0.45, 0.14 + f * 0.04)) {
          const interval = Math.max(1.5, 2.5 - f * 0.08);
          if (Math.random() < 0.5) {
            traps.push({ side: 'n', pos: 80, interval, offset: 0.3 });
            traps.push({ side: 'n', pos: 160, interval, offset: 1.2 });
          } else {
            traps.push({ side: 'w', pos: 136, interval, offset: 0.4 });
            traps.push({ side: 'w', pos: 248, interval, offset: 1.3 });
          }
        }

        // Floor spike traps (pop up at regular intervals!)
        const spikes = [];
        if (!isStart && !isStair && Math.random() < Math.min(0.48, 0.24 + f * 0.04)) {
          const spInt = Math.max(2.1, 2.9 - f * 0.08);
          const cands = [
            { x: 102, y: 174, w: 36, h: 36 },
            { x: 56, y: 174, w: 36, h: 36 },
            { x: 148, y: 174, w: 36, h: 36 },
            { x: 102, y: 120, w: 36, h: 36 },
            { x: 102, y: 232, w: 36, h: 36 }
          ].filter(c => !overlapsSolid(c.x + c.w / 2, c.y + c.h / 2, solids));
          const pick = shuffle(cands).slice(0, f >= 3 ? 2 : 1);
          pick.forEach((c, idx) => spikes.push({ ...c, interval: spInt, activeDur: 0.95, offset: idx * (spInt * 0.5) }));
        }

        // Dense cultist enemy packs — more enemies on every floor!
        const enemies = [];
        if (!isStart) {
          const validSlots = shuffle(enemySpawnSlots.filter(s => !overlapsSolid(s.x, s.y, solids)));
          if (isStair) {
            const count = Math.min(validSlots.length, Math.min(8, 4 + f));
            // Every 3rd floor includes a floor-guardian Boss Warden in the stair room (with light escort so it stays fair!)
            if (f % 3 === 0) {
              enemies.push({ kind: 'boss', x: 120, y: 142 });
              const escortCnt = Math.min(validSlots.length, f >= 6 ? 2 : 1);
              for (let i = 0; i < escortCnt; i++) {
                enemies.push({ kind: pickEnemyKind(), x: validSlots[i].x, y: validSlots[i].y });
              }
            } else {
              for (let i = 0; i < count; i++) {
                enemies.push({ kind: pickEnemyKind(), x: validSlots[i].x, y: validSlots[i].y });
              }
            }
          } else {
            const minCnt = Math.min(validSlots.length, Math.min(6, 3 + Math.floor((f - 1) * 0.65)));
            const maxCnt = Math.min(validSlots.length, Math.min(8, minCnt + 2));
            const count = randInt(minCnt, Math.max(minCnt, maxCnt));
            for (let i = 0; i < count; i++) {
              enemies.push({ kind: pickEnemyKind(), x: validSlots[i].x, y: validSlots[i].y });
            }
          }
        }

        rooms[key] = {
          gx, gy, key,
          name: isStart ? `地下隠れ家 B${f}F・降り口`
            : isStair ? `地下隠れ家 B${f}F・深層階段`
            : shuffledNames[nameIdx++ % shuffledNames.length],
          carpet: isStair ? 'boss' : (Math.random() < 0.35 ? 'v' : null),
          doors: adj[key],
          pillars,
          pews,
          zones,
          shrine: isStart ? { x: 120, y: 158, id: `endless_shrine_${f}`, label: `B${f}Fの祠` } : null,
          item: null,
          sw: null,
          lore: (isStart && f === 1) ? {
            x: 120, y: 292,
            title: '血の滲んだ教団の通達',
            text: '「地下隠れ家の全信徒へ告ぐ。\n　教団の中から背教者が出たらしい――金髪の双尾でありながら異形化を拒み、あろうことか元の仲間たちを刈り取っているという。\n　単尾の異端者もろとも、見つけ次第その場で殺せ。誰一人として階段の先へ通すな……。」'
          } : null,
          traps,
          spikes,
          enemies,
          stairs: isStair ? { x: 120, y: 112 } : null,
          isBossRoom: isStair && f % 3 === 0
        };
      }
    }

    const meta = {
      id: 99,
      name: `ツインテール教団の地下隠れ家 B${f}F`,
      theme,
      bossName: `地下隠れ家 B${f}F 教団守護者`,
      bossTailName: '異端の双尾',
      bossHp: Math.round(230 * (1 + (f - 1) * 0.24)),
      bossAtk: Math.round(18 * (1 + (f - 1) * 0.14)),
      bossSpd: Math.min(48, 32 + Math.floor(f * 1.5)),
      bossDrop: 120 + f * 40
    };

    return { rooms, startKey, stairKey, meta };
  }

  return { RW, RH, WALL, DOOR_W, DOOR_H, STAGE_META, buildStageRooms, buildEndlessFloor };
})();
