# `@kalaga/vision-ui-mapper`

Ferramenta CLI local para auditar, classificar, renomear e estruturar capturas de tela do GTA VI (PS5 / Xbox Series X|S) usando a Gemini Vision API (`@google/genai` Interactions API).

> **Nota de modelo:** O modelo legado `gemini-2.5-flash` foi substituído pelo padrão atual `gemini-3.8-flash` (com fallback automático para `gemini-3.5-flash-lite` e `gemini-3.1-flash-lite`). Você pode sobrescrever via `GEMINI_MODEL` no `.env`.

## Configuração

1. Copie `.env.example` para `.env` dentro de `tools/vision-ui-mapper/`:
   ```env
   GEMINI_API_KEY_1=...
   GEMINI_API_KEY_2=...
   GEMINI_API_KEY_3=...
   GEMINI_MODEL=gemini-3.8-flash
   ```
2. Coloque as fotos/capturas em `tools/data/raw_captures/` (suporta `.jpg`, `.jpeg`, `.png`, `.webp`, `.heic`).

## Uso

```bash
# Exibir opções
npm run vision:help

# Simular plano de renomeação sem copiar/mover arquivos (recomendado para teste)
npm run vision:run -- --dry-run --limit 5

# Copiar e organizar preservando raw_captures/ intacto + cache SHA-256 incremental
npm run vision:run -- --copy --resume --concurrency 3

# Mover em vez de copiar
npm run vision:run -- --move --resume
```

## Saídas geradas

- `tools/data/organized_captures/<screen_family>/<NN>_<screen_family>__<slug>.<ext>`
- `tools/data/output/game_ui_structure.json`
- `tools/data/output/audit_report.md`
- `tools/data/output/.vision-cache.json` (cache SHA-256 para `--resume`)
