// Stage 1: 朽ちた鐘楼聖堂 — 5x4 = 20 Connected Rooms
// Logical room dimensions: 240 x 384 pixels (9:16 portrait mobile-optimized)
window.Stage1Map = (() => {
  const RW = 240;
  const RH = 384;
  const WALL = 18;
  const DOOR_W = 44; // opening width for N/S doors
  const DOOR_H = 48; // opening height for E/W doors

  // Door types:
  // 'open'   : freely passable
  // 'iron'   : requires ironKey
  // 'silver' : requires silverKey (Boss Sanctuary)
  // 'switch' : requires both sw1 & sw2
  // 'short'  : shortcut gate opened by lever in (2,1)
  function createRooms() {
    const rooms = {};
    const add = (gx, gy, def) => {
      const key = `${gx},${gy}`;
      rooms[key] = {
        gx, gy, key,
        name: def.name,
        carpet: def.carpet || null, // 'v', 'h', 'cross', 'boss'
        doors: def.doors || {},     // { n, s, e, w }
        pillars: def.pillars || [], // [{x,y,w,h}]
        pews: def.pews || [],       // [{x,y,w,h}]
        shrine: def.shrine || null, // {x,y,id,label}
        item: def.item || null,     // {x,y,id,type:'ironKey'|'silverKey'|'shards', amount}
        sw: def.sw || null,         // {x,y,id:'sw1'|'sw2'|'shortcut', label}
        lore: def.lore || null,     // {x,y,title,text}
        traps: def.traps || [],     // [{side:'w'|'e'|'n'|'s', pos, interval, offset}]
        enemies: def.enemies || [], // [{kind:'cultist'|'crawler'|'acolyte'|'poisoner'|'boss', x, y}]
        isBossRoom: !!def.isBossRoom
      };
    };

    // ===== ROW 3 (South: Entrance, West Crypt, East Wing Entry) =====
    add(2, 3, {
      name: '聖堂入口・単尾の礼拝堂',
      carpet: 'v',
      doors: { n: 'open', w: 'open', e: 'iron' },
      shrine: { x: 120, y: 158, id: 'shrine1', label: '入口の祠' },
      lore: {
        x: 68, y: 190, title: '風化した戒律の石碑',
        text: '「万物を一本の紐にて縛れ。二股に裂かれし髪は異端の証なり。\n　慈悲を望むな。女神はただ、単一の秩序のみを愛で給う。」'
      },
      pillars: [
        { x: 42, y: 92, w: 18, h: 18 }, { x: 180, y: 92, w: 18, h: 18 },
        { x: 42, y: 268, w: 18, h: 18 }, { x: 180, y: 268, w: 18, h: 18 }
      ],
      enemies: []
    });

    add(1, 3, {
      name: '崩れた南回廊',
      carpet: 'h',
      doors: { e: 'open', w: 'open', n: 'open' },
      traps: [
        { side: 'n', pos: 80, interval: 2.6, offset: 0.4 },
        { side: 'n', pos: 160, interval: 2.6, offset: 1.7 }
      ],
      pews: [
        { x: 46, y: 122, w: 48, h: 14 }, { x: 146, y: 122, w: 48, h: 14 },
        { x: 46, y: 256, w: 48, h: 14 }, { x: 146, y: 256, w: 48, h: 14 }
      ],
      enemies: [
        { kind: 'cultist', x: 85, y: 188 },
        { kind: 'cultist', x: 158, y: 210 }
      ]
    });

    add(0, 3, {
      name: '西の納骨堂',
      doors: { e: 'open', n: 'open' },
      pillars: [
        { x: 64, y: 132, w: 18, h: 18 }, { x: 156, y: 132, w: 18, h: 18 },
        { x: 64, y: 244, w: 18, h: 18 }, { x: 156, y: 244, w: 18, h: 18 }
      ],
      enemies: [
        { kind: 'poisoner', x: 120, y: 156 },
        { kind: 'crawler', x: 118, y: 260 }
      ]
    });

    add(3, 3, {
      name: '東翼の玄関',
      carpet: 'h',
      doors: { w: 'iron', e: 'open', n: 'open' },
      pillars: [
        { x: 56, y: 112, w: 18, h: 18 }, { x: 166, y: 112, w: 18, h: 18 },
        { x: 56, y: 258, w: 18, h: 18 }, { x: 166, y: 258, w: 18, h: 18 }
      ],
      enemies: [
        { kind: 'cultist', x: 120, y: 145 },
        { kind: 'acolyte', x: 156, y: 230 }
      ]
    });

    add(4, 3, {
      name: '東の懺悔室',
      doors: { w: 'open', n: 'open' },
      pews: [
        { x: 46, y: 144, w: 46, h: 14 }, { x: 148, y: 144, w: 46, h: 14 },
        { x: 46, y: 236, w: 46, h: 14 }, { x: 148, y: 236, w: 46, h: 14 }
      ],
      sw: { x: 120, y: 312, id: 'sw1', label: '共鳴スイッチ①' },
      enemies: [
        { kind: 'poisoner', x: 96, y: 196 },
        { kind: 'crawler', x: 146, y: 274 }
      ]
    });

    // ===== ROW 2 (Mid-Lower: West Crypt Key, Central Nave, East Cloister) =====
    add(0, 2, {
      name: '西の地下礼拝所',
      carpet: 'v',
      doors: { s: 'open', n: 'open' },
      pillars: [
        { x: 44, y: 128, w: 18, h: 18 }, { x: 178, y: 128, w: 18, h: 18 },
        { x: 44, y: 248, w: 18, h: 18 }, { x: 178, y: 248, w: 18, h: 18 }
      ],
      item: { x: 120, y: 186, id: 'ironKey', type: 'ironKey' },
      enemies: [
        { kind: 'cultist', x: 86, y: 160 },
        { kind: 'acolyte', x: 156, y: 220 }
      ]
    });

    add(1, 2, {
      name: '灰の身廊・西',
      doors: { s: 'open', e: 'open', n: 'open' },
      pillars: [
        { x: 111, y: 120, w: 18, h: 18 },
        { x: 111, y: 248, w: 18, h: 18 }
      ],
      enemies: [
        { kind: 'cultist', x: 76, y: 188 },
        { kind: 'crawler', x: 164, y: 192 }
      ]
    });

    add(2, 2, {
      name: '大聖堂の中央身廊',
      carpet: 'v',
      doors: { s: 'open', w: 'open', n: 'short' },
      lore: {
        x: 120, y: 318, title: '血塗れの祈祷書',
        text: '「女神の束縛に耐えかね、我らは髪を二つに裂いた。\n　だが自由の果てに残ったのは、飢えと肉塊の双尾のみ。\n　……単尾の狂信者も、双尾の異端も、もはや救いはない。」'
      },
      pews: [
        { x: 36, y: 118, w: 46, h: 14 }, { x: 158, y: 118, w: 46, h: 14 },
        { x: 36, y: 184, w: 46, h: 14 }, { x: 158, y: 184, w: 46, h: 14 },
        { x: 36, y: 250, w: 46, h: 14 }, { x: 158, y: 250, w: 46, h: 14 }
      ],
      enemies: [
        { kind: 'cultist', x: 120, y: 148 },
        { kind: 'cultist', x: 120, y: 234 }
      ]
    });

    add(3, 2, {
      name: '東の回廊',
      carpet: 'v',
      doors: { s: 'open', e: 'open', n: 'open' },
      traps: [
        { side: 'w', pos: 130, interval: 2.4, offset: 0.2 },
        { side: 'w', pos: 256, interval: 2.4, offset: 1.4 }
      ],
      pillars: [
        { x: 52, y: 148, w: 18, h: 18 }, { x: 170, y: 148, w: 18, h: 18 },
        { x: 52, y: 236, w: 18, h: 18 }, { x: 170, y: 236, w: 18, h: 18 }
      ],
      enemies: [
        { kind: 'cultist', x: 120, y: 190 },
        { kind: 'crawler', x: 120, y: 124 }
      ]
    });

    add(4, 2, {
      name: '異端の聖歌隊席',
      doors: { s: 'open', w: 'open', n: 'open' },
      pews: [
        { x: 46, y: 116, w: 148, h: 14 },
        { x: 46, y: 256, w: 148, h: 14 }
      ],
      enemies: [
        { kind: 'acolyte', x: 86, y: 186 },
        { kind: 'acolyte', x: 154, y: 186 }
      ]
    });

    // ===== ROW 1 (Mid-Upper: Shrine 2, Shrine 3 Pre-Boss, Switch 2) =====
    add(0, 1, {
      name: '西翼・聖水盤の祠',
      carpet: 'v',
      doors: { s: 'open', e: 'open', n: 'open' },
      shrine: { x: 120, y: 176, id: 'shrine2', label: '西翼の祠' },
      pillars: [
        { x: 44, y: 100, w: 18, h: 18 }, { x: 178, y: 100, w: 18, h: 18 }
      ],
      enemies: []
    });

    add(1, 1, {
      name: '鐘楼への渡り廊下',
      carpet: 'h',
      doors: { w: 'open', s: 'open', e: 'open' },
      traps: [
        { side: 'n', pos: 120, interval: 2.2, offset: 0.6 }
      ],
      pillars: [
        { x: 74, y: 124, w: 18, h: 18 }, { x: 148, y: 124, w: 18, h: 18 },
        { x: 74, y: 244, w: 18, h: 18 }, { x: 148, y: 244, w: 18, h: 18 }
      ],
      enemies: [
        { kind: 'crawler', x: 120, y: 154 },
        { kind: 'cultist', x: 120, y: 232 }
      ]
    });

    add(2, 1, {
      name: '至聖所前・鐘楼の祠',
      carpet: 'cross',
      doors: { w: 'open', e: 'open', s: 'short', n: 'silver' },
      shrine: { x: 120, y: 162, id: 'shrine3', label: '鐘楼の祠' },
      sw: { x: 120, y: 320, id: 'shortcut', label: '中央身廊ショートカット' },
      lore: {
        x: 174, y: 186, title: '鐘守の遺言',
        text: '「北の至聖所へ入るな。扉は内より閉ざされ、祠の加護は届かぬ。\n　鐘が鳴り響くとき、波紋を恐れず踏み込んでかわすのだ。」'
      },
      pillars: [
        { x: 42, y: 88, w: 18, h: 18 }, { x: 180, y: 88, w: 18, h: 18 },
        { x: 42, y: 274, w: 18, h: 18 }, { x: 180, y: 274, w: 18, h: 18 }
      ],
      enemies: []
    });

    add(3, 1, {
      name: '東の鐘楼回廊',
      carpet: 'cross',
      doors: { w: 'open', s: 'open', e: 'open', n: 'switch' },
      pillars: [
        { x: 52, y: 112, w: 18, h: 18 }, { x: 170, y: 112, w: 18, h: 18 },
        { x: 52, y: 256, w: 18, h: 18 }, { x: 170, y: 256, w: 18, h: 18 }
      ],
      enemies: [
        { kind: 'cultist', x: 96, y: 188 },
        { kind: 'acolyte', x: 152, y: 188 }
      ]
    });

    add(4, 1, {
      name: '北東の祈祷室',
      doors: { s: 'open', w: 'open', n: 'open' },
      pillars: [
        { x: 64, y: 136, w: 18, h: 18 }, { x: 158, y: 136, w: 18, h: 18 }
      ],
      sw: { x: 176, y: 292, id: 'sw2', label: '共鳴スイッチ②' },
      traps: [
        { side: 'e', pos: 196, interval: 2.5, offset: 0.8 }
      ],
      enemies: [
        { kind: 'poisoner', x: 100, y: 196 },
        { kind: 'cultist', x: 140, y: 240 }
      ]
    });

    // ===== ROW 0 (North: Treasure Vault, Silver Key Chamber, BOSS SANCTUARY) =====
    add(0, 0, {
      name: '西の髪束祭壇',
      carpet: 'v',
      doors: { s: 'open', e: 'open' },
      pillars: [
        { x: 52, y: 110, w: 18, h: 18 }, { x: 170, y: 110, w: 18, h: 18 }
      ],
      item: { x: 120, y: 114, id: 'cache1', type: 'shards', amount: 60 },
      enemies: [
        { kind: 'acolyte', x: 86, y: 184 },
        { kind: 'acolyte', x: 154, y: 184 },
        { kind: 'cultist', x: 120, y: 248 }
      ]
    });

    add(1, 0, {
      name: '北西の廃鐘室',
      doors: { w: 'open' },
      pillars: [
        { x: 104, y: 164, w: 32, h: 32 } // fallen giant bell plinth
      ],
      item: { x: 176, y: 108, id: 'cache2', type: 'shards', amount: 40 },
      enemies: [
        { kind: 'cultist', x: 80, y: 122 },
        { kind: 'crawler', x: 150, y: 256 }
      ]
    });

    add(2, 0, {
      name: '大聖堂・至聖所',
      carpet: 'boss',
      isBossRoom: true,
      doors: { s: 'silver' },
      pillars: [
        { x: 40, y: 92, w: 18, h: 18 }, { x: 182, y: 92, w: 18, h: 18 },
        { x: 40, y: 266, w: 18, h: 18 }, { x: 182, y: 266, w: 18, h: 18 }
      ],
      enemies: [
        { kind: 'boss', x: 120, y: 116 }
      ]
    });

    add(3, 0, {
      name: '封鎖された銀の宝室',
      carpet: 'v',
      doors: { s: 'switch', e: 'open' },
      pillars: [
        { x: 50, y: 140, w: 18, h: 18 }, { x: 172, y: 140, w: 18, h: 18 }
      ],
      item: { x: 120, y: 108, id: 'silverKey', type: 'silverKey' },
      enemies: [
        { kind: 'acolyte', x: 120, y: 184 },
        { kind: 'cultist', x: 120, y: 248 }
      ]
    });

    add(4, 0, {
      name: '北東の廃塔',
      doors: { s: 'open', w: 'open' },
      pillars: [
        { x: 64, y: 156, w: 18, h: 18 }, { x: 158, y: 156, w: 18, h: 18 }
      ],
      item: { x: 120, y: 92, id: 'cache3', type: 'shards', amount: 35 },
      enemies: [
        { kind: 'crawler', x: 88, y: 228 },
        { kind: 'crawler', x: 152, y: 228 }
      ]
    });

    return rooms;
  }

  return { RW, RH, WALL, DOOR_W, DOOR_H, createRooms };
})();
