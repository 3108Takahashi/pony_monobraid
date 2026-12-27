// Cloudflare Worker: Firebase Google Auth JWT Verification + Cloudflare D1 Save API + Static Assets

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let cachedJwks = null;
let cachedJwksExpiry = 0;
let lastJwksRefresh = 0;

// In-memory per-IP sliding window rate limiter for /api/redeem (prevents brute-force guessing)
const redeemAttempts = new Map();
function isRedeemRateLimited(ip) {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxAttempts = 10;
  const key = ip || 'unknown';
  const list = (redeemAttempts.get(key) || []).filter(ts => now - ts < windowMs);
  if (list.length >= maxAttempts) {
    redeemAttempts.set(key, list);
    return true;
  }
  list.push(now);
  redeemAttempts.set(key, list);
  if (redeemAttempts.size > 500) {
    for (const [k, v] of redeemAttempts) {
      if (!v.length || now - v[v.length - 1] >= windowMs) redeemAttempts.delete(k);
    }
  }
  return false;
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

function base64UrlToUint8Array(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function getFirebasePublicKey(kid) {
  const now = Date.now();
  const fetchJwks = async () => {
    const res = await fetch(JWKS_URL);
    if (!res.ok) throw new Error('Failed to fetch Firebase JWKS');
    const data = await res.json();
    cachedJwks = data.keys || [];
    const cc = res.headers.get('Cache-Control') || '';
    const m = cc.match(/max-age=(\d+)/i);
    const ttlSec = m ? Math.max(60, Math.min(3600, Number(m[1]))) : 3600;
    cachedJwksExpiry = Date.now() + ttlSec * 1000;
    lastJwksRefresh = Date.now();
  };
  if (!cachedJwks || now >= cachedJwksExpiry) {
    await fetchJwks();
  }
  let jwk = cachedJwks.find(k => k.kid === kid);
  // Handle Google JWKS key rotation without waiting for cache expiry (60s cooldown)
  if (!jwk && Date.now() - lastJwksRefresh > 60 * 1000) {
    await fetchJwks();
    jwk = cachedJwks.find(k => k.kid === kid);
  }
  if (!jwk) throw new Error('Unknown JWT key id');
  return crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );
}

async function verifyFirebaseToken(token, projectId) {
  if (!projectId || projectId === 'REPLACE_WITH_FIREBASE_PROJECT_ID') {
    throw new Error('FIREBASE_PROJECT_ID is not configured on Worker');
  }
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed JWT');
  const [headerB64, payloadB64, sigB64] = parts;

  const header = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(headerB64)));
  const payload = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(payloadB64)));
  if (!header || typeof header !== 'object' || !payload || typeof payload !== 'object') {
    throw new Error('Malformed JWT payload');
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) throw new Error('Unsupported JWT alg');
  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) throw new Error('Token expired');
  if (!payload.iat || payload.iat > nowSec + 300) throw new Error('Invalid iat');
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300) throw new Error('Invalid auth_time');
  if (payload.aud !== projectId) throw new Error('Invalid aud');
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) throw new Error('Invalid iss');
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) throw new Error('Invalid sub');

  const pubKey = await getFirebasePublicKey(header.kid);
  const data = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const sig = base64UrlToUint8Array(sigB64);
  const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pubKey, sig, data);
  if (!valid) throw new Error('Invalid JWT signature');

  return {
    uid: payload.sub,
    email: payload.email || null,
    name: payload.name || null
  };
}

async function authenticate(request, env) {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;
  return verifyFirebaseToken(token, env.FIREBASE_PROJECT_ID);
}

function computePonyEvoBonus(level) {
  if (!level || level < 1) return null;
  if (level >= 20) return { tier: 4, label: '単尾の聖女（Lv.20+）', shards: 100, maxHp: 15, maxSt: 8, atk: 2 };
  if (level >= 10) return { tier: 3, label: '高位の育成者（Lv.10+）', shards: 60, maxHp: 10, maxSt: 5, atk: 0 };
  if (level >= 5)  return { tier: 2, label: '熟練の育成者（Lv.5+）', shards: 35, maxHp: 5, maxSt: 0, atk: 0 };
  return { tier: 1, label: '初心の育成者（Lv.1+）', shards: 15, maxHp: 0, maxSt: 0, atk: 0 };
}

