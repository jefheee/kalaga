# Kalaga — Fontes de Dados, Licenças e Atribuições

Todas as fontes comunitárias externas consumidas pelo `community-sync` são registradas com sua respectiva licença e rastreadas em `catalog.entity_external_refs.license_tag` e `catalog.sync_runs`.

| Fonte | URL / Repositório | Escopo | Licença | Estratégia de Sync |
|---|---|---|---|---|
| **rolux/gtadb.org** | https://github.com/rolux/gtadb.org | `map/data/6`, `maps/tiles/6`, contrapartes WGS84 | CC BY 4.0 (atribuição obrigatória) | `git ls-remote` + `git sparse-checkout` |
| **jeanropke/GTAVIMap** | https://github.com/jeanropke/GTAVIMap | JSONs estáticos (480 cartas, 108 WAINK, 1.197 exploração, fauna) | Atribuição comunitária | `git ls-remote` + sparse read |
| **gta6help.com** | https://gta6help.com/map/data/ | `places.json` e `categories.json` (validação cruzada) | Validação cruzada comunitária | HTTP `HEAD` com `ETag` / `If-None-Match` |
| **fbritoferreira/gta6** | https://github.com/fbritoferreira/gta6 | Open GTA 6 Map (pins comunitários) | CC BY 4.0 (atribuição obrigatória) | `git ls-remote` + diff incremental |
| **awesome-gta6-re** | https://github.com/Ahmet-Dedeler/awesome-gta6-reverse-engineering | Radar de ferramentas/parsers RAGE 9 | Radar passivo | `git ls-remote` |
| **Dump Local Xbox Scarlett** | `GTA6_DUMP_DIR` (`D:\Jogos\GTA6.Xbox.v1.0.2.1-CYBERLEEK`) | Uso estritamente local (`tool-only`), metadados GXT2/PSO/ODRPz | Somente uso local (NUNCA versionar) | Streaming via `dump-extractor` |
