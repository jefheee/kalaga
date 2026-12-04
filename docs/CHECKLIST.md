# Kalaga — Roadmap & Checklist (Docs-as-Code)

## Fase 1 — Fundação Arquitetural ✅ Concluída
- [x] Monorepo npm workspaces (`/web`, `/tools/vision-ui-mapper`, `/tools/dump-extractor`, `/tools/community-sync`, `/supabase`, `/docs`)
- [x] Higiene de repositório (`.gitignore` protegendo `.env*`, `tools/vendor/**`, `web/public/tiles/**`, binários `.rpf`/`.ttpf`/`.exe`, `raw_captures/`, `organized_captures/`, `output/`)
- [x] Projeto Supabase dedicado criado na **Conta 4 (`JF 4`)**: `kalaga` (`dkogtpmzfpaqrdhtxfqi`, `sa-east-1`), PostgREST configurado para `public, catalog, tracker`
- [x] Migrations SQL idempotentes (`0001`..`0005`) com alinhamento PT-BR PS5, isolamento `catalog`/`tracker`, RLS InitPlan `(SELECT auth.uid())`, trigger `handle_new_user()`, `catalog.merge_entities()`, e view `tracker.v_completion_100_summary`
- [x] Seed inicial (`001_leonida_core_seed.sql`): 5 condados, 6 macro-regiões, 4 abas do Hub + Ajuda, 12 cartões de `PROGRESSO`, 35 categorias de 100%, 9 facções de gangues
- [x] Fundação `/web`: `src/types/database.ts`, `src/lib/supabase/*`, `src/lib/coords.ts` + testes unitários, `src/lib/assets.ts` (`NEXT_PUBLIC_ASSET_MODE`), `src/lib/dexie/db.ts` (limite de 10 marcações para visitante), `next.config.ts` (CSP/HSTS/headers de segurança)
- [x] Ferramenta `/tools/vision-ui-mapper` (`@google/genai` pool rotativo `gemini-3.8-flash` + fallback `gemini-3.5-flash-lite`/`gemini-3.1-flash-lite`, `sharp`, `zod`, `p-limit`, `--dry-run`/`--copy`/`--move`/`--resume`)
- [x] Auditoria e classificação das **127/127 capturas do PS5** (`other_unknown=0`, `progress_stats_jason=5`, `help_manual=21`, `game_ui_structure.json` + `audit_report.md`)

---