async function fetchPonyEvoProgress(env, uid) {
  if (!env.PONY_EVO_DB) return { found: false, reason: 'not_bound' };
  try {
    const row = await env.PONY_EVO_DB.prepare(
      'SELECT level, current_stage, evolution_type, exp FROM ponytails WHERE user_id = ?'
    ).bind(uid).first();
    if (!row) return { found: false };
    const level = Number(row.level || 1);
    return {
      found: true,
      level,
      stage: Number(row.current_stage || 1),
      evolutionType: row.evolution_type || 'basic_pony',
      exp: Number(row.exp || 0),
      bonus: computePonyEvoBonus(level)
    };
  } catch (err) {
    console.warn('PONY_EVO_DB query failed:', err);
    return { found: false, reason: 'query_error' };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Health check
    if (url.pathname === '/api/health') {
      if (request.method !== 'GET') return jsonResponse({ error: 'Method not allowed' }, 405);
      return jsonResponse({ ok: true });
    }

    // Thank-You Code Redemption API (rate-limited, server-side verified)
    if (url.pathname === '/api/redeem') {
      if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);
      const clientIp = request.headers.get('CF-Connecting-IP') || '';
      if (isRedeemRateLimited(clientIp)) {
        return jsonResponse({ ok: false, error: '試行回数が多すぎます。1分ほど待ってから再試行してください' }, 429);
      }
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ ok: false, error: '不正なリクエストです' }, 400);
      }
      const code = String(body?.code || '').trim().toUpperCase();
      if (!code || code.length > 64) return jsonResponse({ ok: false, error: 'コードを入力してください' }, 400);

      const cTier1 = (env.CODE_TIER1 || 'MB-7K4M9X').trim().toUpperCase();
      const cTier2 = (env.CODE_TIER2 || 'MB-R8W3Q6').trim().toUpperCase();

      if (code === cTier2) {
        return jsonResponse({
          ok: true,
          unlocked: ['silver', 'crimson', 'blonde_pony', 'twintail'],
          hideIntroAd: true,
          label: '【金髪ポニテ（黒衣）】【金髪双尾の背教者】＋服装2種＆広告非表示を解放しました！'
        });
      }
      if (code === cTier1) {
        return jsonResponse({
          ok: true,
          unlocked: ['silver', 'crimson'],
          hideIntroAd: false,
          label: '服装変更2種（【白銀の聖女】【深紅の審問官】）を解放しました！'
        });
      }
      return jsonResponse({ ok: false, error: 'お礼コードが見つかりませんでした' }, 400);
    }

    // Standalone Ponytail Evo progress check
    if (url.pathname === '/api/pony-evo') {
      if (request.method !== 'GET') return jsonResponse({ error: 'Method not allowed' }, 405);
      let user;
      try {
        user = await authenticate(request, env);
      } catch (err) {
        console.warn('Auth error on /api/pony-evo:', err.message);
        return jsonResponse({ error: 'Unauthorized' }, 401);
      }
      if (!user) return jsonResponse({ error: 'Unauthorized' }, 401);
      const ponyEvo = await fetchPonyEvoProgress(env, user.uid);
      return jsonResponse({ ponyEvo });
    }

    // Cloud Save API (Cloudflare D1 + Firebase Auth)
    if (url.pathname === '/api/save') {
      if (!env.DB) {
        return jsonResponse({ error: 'Service unavailable' }, 503);
      }

      let user;
      try {
        user = await authenticate(request, env);
      } catch (err) {
        console.warn('Auth error on /api/save:', err.message);
        return jsonResponse({ error: 'Unauthorized' }, 401);
      }
      if (!user) {
        return jsonResponse({ error: 'Unauthorized' }, 401);
      }

      if (request.method === 'GET') {
        try {
          const [row, ponyEvo] = await Promise.all([
            env.DB.prepare('SELECT save_json, updated_at FROM player_saves WHERE user_id = ?').bind(user.uid).first(),
            fetchPonyEvoProgress(env, user.uid)
          ]);
          if (!row) return jsonResponse({ save: null, ponyEvo });
          let parsedSave = null;
          try {
            parsedSave = JSON.parse(row.save_json);
          } catch (parseErr) {
            console.error('Corrupted save_json for user:', user.uid, parseErr.message);
            return jsonResponse({ save: null, ponyEvo });
          }
          return jsonResponse({ save: parsedSave, updatedAt: row.updated_at, ponyEvo });
        } catch (err) {
          console.error('GET /api/save D1 error:', err.message);
          return jsonResponse({ error: 'Failed to load save' }, 500);
        }
      }

      if (request.method === 'POST') {
        const contentLen = Number(request.headers.get('Content-Length') || 0);
        if (contentLen > 65536) {
          return jsonResponse({ error: 'Save payload too large' }, 413);
        }
        let body;
        try {
          body = await request.json();
        } catch {
          return jsonResponse({ error: 'Invalid JSON body' }, 400);
        }
        const save = body && body.save;
        if (!save || typeof save !== 'object' || Array.isArray(save)) {
          return jsonResponse({ error: 'Missing save object' }, 400);
        }
        const saveStr = JSON.stringify(save);
        if (new TextEncoder().encode(saveStr).byteLength > 32768) {
          return jsonResponse({ error: 'Save payload too large' }, 413);
        }
        const rawLevel = Number(save.player?.level);
        const level = Number.isFinite(rawLevel) && rawLevel >= 1 ? Math.min(999, Math.floor(rawLevel)) : 1;
        const bossDefeated = save.world?.bossDefeated ? 1 : 0;

        try {
          await env.DB.prepare(`
            INSERT INTO player_saves (user_id, email, display_name, save_json, level, boss_defeated, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
            ON CONFLICT(user_id) DO UPDATE SET
              email = excluded.email,
              display_name = excluded.display_name,
              save_json = excluded.save_json,
              level = excluded.level,
              boss_defeated = excluded.boss_defeated,
              updated_at = datetime('now')
          `).bind(user.uid, user.email, user.name, saveStr, level, bossDefeated).run();
          return jsonResponse({ ok: true });
        } catch (err) {
          console.error('POST /api/save D1 error:', err.message);
          return jsonResponse({ error: 'Failed to save data' }, 500);
        }
      }

      if (request.method === 'DELETE') {
        try {
          await env.DB.prepare('DELETE FROM player_saves WHERE user_id = ?').bind(user.uid).run();
          return jsonResponse({ ok: true });
        } catch (err) {
          console.error('DELETE /api/save D1 error:', err.message);
          return jsonResponse({ error: 'Failed to delete save' }, 500);
        }
      }

      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    // Never fall through unknown /api/* paths to static assets
    if (url.pathname.startsWith('/api/')) {
      return jsonResponse({ error: 'Not Found' }, 404);
    }

    // Serve static game assets from ./public
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not Found', { status: 404 });
  }
};
