# `@kalaga/community-sync`

Pipeline incremental ("Self-Updating DB") para ingestão de dados comunitários de GTA VI com custo zero em repouso:

1. **Preflight barato (`check`):** Executa `git ls-remote` nos repositórios Git (`rolux/gtadb.org`, `jeanropke/GTAVIMap`, `fbritoferreira/gta6`, `Ahmet-Dedeler/awesome-gta6-reverse-engineering`) e `HEAD`/`ETag` em `gta6help.com/map/data/{places,categories}.json`.
2. **Sparse Checkout:** Baixa apenas `map/data/6` e `maps/tiles/6` de `gtadb.org` quando houver diff real de SHA.
3. **Precedência & Anti-Quebra:** Respeita `editorial > official_dump > corroborated > community`, preserva `field_locks` e nunca executa `DELETE` em `catalog.entities` (apenas soft-deprecation ou `catalog.merge_entities`).
