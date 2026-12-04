# Kalaga — Log de Engenharia Reversa & Extração Seletiva RAGE 9 (Trilha 3)

- **Dump local alvo (somente-leitura via `GTA6_DUMP_DIR`):** `D:\Jogos\GTA6.Xbox.v1.0.2.1-CYBERLEEK`
- **Arquivos pesados estritamente ignorados (bypass):** `audio.rpf`, `movies.rpf`, `anim.rpf`, `shaders.rpf`, `navmeshes.rpf`, `ttdb_terrain*`, `ttdb_interiors*`, `ttdb_peds*`, `ttdb_props*`.

---

## 1. Ferramentas Avaliadas em `/tools/vendor/re/` (gitignored)

| Ferramenta | Runtime | Status no Windows | Uso no Kalaga |
|---|---|---|---|
| **Ahmet-Dedeler/awesome-gta6-reverse-engineering** | Radar / Docs | Clonado OK | Índice vivo de ferramentas e releases RAGE 9 |
| **HolyRoses/gta6-explorer (`gta6x`)** | Python 3.14 | Funcionou 100% (puro Python) | Extração streaming de dicionário JOAAT e containers PSIN (`LSCH`/`LENM`) |
| **Ahmet-Dedeler/Percy6Stars** / **rpatty-dev/PercyStar** | Rust 1.99 | Funcionou / Streaming | Extração de tabelas GXT2 PT-BR e EN |
| **lynxnathan/rage-tools-vi** | Python / Rust | Clonado OK | Referência de stream carving PSIN + hashes JOAAT |
| **ragetools/openrage** & **nineforge0/forge9** | .NET / Rust | Clonado OK | Contratos TOC RPF9 usando `game_scarlett_master.exe` |
| **holdmysocks/SixNG** | C# / .NET 9 | Clonado OK | Referência de stream carving RBF/ODRPz |
| **ttpf-viewer** & **bcpack-rs** | Rust | Funcionou (`ttdb_ui.ttpf`) | Extração seletiva de ícones UI leves (`<= 128px`) |

---

## 2. Artefatos Extraídos em `/tools/data/output/` (gitignored)

1. **`gxt_pt_br.json`** (62,7 MB) — **323.855** entradas extraídas de `data.rpf`, `common.rpf`, `pack/core_restofworld/core_restofworld.rpf` e `pack/story000/story000.rpf`.
2. **`gxt_en.json`** (61,4 MB) — **323.915** entradas equivalentes em Inglês (`en-US`).
3. **`joaat_dictionary.json`** (8,5 MB) — **38.894** hashes JOAAT 32-bit + **79.594** hashes 64-bit.
4. **`psin_data.json`** (132,8 MB) & **`psin_script.json`** (492 KB) — Schemas PSIN (`LSCH`/`LENM`) extraídos via `gta6x psin` em modo somente-leitura.
5. **`extracted_ui_icons/`** — **1.705** PNGs leves extraídos seletivamente de `data/ttdb/ui/ttdb_ui.ttpf` (`1.661` ícones `<= 128px` filtrados de `10.013`), `data/ttdb/ui/platform.ttpf` (`1`) e `pack/core_restofworld/data/ttdb/ui/ttdb_ui.ttpf` (`43`), com manifesto em `extracted_ui_icons/manifest.json`.

---

## 3. Enriquecimento no Supabase (`npm run dump:enrich`)

- **Pares EN ↔ PT-BR carregados do GXT:** **199.773** rótulos limpos indexados por `hash_u32`.
- **Entidades ativas varridas em `catalog.entities`:** **19.865**.
- **Entidades enriquecidas com `confidence = 'official_dump'`:** **5.110** (atualização não-destrutiva de `name_pt_br`, `rage_hash_32`, `rage_hash_64` e `attributes.gxt_key_name`, respeitando `field_locks` e registros `editorial`, sem quebrar nenhum UUID).
- **Snapshots offline atualizados:** `v2026-12-04T04-33-06` publicado no bucket `catalog-snapshots` e em `web/public/snapshots/`.