## Fase 2 — Dados Reais, Tiles & Extração Seletiva RAGE 9 ✅ Concluída
- [x] **Trilha 1 (Higiene & `.env`):** Pasta conflitante `.env/` removida após extração segura das 3 chaves Gemini; `.env`, `web/.env.local` e `tools/*/.env` sincronizados e ignorados pelo Git (`REVALIDATE_SECRET` 32 bytes hex)
- [x] **Trilha 2 (`community-sync` & Storage):** Repositórios comunitários clonados em `tools/vendor/community/`; `7.840` raster tiles `day` (`z0..z5`, 24,97 MB) em `web/public/tiles/day/` e `2.011` tiles (`z0..z4`) no bucket público `map-tiles`
- [x] **Trilha 3 (Dump RAGE 9 Seletiva):** Streaming RAGE 9 em `D:\Jogos\GTA6.Xbox.v1.0.2.1-CYBERLEEK` gerando `gxt_en.json` (323.915 strings), `gxt_pt_br.json` (323.855 strings), `joaat_dictionary.json` (38.894 hashes 32-bit + 79.594 64-bit), `psin_data.json`, `psin_script.json` e `1.705` ícones UI em `extracted_ui_icons/` ([DUMP_EXTRACTION_LOG.md](file:///c:/Projetos/kalaga/docs/DUMP_EXTRACTION_LOG.md))
- [x] **Contagens Reais Verificadas no Supabase (`dkogtpmzfpaqrdhtxfqi`):**
  - `catalog.ui_sections`: **62**
  - `catalog.categories`: **248** (**35** marcadas como `counts_for_100`)
  - `catalog.entities`: **19.865** (**5.114** `official_dump`, **1.496** `corroborated`, **13.255** `community`)
  - `catalog.map_pins`: **19.836**
  - `catalog.entity_external_refs`: **18.945**
  - `catalog.snapshot_releases`: **3** (`v2026-12-04T04-34-01` ativo em `web/public/snapshots/`)
  - **Security Advisors (`supabase_c4/get_advisors`):** **0 lints**

---

## Fase 3 — PWA Mobile-First (`/web`) & Motores Zero-Atrito ✅ Concluída
- [x] **UI PWA Next.js 15 App Router + Tailwind CSS v4 + `@tailwindcss/postcss`:** Hub principal (`/`), `/mapa` (MapLibre GL JS em WebGL na grade `32768x32768m`, toggle `Mapa Completo` vs `Meu Progresso`, Cortina Anti-Spoiler por capítulo, 8 grupos de camadas, drawer mobile), `/progresso` + `/progresso/[slug]` (12 cartões oficiais PS5 + `/enciclopedia`), `/jason-lucia` (Biometria, Relacionamento 1–4, BuckMe `$2M`, 8 Impulsos), e `/registro` + `/registro/importar-save` (15 slots manuais PS5, log de auditoria + Rollback)
- [x] **Sincronização Inteligente:** `/api/vision-sync` (OCR com Gemini Pool + Diff Review + Web Share `/sync/share`), `/api/natural-sync` (voz Web Speech API + texto PT-BR), `/api/revalidate` e `/api/tiles/[z]/[x]/[y]`
- [x] **Validação Completa:**
  - `npm run typecheck` nos 4 workspaces (`@kalaga/web`, `@kalaga/vision-ui-mapper`, `@kalaga/dump-extractor`, `@kalaga/community-sync`): **0 erros**
  - `npm run build --workspace=web`: **0 erros** (15 páginas estáticas/dinâmicas + Middleware)
  - Teste real `POST /api/vision-sync` com captura do PS5: **HTTP 200** (`gemini-3.8-flash`, `stats_jason`, `confidence: 0.98`, `10` métricas)
  - Verificação no navegador em desktop (`1440x900`) e mobile (`390x844`) em `/`, `/mapa`, `/progresso`, `/jason-lucia`, `/registro`: **0 erros de console**, **0 avisos de hydration**, tiles MapLibre carregando (`19.836` pinos), IndexedDB hidratando `19.865` entidades offline

---

## Como Testar Localmente
1. Certifique-se de ter `.env` na raiz e `web/.env.local` preenchidos (use `.env.example` como referência caso esteja em máquina limpa).
2. Instale dependências e valide tipos/build:
   ```powershell
   npm run typecheck
   npm run build --workspace=web
   ```
3. Inicie o servidor de desenvolvimento ou produção:
   ```powershell
   npm run dev --workspace=web
   # ou: npm run start --workspace=web
   ```
4. Acesse `http://localhost:3000` (ou a porta livre exibida no terminal). Para testar `POST /api/vision-sync` localmente sem login de navegador, envie o header `x-kalaga-dev-secret` com o valor de `REVALIDATE_SECRET` em `NODE_ENV=development`.

## Deploy na Vercel (Hobby / Zero-Cost)
1. Conecte o repositório na Vercel com **Root Directory** = `web` (Build Command `npm run build`, Output `.next`).
2. Configure em **Environment Variables** (`web`):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (ou `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`, `GEMINI_API_KEY_1..3`, `GEMINI_API_KEYS`, `GEMINI_MODEL=gemini-3.8-flash`
   - `NEXT_PUBLIC_ASSET_MODE=vector_svg` (ou `private_dump` após sincronizar os ícones em hosting privado/CDN)
   - `REVALIDATE_SECRET`
3. Nota sobre tiles: os `7.840` tiles (`z0..z5`, 24,97 MB) estão excluídos do Git via `.gitignore` (`web/public/tiles/**`); em produção, a rota `/api/tiles/[z]/[x]/[y]` serve diretamente com fallback para o bucket público `map-tiles` do Supabase Storage.

---

## Variáveis de Ambiente Necessárias (`.env` locais, nunca versionadas)

### `web/.env.local`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY`, `GEMINI_API_KEY_1..3`, `GEMINI_API_KEYS`, `GEMINI_MODEL`
- `NEXT_PUBLIC_ASSET_MODE=vector_svg` (ou `private_dump`)
- `REVALIDATE_SECRET`

### `tools/vision-ui-mapper/.env`
- `GEMINI_API_KEY` / `GEMINI_API_KEY_1..3` / `GEMINI_API_KEYS`
- `GEMINI_MODEL=gemini-3.8-flash`

### `tools/dump-extractor/.env`
- `GTA6_DUMP_DIR=D:\Jogos\GTA6.Xbox.v1.0.2.1-CYBERLEEK`
