# Deployment

- **Frontend**: `main`-ə push → `.github/workflows/pages.yml` → build + secret scan → GitHub Pages. Ünvan: <https://aze1411-cpu.github.io/valeh-ai-academy/>. İlk dəfə sahib Settings → Pages → Source: **GitHub Actions** seçməlidir (bu sessiyadan Pages API-yə giriş yoxdur).
- **CI**: `.github/workflows/ci.yml` — typecheck, unit, DB testləri (müvəqqəti PostgreSQL), build, secret scan, Playwright e2e.
- **DB**: miqrasiyalar Supabase SQL Editor-da və ya MCP ilə; bax `SUPABASE_SETUP.md`.
- **Edge functions**: `supabase functions deploy bridge --no-verify-jwt` (JWT kodda yoxlanır), `agent-api --no-verify-jwt`, `github-webhook --no-verify-jwt` (və ya MCP `deploy_edge_function`). 2026-12-15: üçü də deploy olunub (ACTIVE).
- Sayt yalnız canlı URL real yoxlanandan sonra “işləyir” kimi təqdim olunur.
