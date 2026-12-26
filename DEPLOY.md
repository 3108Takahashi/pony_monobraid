# Stage 1 体験版 — Cloudflare + D1 + ポニテえヴぉ連動 公開手順

このプロジェクト（`monobraid-stage1-demo`）は、**ポニテ・エボリューション（`pony-evo`）と同じ Firebase（`ponytailevo`）** と **同じ Cloudflare D1（`ponytail-db` を読み取り専用バインド）** を設定済みです。

## 設定済み項目
- **Firebase Googleログイン**: `public/firebase-config.js` / `wrangler.jsonc` に `ponytailevo` を設定済み
- **ポニテえヴぉ連動（読み取り専用）**: `wrangler.jsonc` の `PONY_EVO_DB` に `ponytail-db`（`affd4d13-a864-4bc9-a444-9c5d0181129d`）をバインド済み。ログインユーザーの `ponytails.level` に応じて以下を自動付与します（既存の `pony-evo` DB には一切書き込みません）：
  - **Lv.1〜4**: 髪束 +15
  - **Lv.5〜9**: 髪束 +35 / HP +5
  - **Lv.10〜19**: 髪束 +60 / HP +10 / ST +5
  - **Lv.20以上**: 髪束 +100 / HP +15 / ST +8 / 髪力 +2

---

## 公開までの手順（残り2ステップだけ！）

### 1. 本作専用の D1 データベースを作成＆マイグレーション
```powershell
cd C:\Users\admin\.gemini\antigravity\scratch\monobraid-stage1-demo
npx wrangler login
npm run db:create
```
出力された `database_id` を `wrangler.jsonc` の `monobraid-stage1-db` 側の `REPLACE_WITH_D1_DATABASE_ID` に貼り付けてから：
```powershell
npm run db:migrate:remote
```

### 2. Cloudflare へ公開＆承認済みドメイン追加
```powershell
npm run deploy
```
1. 公開URL（例：`monobraid-stage1-demo.<subdomain>.workers.dev`）が発行されます
2. **Firebase コンソール（`ponytailevo`）→ Authentication → 設定 → 承認済みドメイン** にその公開ドメインを追加すれば Google ログイン＋ポニテえヴぉ連動が即座に動作します！
