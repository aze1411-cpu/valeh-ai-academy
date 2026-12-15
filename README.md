# Valeh AI Academy

- [Müstəqil audit](docs/INDEPENDENT_AUDIT.md) · [Sahibin təsdiqləri](docs/OWNER_FINAL_ACTIONS.md)
- Bu budaqda GPT Work və Claude üçün canlı round-trip təsdiqlənməyib. Yeni frontend üçün əvvəlcə 9–15 miqrasiyaları və uyğun Edge Functions tələb olunur.
Şəxsi, AI əsaslı təhsil və idarəetmə platforması — Applied AI / AI Automation Engineer yolu üçün 6 aylıq plan, CS50P və digər pulsuz kurslar, EN–AZ texniki sözlük, flashcards, imtahanlar, ChatGPT Work + Claude agentləri və ortaq yaddaş. **Əlavə xərc: 0 AZN.**

- Sayt: <https://aze1411-cpu.github.io/valeh-ai-academy/> (owner-only, giriş tələb olunur)
- Sahib üçün bir dəfəlik addımlar: [docs/OWNER_SETUP.md](docs/OWNER_SETUP.md)
- Vəziyyət və növbəti addımlar: [docs/RESUME_CHECKPOINT.md](docs/RESUME_CHECKPOINT.md) · Testlər: [docs/TEST_REPORT.md](docs/TEST_REPORT.md)

## Stack
React 19 · TypeScript · Vite 8 · Tailwind 4 · Lucide · Supabase (Postgres, Auth, Realtime, Storage, Edge Functions) · GitHub Pages + Actions · Claude Code scheduled tasks · ChatGPT Work event-triggered tasks.

## Bölmələr
Ana panel · AI Chat · Kurslar · Təhsil planı · Gündəlik dərslər · Konspektlər · Praktiki tapşırıqlar · EN–AZ sözlük · Flashcards · İmtahanlar · Layihələr · Sertifikatlar · AI agentləri · Ortaq yaddaş · Statistika · Arxiv · Ayarlar.

Əmrlər (chat və ya Ctrl+K): **BAŞLA, SAXLA, DAVAM, YOXLA, GÜNÜ BİTİR, COMPACT NOW, BACKUP, YENİ SESSİYA**.

## İnkişaf
```bash
npm ci
npm run dev            # http://localhost:5173/valeh-ai-academy/
npm test               # unit
npm run test:edge       # Deno 2, HTTP test doubles
npm run test:db        # SQL testləri (lokal PostgreSQL)
npm run build && npx playwright test   # e2e (mock backend)
npm run scan:secrets
```

## Sənədlər
[ARCHITECTURE](docs/ARCHITECTURE.md) · [AI_BRIDGE](docs/AI_BRIDGE.md) · [AI_ROUTING](docs/AI_ROUTING.md) · [MEMORY_ENGINE](docs/MEMORY_ENGINE.md) · [COMPACT_ENGINE](docs/COMPACT_ENGINE.md) · [TOKEN_OPTIMIZATION](docs/TOKEN_OPTIMIZATION.md) · [LEARNING_ROADMAP](docs/LEARNING_ROADMAP.md) · [ACADEMIC_HONESTY](docs/ACADEMIC_HONESTY.md) · [SUPABASE_SETUP](docs/SUPABASE_SETUP.md) · [SECURITY](docs/SECURITY.md) · [DEPLOYMENT](docs/DEPLOYMENT.md) · [BACKUP_RESTORE](docs/BACKUP_RESTORE.md)

Bu public repoda yalnız təhlükəsiz frontend kodu, sxem və sənədlər var. Gizli açarlar, şəxsi məlumat və agent növbəsi public repoda saxlanılmır.
