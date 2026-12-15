# Arxitektura

```
GitHub Pages (public repo: yalnız frontend)          Supabase Free (rzuyhszgeipizwnbsfrf, eu-central-1)
  React 19 + Vite 8 + Tailwind 4 SPA  ──HTTPS──▶  Auth (email+şifrə, owner allowlist trigger)
  HashRouter, publishable key (RLS)                Postgres 17: 34 cədvəl, RLS FORCE, SECURITY DEFINER RPC
                                                   Realtime (messages, agent_tasks, compact_runs, …)
                                                   Storage: private "attachments" (10 MB, mime allowlist)
                                                   Edge Functions: bridge (JWT), agent-api (capability), github-webhook (HMAC)
                     │                                         │
                     ▼                                         ▼
     Claude Code scheduled task (API trigger)      private repo valeh-ai-academy-private ← ChatGPT Work event task
```

Modullar:
| Qat | Yer |
|---|---|
| Frontend | `src/` (pages, components, lib, state, data) |
| DB sxemi + biznes məntiqi | `supabase/migrations/2026121500000{1..7}_*.sql` |
| Agent bridge | `supabase/functions/{bridge,agent-api,github-webhook}`, `_shared/protocol.ts` |
| Memory / Compact | `memory_*`, `compact_runs`, `build_agent_context`, `compact_day` |
| Testlər | `tests/unit`, `tests/e2e`, `supabase/tests`, `scripts/secret-scan.mjs` |

Əsas qərarlar:
- Privileged iş yalnız serverdə (SECURITY DEFINER funksiyaları `set search_path`, edge functions service role ilə). Brauzerdə yalnız publishable key.
- Növbə cədvəllərinə (agent_tasks, agent_responses, task_events) brauzer birbaşa yaza bilməz — yalnız RPC.
- Kataloq (kurslar) `owner_id IS NULL` — hamı oxuyur, yalnız miqrasiya yazır; şəxsi kurslar `owner_id = auth.uid()`.
- HashRouter: GitHub Pages-də 404 problemi olmadan dərin linklər.
