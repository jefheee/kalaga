# Kalaga Web App — Planned Routes (Phase 2+)

No frontend screens, React components, or route handlers are generated in Phase 1.
The routes below will be built in Phase 2 atop the `src/lib/*` and `src/types/*` foundation:

- `/` — Entry redirect / hub shell (`JASON E LUCIA | MAPA | REGISTRO | PROGRESSO`)
- `/mapa` — GPU-accelerated MapLibre GL JS Leonida map (`32768x32768m` grid) with story/optional/protagonist vertical filters
- `/progresso` — 12 official Progress cards (`1. Estatísticas` .. `12. Resumo da História`) + 35-bucket 100% tracker
- `/jason-lucia` — Protagonist biometrics, Fitness App state, criminal profile, and 15 save slots
- `/enciclopedia` — Searchable living encyclopedia with spoiler chapter curtain
- `/api/vision-sync` — Authenticated OCR screenshot import endpoint (rate-limited + Zod guarded)
- `/api/revalidate` — On-demand ISR invalidation triggered by community-sync releases
