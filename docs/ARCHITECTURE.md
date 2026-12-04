# Kalaga — Arquitetura Técnica (Docs-as-Code)

## 1. Visão Geral do Sistema
O **Kalaga** é uma Enciclopédia Viva e Tracker 100% Mobile-First para *Grand Theft Auto VI* (PS5 / Xbox Series X|S) em formato PWA offline-ready, construído sobre um monorepo **npm workspaces** que separa rigidamente:

- `/web`: PWA público (Next.js App Router, TypeScript strict, Tailwind CSS, MapLibre GL JS, Dexie.js, Serwist) — **zero** código ou binário da dump é empacotado no deploy da Vercel.
- `/tools/vision-ui-mapper`: CLI local com Gemini Vision API (`@google/genai`, modelo padrão `gemini-3.8-flash` substituindo o legado `gemini-2.5-flash`) para auditar, classificar e renomear capturas do PS5/Xbox.
- `/tools/dump-extractor`: Contratos e inspeção streaming somente-leitura da dump local `GTA6.Xbox.v1.0.2.1-CYBERLEEK` via `GTA6_DUMP_DIR` (sem jamais copiar/mover arquivos para dentro do repositório).
- `/tools/community-sync`: Pipeline incremental custo-zero (`git ls-remote` + `ETag`) para GitHub Actions.
- `/supabase`: Migrations SQL idempotentes (`catalog` + `tracker`), RLS com InitPlan e seed de Leonida.

---

## 2. Sistema de Coordenadas de Leonida
Grade cartesiana plana de **`32768 x 32768` metros** com origem `(0, 0)` no centro:
- Eixo X cresce para Leste (`[-16384, +16384]`; área jogável `[-10400, 3200]`).
- Eixo Y cresce para Norte (`[-16384, +16384]`; área jogável `[-8200, 10400]`).
- Pirâmide de tiles `256 x 256 px` para zoom `z ∈ [0..6]`:
  ```text
  metersPerPixel(z) = 32768 / (4 * 2^z * 256)
  ```
  Em `z = 5`, `metersPerPixel(5) = 1.0 m/px` (total `32768 x 32768 px` em `128 x 128` tiles). Implementado em [`web/src/lib/coords.ts`](../web/src/lib/coords.ts).

---

## 3. Banco de Dados & Proteção Anti-Quebra de IDs
- **Isolamento de Schemas:**
  - `catalog`: público read-only (`anon`, `authenticated`), escrita exclusiva `service_role`.
  - `tracker`: privado por usuário autenticado (`REVOKE ALL ON SCHEMA tracker FROM anon`), RLS com `(SELECT auth.uid()) = user_id` (InitPlan) e validação cruzada de `playthrough_id`.
- **Anti-Quebra:**
  - Toda entidade tem `id UUID` imutável e `canonical_key`.
  - Chaves externas de fontes comunitárias/dump ficam na tabela crosswalk `catalog.entity_external_refs(source_name, external_key) -> entity_id`.
  - `tracker.user_progress.entity_id` usa `ON DELETE RESTRICT` — entidades nunca são apagadas, apenas soft-deprecadas (`is_active = false`) ou fundidas via `catalog.merge_entities(p_source_id, p_target_id)`.

---

## 4. Precedência de Fontes e `field_locks`
Ordem estrita de autoridade para atualizações automáticas:
1. `editorial` (revisão manual curada)
2. `official_dump` (extraído da dump local RAGE 9 / GXT2)
3. `corroborated` (confirmado por 2+ fontes)
4. `community` (fontes abertas)

Qualquer campo listado em `catalog.entities.field_locks` fica imune a sobrescritas do `community-sync`.

---

## 5. Camada de Assets Desacoplada
Todo item referencia um `icon_key` abstrato. A flag `NEXT_PUBLIC_ASSET_MODE` (`vector_svg` ou `private_dump`) alterna a resolução em [`web/src/lib/assets.ts`](../web/src/lib/assets.ts) sem refatoração de UI.

---

## 6. Por que NÃO colocar o projeto dentro da pasta da dump do GTA
Manter o repositório em `c:\Projetos\kalaga` e ler `D:\Jogos\GTA6.Xbox.v1.0.2.1-CYBERLEEK` apenas via `GTA6_DUMP_DIR` (somente-leitura) é a arquitetura recomendada pelos seguintes motivos:
1. **Tamanho e desempenho de Git/IDE/Build:** A pasta da dump ultrapassa dezenas/centenas de GB (`levels.rpf` tem ~76 GB, `audio.rpf` ~28 GB). Indexadores de IDE, `git status`, bundlers Next.js/Turbopack e watchers ficariam lentos ou travariam varrendo a árvore da dump.
2. **Segurança e higiene de deploy:** Risco zero de vazar binários proprietários para commits Git, Vercel build context ou backups em nuvem.
3. **Portabilidade e CI:** O monorepo funciona normalmente no GitHub Actions, Vercel e em qualquer máquina sem depender da dump local estar na mesma pasta; basta apontar `GTA6_DUMP_DIR` no `.env` local.
